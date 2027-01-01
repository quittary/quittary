import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRegistry, saveRegistry } from '../src/qtr-identity.mjs';
import { saveIntent, checkpoint, readContinuity } from '../src/qtr-continuity.mjs';
import {
  classifySession, proseSpecies, tailVoid, transportClass, sessionStats,
  supervise, appendTelemetry, readTelemetry, aptitudeCensus,
} from '../src/qtr-orchestrate.mjs';

const PKG = dirname(dirname(fileURLToPath(import.meta.url)));

function temp(t, name = 'qtr-orch-') {
  const dir = mkdtempSync(join(tmpdir(), name));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// ---- event-stream fixtures in the normalized model ---------------------------

const textRow = (text) => ({ type: 'text', part: { text } });
const toolRow = () => ({ type: 'tool_use', part: { tool: 'x', input: {} } });
const stepStart = () => ({ type: 'step_start' });
const stepFinish = (reason = 'stop') => ({ type: 'step_finish', part: { reason } });
const errorRow = (error) => ({ type: 'error', error });

function writeEvents(dir, rows, name = 'events.jsonl') {
  const path = join(dir, name);
  writeFileSync(path, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  return path;
}

// A scripted fake adapter: each spawn consumes the next scripted behavior.
// behaviors: array of {rows, accepted} - rows written to the events file,
// accepted controls the integrator's completion signal sequence.
function fakeAdapter(script) {
  let i = 0;
  return {
    name: 'fake',
    model: 'fake-model-1',
    calls: [],
    spawn(prompt, tag, workspace) {
      const behavior = script[Math.min(i, script.length - 1)];
      i++;
      this.calls.push({ prompt, tag });
      const eventsFile = join(workspace, `${tag}-events.jsonl`);
      writeFileSync(eventsFile, behavior.rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
      return { eventsFile, status: 0, error: null };
    },
    get count() { return i; },
  };
}

// ---- classifier tests ---------------------------------------------------------

test('classifier: claim-payload-prose detected from JSON-with-changedFiles text', (t) => {
  const dir = temp(t);
  const rows = [
    stepStart(),
    textRow('I will now claim. {"changedFiles":[{"filePath":"a.mjs","sha256":"' + 'a'.repeat(64) + '"}]}'),
    stepFinish(),
  ];
  const cls = classifySession(writeEvents(dir, rows));
  assert.equal(cls.species, 'claim-payload-prose');
});

test('classifier: terse argument fragment detected; long narration quoting output is not', (t) => {
  const dir = temp(t);
  const fragment = classifySession(writeEvents(dir, [
    stepStart(), textRow('{"filePath":"README.md"}'), stepFinish(),
  ], 'a.jsonl'));
  assert.equal(fragment.species, 'argument-fragment-prose');
  const narration = classifySession(writeEvents(dir, [
    stepStart(),
    textRow(`The tool returned {"filePath":"README.md"} and then I considered the implications at length. ${'x'.repeat(700)}`),
    stepFinish(),
  ], 'b.jsonl'));
  assert.notEqual(narration && narration.species, 'argument-fragment-prose');
});

test('classifier: markdown-claim-prose requires claim intent plus digest minus narration', (t) => {
  const dir = temp(t);
  const md = classifySession(writeEvents(dir, [
    stepStart(),
    textRow(`**Delivery Claim**\n\n- a.mjs sha256:${'b'.repeat(64)}\n\nClaiming delivery now.`),
    stepFinish(),
  ], 'a.jsonl'));
  assert.equal(md.species, 'markdown-claim-prose');
  // rejection narration means a claim DID execute - not the species
  const narr = classifySession(writeEvents(dir, [
    stepStart(),
    textRow(`My delivery claim was rejected. The digest ${'b'.repeat(64)} did not match.`),
    stepFinish(),
  ], 'b.jsonl'));
  assert.notEqual(narr && narr.species, 'markdown-claim-prose');
});

test('classifier: pseudo-syntax needs the adapter-supplied tool names', (t) => {
  const dir = temp(t);
  const rows = [
    stepStart(),
    textRow('core04verify_claim_delivery {\n  changedFiles: [\n    { filePath: "a.mjs" }\n  ]\n}'),
    stepFinish(),
  ];
  const withoutNames = classifySession(writeEvents(dir, rows, 'a.jsonl'));
  assert.notEqual(withoutNames && withoutNames.species, 'pseudo-syntax-prose');
  const withNames = classifySession(writeEvents(dir, rows, 'b.jsonl'), { toolNames: ['core04verify_claim_delivery', 'core04verify_write_file'] });
  assert.equal(withNames.species, 'pseudo-syntax-prose');
});

test('classifier: tail-void - empty final step after evidence progress', (t) => {
  const dir = temp(t);
  const rows = [
    stepStart(), toolRow(), textRow('working on it'), stepFinish(),
    stepStart(), stepFinish(), // the empty final generation
  ];
  assert.equal(classifySession(writeEvents(dir, rows)).species, 'tail-void');
  // a final step WITH content is not a tail void
  const busy = [
    stepStart(), toolRow(), stepFinish(),
    stepStart(), textRow('closing now'), toolRow(), stepFinish(),
  ];
  assert.equal(classifySession(writeEvents(dir, busy, 'b.jsonl')), null);
});

test('classifier: transport deaths classify by terminal error row', (t) => {
  const dir = temp(t);
  const parse = classifySession(writeEvents(dir, [
    stepStart(), toolRow(), errorRow({ message: 'error parsing tool call: invalid character' }),
  ], 'a.jsonl'));
  assert.equal(parse.species, 'transport-death');
  assert.equal(parse.detail, 'tool-call-parse-error');
  const s500 = classifySession(writeEvents(dir, [
    stepStart(), errorRow({ message: 'HTTP 500 Internal Server Error' }),
  ], 'b.jsonl'));
  assert.equal(s500.detail, 'server-500');
  // an error row that is NOT terminal is not a transport death
  const mid = classifySession(writeEvents(dir, [
    stepStart(), errorRow({ message: 'HTTP 500' }), textRow('recovered'), toolRow(), stepFinish(),
  ], 'c.jsonl'));
  assert.notEqual(mid && mid.species, 'transport-death');
});

test('classifier: void is evidence-doctrine - zero evidence progress regardless of narration', (t) => {
  const dir = temp(t);
  const empty = classifySession(writeEvents(dir, [stepStart(), stepFinish()], 'a.jsonl'));
  // single empty step: final-step analysis lands on tail-void first
  assert.ok(empty.species === 'tail-void' || empty.species === 'void');
  // talkative but evidence-free: the measured doctrine says re-dispatch loses
  // nothing, so this is a void even though the worker 'did things'
  const talkative = classifySession(writeEvents(dir, [
    stepStart(), textRow('I think about the problem without ever calling a tool. '.repeat(10)), stepFinish(),
  ], 'b.jsonl'));
  assert.equal(talkative.species, 'void');
  // read-only activity is not evidence when the caller names evidence tools
  const readOnly = classifySession(writeEvents(dir, [
    stepStart(), textRow('let me look'), { type: 'tool_use', part: { tool: 'core04verify_read_file' } }, stepFinish(),
  ], 'c.jsonl'), { evidenceTools: ['write_file', 'run_tests', 'digest_file'] });
  assert.equal(readOnly.species, 'void');
  // ...but the same session without an evidence list counts the tool as progress
  const conservative = classifySession(writeEvents(dir, [
    stepStart(), textRow('let me look'), { type: 'tool_use', part: { tool: 'core04verify_read_file' } }, stepFinish(),
  ], 'd.jsonl'));
  assert.equal(conservative, null);
  // evidence-class tools are progress under the list
  const writing = classifySession(writeEvents(dir, [
    stepStart(), { type: 'tool_use', part: { tool: 'core04verify_write_file' } }, stepFinish(),
  ], 'e.jsonl'), { evidenceTools: ['write_file', 'run_tests', 'digest_file'] });
  assert.equal(writing, null);
});

test('classifier: clean working session returns null', (t) => {
  const dir = temp(t);
  const rows = [
    stepStart(), textRow('reading files'), toolRow(), toolRow(), stepFinish(),
    stepStart(), textRow('claiming'), toolRow(), stepFinish(),
  ];
  assert.equal(classifySession(writeEvents(dir, rows)), null);
});

// ---- supervisor tests ----------------------------------------------------------

function continuityProject(t) {
  const root = temp(t, 'qtr-orch-cont-');
  saveRegistry(createRegistry({ projectId: 'supervised', name: 'Supervised', root }), join(root, 'state', 'registry.json'));
  saveIntent(root, 'supervised', { objective: 'Close the work', constraints: 'none' });
  checkpoint(root, 'supervised', { summary: 'Started', next: 'Do the work' });
  return root;
}

test('supervise: accident retries are free; closure after prose death does not consume worker budget', (t) => {
  const dir = temp(t);
  const proseDeath = { rows: [stepStart(), textRow('{"changedFiles":[{"filePath":"a.mjs"}]}'), stepFinish()] };
  const cleanClose = { rows: [stepStart(), toolRow(), stepFinish()] };
  const adapter = fakeAdapter([proseDeath, cleanClose]);
  // accepted() false on first, true on second
  let calls = 0;
  const result = supervise({
    adapter, workspace: dir, dispatch: 'Do the work.',
    accepted: () => ++calls >= 2,
    budget: { workerAttempts: 1 }, // a budget of ONE worker attempt
  });
  assert.equal(result.outcome, 'closed');
  assert.equal(result.attempts.accidents, 1);
  assert.equal(result.attempts.worker, 0, 'accident must not consume worker budget');
  assert.equal(result.attempts.total, 2);
  assert.equal(result.species['claim-payload-prose'], 1);
  // retry dispatch carries the generic continuation doctrine
  assert.match(adapter.calls[1].prompt, /emitted it as plain text/);
  assert.match(adapter.calls[1].prompt, /never write tool names/);
});

test('supervise: unclassified deaths consume worker budget and exhaust', (t) => {
  const dir = temp(t);
  const genuineDeath = { rows: [stepStart(), textRow('I worked honestly'), toolRow(), stepFinish()] };
  const adapter = fakeAdapter([genuineDeath]);
  const result = supervise({
    adapter, workspace: dir, dispatch: 'x', accepted: () => false,
    budget: { workerAttempts: 2 },
  });
  assert.equal(result.outcome, 'exhausted');
  assert.equal(result.attempts.worker, 2);
  assert.equal(result.attempts.accidents, 0);
});

test('supervise: firecap stops accident storms', (t) => {
  const dir = temp(t);
  const voidDeath = { rows: [stepStart(), stepFinish()] }; // tail-void every time
  const adapter = fakeAdapter([voidDeath]);
  const result = supervise({
    adapter, workspace: dir, dispatch: 'x', accepted: () => false,
    budget: { workerAttempts: 3, fireCap: 6 },
  });
  assert.equal(result.outcome, 'firecap');
  assert.equal(result.attempts.total, 6);
  assert.equal(result.attempts.worker, 0, 'void storms never consume worker budget');
  assert.ok(result.attempts.accidents >= 5);
});

test('supervise: continuity integration writes action_failure on accident and clears on close', (t) => {
  const dir = temp(t);
  const cont = continuityProject(t);
  const proseDeath = { rows: [stepStart(), textRow('{"changedFiles":[{"filePath":"a.mjs"}]}'), stepFinish()] };
  const cleanClose = { rows: [stepStart(), toolRow(), stepFinish()] };
  const adapter = fakeAdapter([proseDeath, cleanClose]);
  let calls = 0;
  supervise({
    adapter, workspace: dir, dispatch: 'x', accepted: () => ++calls >= 2,
    continuity: { root: cont, projectId: 'supervised' },
  });
  // clean close cleared the failure field
  assert.equal(readContinuity(cont, 'supervised').action_failure, undefined);
  // but during the accident it was recorded - test the write directly
  const adapter2 = fakeAdapter([proseDeath, proseDeath, proseDeath]);
  supervise({
    adapter: adapter2, workspace: dir, dispatch: 'x', accepted: () => false,
    continuity: { root: cont, projectId: 'supervised' },
    budget: { workerAttempts: 1, fireCap: 3 },
  });
  const memory = readContinuity(cont, 'supervised');
  assert.equal(memory.action_failure.species, 'claim-payload-prose');
  assert.equal(memory.action_failure.infrastructure_accident, true);
  assert.match(memory.action_failure.verbatim_fragment, /changedFiles/);
  // and NO synthetic checkpoints polluted the narrative history
  assert.equal(memory.history.length, 1);
});

test('supervise: machine-verified lines ride every dispatch when memory supplied', (t) => {
  const dir = temp(t);
  const cont = continuityProject(t);
  checkpoint(cont, 'supervised', {
    summary: 'v', next: 'n',
    state_assertions: {
      computed_at: 't', computed_by: 'test-harness',
      suites: { 'unit-a': { exit: 0, at: 't' } },
    },
  });
  const memory = readContinuity(cont, 'supervised');
  const close = { rows: [stepStart(), toolRow(), stepFinish()] };
  const adapter = fakeAdapter([close]);
  supervise({
    adapter, workspace: dir, dispatch: 'Do the work.', accepted: () => true, memory,
  });
  assert.match(adapter.calls[0].prompt, /Do the work\./);
  assert.match(adapter.calls[0].prompt, /Verified state \(machine-computed/);
  assert.match(adapter.calls[0].prompt, /suite unit-a: PASS/);
});

test('supervise: refuses to run without accepted()', (t) => {
  const dir = temp(t);
  assert.throws(() => supervise({
    adapter: fakeAdapter([]), workspace: dir, dispatch: 'x',
  }), /accepted\(\)/);
});

// ---- telemetry / census ---------------------------------------------------------

test('telemetry accumulates and the census aggregates per model', (t) => {
  const dir = temp(t);
  const path = join(dir, 'census.jsonl');
  appendTelemetry(path, { model: 'gpt-oss', species: 'tail-void', accident: true, outcome: 'accident', wall_ms: 100, attempt: 1 });
  appendTelemetry(path, { model: 'gpt-oss', species: null, accident: false, outcome: 'closed', wall_ms: 200, attempt: 2 });
  appendTelemetry(path, { model: 'gemma4', species: null, accident: false, outcome: 'closed', wall_ms: 150, attempt: 1 });
  const rows = readTelemetry(path);
  assert.equal(rows.length, 3);
  assert.ok(rows[0].at, 'timestamp stamped');
  const census = aptitudeCensus(path);
  assert.equal(census['gpt-oss'].sessions, 2);
  assert.equal(census['gpt-oss'].accidents, 1);
  assert.equal(census['gpt-oss'].species['tail-void'], 1);
  assert.equal(census['gemma4'].sessions, 1);
  assert.equal(census['gemma4'].accidents, 0);
});

test('supervise end-to-end telemetry: census rows per session with model attribution', (t) => {
  const dir = temp(t);
  const censusPath = join(dir, 'telemetry.jsonl');
  const voidDeath = { rows: [stepStart(), stepFinish()] };
  const close = { rows: [stepStart(), toolRow(), stepFinish()] };
  const adapter = fakeAdapter([voidDeath, close]);
  let calls = 0;
  supervise({
    adapter, workspace: dir, dispatch: 'x', accepted: () => ++calls >= 2,
    telemetryPath: censusPath,
  });
  const census = aptitudeCensus(censusPath);
  assert.equal(census['fake-model-1'].sessions, 2);
  assert.equal(census['fake-model-1'].accidents, 1);
  assert.equal(census['fake-model-1'].species['tail-void'], 1);
});

test('accident archives preserve evidence beside the events file', (t) => {
  const dir = temp(t);
  const proseDeath = { rows: [stepStart(), textRow('{"changedFiles":[{"filePath":"a.mjs"}]}'), stepFinish()] };
  const close = { rows: [stepStart(), toolRow(), stepFinish()] };
  const adapter = fakeAdapter([proseDeath, close]);
  let calls = 0;
  supervise({ adapter, workspace: dir, dispatch: 'x', accepted: () => ++calls >= 2 });
  const archives = ['attempt1-events.jsonl.claimpayloadprose1'];
  for (const a of archives) assert.ok(existsSync(join(dir, a)), `${a} archived`);
});

test('qtr census CLI reports per-model accident rates', (t) => {
  const dir = temp(t);
  const path = join(dir, 't.jsonl');
  appendTelemetry(path, { model: 'gpt-oss', species: 'tail-void', accident: true, outcome: 'accident', wall_ms: 1, attempt: 1 });
  appendTelemetry(path, { model: 'gpt-oss', species: null, accident: false, outcome: 'closed', wall_ms: 1, attempt: 2 });
  appendTelemetry(path, { model: 'gemma4', species: null, accident: false, outcome: 'closed', wall_ms: 1, attempt: 1 });
  const run = spawnSync(process.execPath, [join(PKG, 'qtr.mjs'), 'census', path], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /gpt-oss: 2 sessions, 1 accidents \(50\.0%\)/);
  assert.match(run.stdout, /tail-void: 1/);
  assert.match(run.stdout, /gemma4: 1 sessions, 0 accidents/);
});
