import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRegistry, saveRegistry } from '../src/qtr-identity.mjs';
import {
  readContinuity, renderBrief, saveIntent, checkpoint, validateContinuity,
} from '../src/qtr-continuity.mjs';

const PKG = dirname(dirname(fileURLToPath(import.meta.url)));

function temp(t, name = 'qtr-cont-v2-') {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), name)));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function project(t, projectId = 'orchestrator') {
  const root = temp(t);
  const reg = createRegistry({ projectId, name: 'Orchestrator', root });
  saveRegistry(reg, join(root, 'state', 'registry.json'));
  return root;
}

function remember(root, id = 'orchestrator') {
  saveIntent(root, id, { objective: 'Ship the verifier', constraints: 'never invent verdicts' });
  checkpoint(root, id, { summary: 'Scaffolded unit-a', next: 'Wire the digest check' });
}

const ASSERTIONS = {
  computed_at: '2026-06-01T12:00:00Z',
  computed_by: 'core04-verify/1.0',
  suites: { 'unit-a': { exit: 0, at: '2026-06-01T12:00:00Z' } },
  artifacts: { 'src/parser.mjs': { sha256: 'a'.repeat(64), digested_at: '2026-06-01T12:00:00Z' } },
  staleness: 'current',
  reverify: 'run unit-a after any write',
};

const DIAGNOSIS = {
  at: '2026-06-01T12:01:00Z',
  source: 'core04-verify/1.0',
  verbatim: 'claim entry for src/parser.mjs has no sha256 field',
};

const FAILURE = {
  at: '2026-06-01T12:02:00Z',
  species: 'completion-prose',
  verbatim_fragment: '{"filePath":"README.md"}',
  intended_tool: 'core04verify_claim_delivery',
  infrastructure_accident: true,
};

function cli(root, args) {
  return spawnSync(process.execPath, [join(PKG, 'qtr.mjs'), ...args], {
    cwd: root, encoding: 'utf8', env: { ...process.env, QTR_ROOT: root },
  });
}

test('tolerant reader: unknown v3 keys validate and survive a checkpoint round-trip', (t) => {
  const root = project(t);
  remember(root);
  const path = join(root, 'state', 'continuity.json');
  const memory = JSON.parse(readFileSync(path, 'utf8'));
  memory.future_v3_field = { novel: 'shape', nested: [1, 2, 3] };
  memory.history[0].future_checkpoint_key = 'carried';
  writeFileSync(path, JSON.stringify(memory, null, 2));
  // The record validates despite keys this binary does not know...
  assert.doesNotThrow(() => validateContinuity(memory, 'orchestrator'));
  // ...and a checkpoint update preserves them byte-for-byte.
  checkpoint(root, 'orchestrator', { summary: 'More work', next: 'Keep going' });
  const after = JSON.parse(readFileSync(path, 'utf8'));
  assert.deepEqual(after.future_v3_field, { novel: 'shape', nested: [1, 2, 3] });
  assert.equal(after.history[0].future_checkpoint_key, 'carried');
});

test('write path stays strict: unknown checkpoint fields still reject', (t) => {
  const root = project(t);
  remember(root);
  assert.throws(
    () => checkpoint(root, 'orchestrator', { summary: 'x', next: 'y', summray: 'typo' }),
    /unknown field 'summray'/,
  );
});

test('state_assertions: valid shape accepted and rendered high in the brief', (t) => {
  const root = project(t);
  remember(root);
  checkpoint(root, 'orchestrator', {
    summary: 'Verification ran', next: 'Claim the delivery', state_assertions: ASSERTIONS,
  });
  const memory = readContinuity(root, 'orchestrator');
  assert.deepEqual(memory.state_assertions, ASSERTIONS);
  const brief = renderBrief(memory, null);
  const verifiedIdx = brief.indexOf('## Verified state (machine-computed');
  const nextIdx = brief.indexOf('## Next action');
  const latestIdx = brief.indexOf('## Latest checkpoint');
  assert.ok(verifiedIdx > -1, 'verified-state section present');
  assert.ok(nextIdx < verifiedIdx && verifiedIdx < latestIdx, 'placed immediately after Next action');
  assert.match(brief, /suite unit-a: PASS/);
  assert.match(brief, /1 verified artifact/);
  assert.match(brief, /reverify: run unit-a after any write/);
});

test('state_assertions: malformed shapes reject and never reach disk', (t) => {
  const root = project(t);
  remember(root);
  const bad = (mutate) => {
    const copy = JSON.parse(JSON.stringify(ASSERTIONS));
    mutate(copy);
    assert.throws(() => checkpoint(root, 'orchestrator', {
      summary: 'x', next: 'y', state_assertions: copy,
    }), null, 'malformed assertions must reject');
  };
  bad((a) => { a.artifacts['src/parser.mjs'].sha256 = 'not-hex'; });
  bad((a) => { a.suites['unit-a'].exit = 'zero'; });
  bad((a) => { a.staleness = 'fresh'; });
  bad((a) => { delete a.computed_at; });
  // And nothing partial was written.
  assert.equal(readContinuity(root, 'orchestrator').state_assertions, undefined);
});

test('state_assertions staleness warning renders when writes follow verification', (t) => {
  const root = project(t);
  remember(root);
  checkpoint(root, 'orchestrator', {
    summary: 'x', next: 'y',
    state_assertions: { ...ASSERTIONS, staleness: 'writes-after-verification' },
  });
  const brief = renderBrief(readContinuity(root, 'orchestrator'), null);
  assert.match(brief, /STALE: writes happened after verification/);
});

test('machine_diagnosis: valid accepted and rendered verbatim; superseded hidden', (t) => {
  const root = project(t);
  remember(root);
  checkpoint(root, 'orchestrator', { summary: 'x', next: 'y', machine_diagnosis: DIAGNOSIS });
  let memory = readContinuity(root, 'orchestrator');
  assert.deepEqual(memory.machine_diagnosis, DIAGNOSIS);
  let brief = renderBrief(memory, null);
  assert.match(brief, /Machine diagnosis \(the machine's exact words\)/);
  assert.match(brief, /claim entry for src\/parser\.mjs has no sha256 field/);
  // superseded diagnoses stop rendering but remain in the record
  checkpoint(root, 'orchestrator', {
    summary: 'x', next: 'y', machine_diagnosis: { ...DIAGNOSIS, superseded: true },
  });
  memory = readContinuity(root, 'orchestrator');
  assert.ok(memory.machine_diagnosis.superseded);
  brief = renderBrief(memory, null);
  assert.doesNotMatch(brief, /Machine diagnosis/);
});

test('machine_diagnosis: missing verbatim or source rejects', (t) => {
  const root = project(t);
  remember(root);
  assert.throws(() => checkpoint(root, 'orchestrator', {
    summary: 'x', next: 'y', machine_diagnosis: { at: 't', source: 's' },
  }));
  assert.throws(() => checkpoint(root, 'orchestrator', {
    summary: 'x', next: 'y', machine_diagnosis: { at: 't', verbatim: 'v' },
  }));
});

test('action_failure: valid species accepted and rendered with accident framing', (t) => {
  const root = project(t);
  remember(root);
  checkpoint(root, 'orchestrator', { summary: 'x', next: 'y', action_failure: FAILURE });
  const memory = readContinuity(root, 'orchestrator');
  assert.deepEqual(memory.action_failure, FAILURE);
  const brief = renderBrief(memory, null);
  assert.match(brief, /Last action failure \(machine-detected/);
  assert.match(brief, /Species: completion-prose/);
  assert.match(brief, /intended tool: core04verify_claim_delivery/);
  assert.match(brief, /not read this as refusal or incompetence/);
});

test('action_failure: unknown species rejects', (t) => {
  const root = project(t);
  remember(root);
  assert.throws(
    () => checkpoint(root, 'orchestrator', {
      summary: 'x', next: 'y', action_failure: { ...FAILURE, species: 'invented-species' },
    }),
    /species must be one of/,
  );
});

test('null clears a machine field', (t) => {
  const root = project(t);
  remember(root);
  checkpoint(root, 'orchestrator', { summary: 'x', next: 'y', action_failure: FAILURE });
  assert.ok(readContinuity(root, 'orchestrator').action_failure);
  checkpoint(root, 'orchestrator', { summary: 'clean close', next: 'none', action_failure: null });
  assert.equal(readContinuity(root, 'orchestrator').action_failure, undefined);
});

test('CLI: --state-assertions file flows end-to-end and null-file clears', (t) => {
  const root = project(t);
  saveIntent(root, 'orchestrator', { objective: 'CLI flow', constraints: 'none' });
  const file = join(root, 'assertions.json');
  writeFileSync(file, JSON.stringify(ASSERTIONS));
  const r1 = cli(root, ['checkpoint', '--summary', 's', '--next', 'n', '--state-assertions', 'assertions.json']);
  assert.equal(r1.status, 0, r1.stderr);
  const memory = JSON.parse(readFileSync(join(root, 'state', 'continuity.json'), 'utf8'));
  assert.deepEqual(memory.state_assertions, ASSERTIONS);
  const brief = readFileSync(join(root, 'state', 'CONTINUE.md'), 'utf8');
  assert.match(brief, /## Verified state \(machine-computed/);
  // null clears
  writeFileSync(file, 'null');
  const r2 = cli(root, ['checkpoint', '--summary', 's', '--next', 'n', '--state-assertions', 'assertions.json']);
  assert.equal(r2.status, 0, r2.stderr);
  const after = JSON.parse(readFileSync(join(root, 'state', 'continuity.json'), 'utf8'));
  assert.equal(after.state_assertions, undefined);
});

test('CLI: missing machine-field file fails closed', (t) => {
  const root = project(t);
  saveIntent(root, 'orchestrator', { objective: 'x', constraints: 'y' });
  const r = cli(root, ['checkpoint', '--summary', 's', '--next', 'n', '--action-failure', 'nope.json']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr + r.stdout, /file not found/);
});

test('CLI: malformed machine JSON in file rejects at schema validation', (t) => {
  const root = project(t);
  saveIntent(root, 'orchestrator', { objective: 'x', constraints: 'y' });
  writeFileSync(join(root, 'diag.json'), JSON.stringify({ at: 't' }));
  const r = cli(root, ['checkpoint', '--summary', 's', '--next', 'n', '--machine-diagnosis', 'diag.json']);
  assert.notEqual(r.status, 0);
  // nothing written
  const memory = JSON.parse(readFileSync(join(root, 'state', 'continuity.json'), 'utf8'));
  assert.equal(memory.machine_diagnosis, undefined);
});

test('scope perimeter renders when a signed manifest exists; absent otherwise', (t) => {
  const root = project(t);
  remember(root);
  // no scope.json: section absent, no error
  let brief = renderBrief(readContinuity(root, 'orchestrator'), null);
  assert.doesNotMatch(brief, /Project perimeter/);
  // scope.json present: the CONTINUE.md written on checkpoint renders it
  writeFileSync(join(root, 'state', 'scope.json'), JSON.stringify({
    signature: 'unused-for-render',
    manifest: {
      schema: 'scope/1.0', project_id: 'orchestrator',
      allowed_dirs: ['src/', 'tests/'], allowed_models: ['gpt-oss'],
      network: false, paid: false, approver: 'nate',
      never_include: ['secrets/', '.env'], issued_at: 't',
    },
  }));
  checkpoint(root, 'orchestrator', { summary: 'x', next: 'y' });
  brief = readFileSync(join(root, 'state', 'CONTINUE.md'), 'utf8');
  assert.match(brief, /## Project perimeter \(signed scope manifest\)/);
  assert.match(brief, /Work is accepted by: nate/);
  assert.match(brief, /writeable: src\//);
  assert.match(brief, /never touch\/include: secrets\//);
  assert.match(brief, /network: not allowed; paid actions: not allowed/);
});

test('a corrupt scope.json degrades to absent, never a failed brief', (t) => {
  const root = project(t);
  remember(root);
  writeFileSync(join(root, 'state', 'scope.json'), '{corrupt');
  checkpoint(root, 'orchestrator', { summary: 'x', next: 'y' });
  const brief = readFileSync(join(root, 'state', 'CONTINUE.md'), 'utf8');
  assert.doesNotMatch(brief, /Project perimeter/);
  assert.match(brief, /# Continue:/);
});

// ---- MCP channel injection ---------------------------------------------------
// The measured-critical surface: agents read tool responses, not files. The
// machine-verified state must ride the quittary_resume response itself.

const rpc = (id, method, params) => ({ jsonrpc: '2.0', ...(id === undefined ? {} : { id }), method, ...(params ? { params } : {}) });
const hello = [
  rpc(1, 'initialize', { protocolVersion: '2099-01-01', capabilities: {}, clientInfo: { name: 't', version: '1' } }),
  rpc(undefined, 'notifications/initialized'),
];

function mcpServe(root, lines) {
  const input = lines.map((l) => JSON.stringify(l)).join('\n') + '\n';
  const run = spawnSync(process.execPath, [join(PKG, 'qtr.mjs'), 'mcp', '--project', root], {
    input, encoding: 'utf8', cwd: PKG, env: { ...process.env, QTR_ROOT: PKG }, timeout: 10000,
  });
  return { ...run, replies: run.stdout.split('\n').filter(Boolean).map((l) => JSON.parse(l)) };
}

test('MCP quittary_resume carries machine-verified state inline after the next action', (t) => {
  const root = project(t);
  remember(root);
  checkpoint(root, 'orchestrator', {
    summary: 'Verification ran', next: 'Claim the delivery',
    state_assertions: ASSERTIONS, machine_diagnosis: DIAGNOSIS, action_failure: FAILURE,
  });
  const run = mcpServe(root, [...hello, rpc(2, 'tools/call', { name: 'quittary_resume', arguments: {} })]);
  assert.equal(run.status, 0, run.stderr);
  const text = run.replies[1].result.content[0].text;
  const nextIdx = text.indexOf('Next action:');
  const verifiedIdx = text.indexOf('Verified state (machine-computed');
  assert.ok(nextIdx > -1 && verifiedIdx > nextIdx, 'verified state follows the next action');
  assert.match(text, /suite unit-a: PASS/);
  assert.match(text, /Machine diagnosis \(core04-verify\/1\.0 at .*, verbatim\)/);
  assert.match(text, /claim entry for src\/parser\.mjs has no sha256 field/);
  assert.match(text, /Last action failure .* completion-prose/);
  assert.match(text, /accident of mechanism, not worker judgment/);
});

test('MCP quittary_resume omits machine sections cleanly when none recorded', (t) => {
  const root = project(t);
  remember(root);
  const run = mcpServe(root, [...hello, rpc(2, 'tools/call', { name: 'quittary_resume', arguments: {} })]);
  assert.equal(run.status, 0, run.stderr);
  const text = run.replies[1].result.content[0].text;
  assert.doesNotMatch(text, /Verified state|Machine diagnosis|Last action failure/);
  assert.match(text, /Next action:/);
});

test('MCP evaluate_project flags stale assertions and recorded action failures', (t) => {
  const root = project(t);
  remember(root);
  checkpoint(root, 'orchestrator', {
    summary: 'x', next: 'y',
    state_assertions: { ...ASSERTIONS, staleness: 'writes-after-verification' },
    action_failure: FAILURE,
  });
  const run = mcpServe(root, [...hello, rpc(2, 'tools/call', { name: 'quittary_evaluate_project', arguments: {} })]);
  assert.equal(run.status, 0, run.stderr);
  const evaluation = JSON.parse(run.replies[1].result.content[0].text);
  assert.ok(evaluation.issues.includes('state-assertions-stale'));
  assert.ok(evaluation.issues.includes('action-failure-recorded'));
  assert.equal(evaluation.recorded.state_assertions.computed_by, 'core04-verify/1.0');
  assert.equal(evaluation.recorded.state_assertions.staleness, 'writes-after-verification');
});

test('MCP tool identifiers stay hyphenless (harmony-format model transport)', (t) => {
  const root = project(t);
  remember(root);
  const run = mcpServe(root, [...hello, rpc(2, 'tools/list')]);
  const names = run.replies[1].result.tools.map((x) => x.name);
  assert.ok(names.length > 0);
  for (const name of names) {
    assert.match(name, /^quittary_[a-z_]+$/, `tool name '${name}' must be lowercase-underscore, no hyphens`);
  }
});
