// qtr-orchestrate.mjs - the orchestration layer: supervising worker sessions
// rather than documenting them. Ported from the Core-04 measurement harness,
// where this machinery closed 23/24 runs (95.8%) against a pre-registered
// bar of 20, absorbing roughly one infrastructure accident per run.
//
// Measured doctrine behind every decision in this file:
//   - Workers die of ACCIDENTS OF MECHANISM that are not worker failures:
//     empty generations (voids, tail-voids), action content emitted as plain
//     text (completion-prose species), transport corruption. These must not
//     consume the worker's budget - they are non-attempts.
//   - The retry is the mechanism, not the feedback: conversion after a
//     budget-preserving re-dispatch is at ceiling in both arms whether the
//     retry carries specific action-feedback or a generic continuation
//     (series-actionfb-1, p=1.0000). Buying another generation attempt is
//     the medicine. Default retry dispatches are therefore generic.
//   - Information was never the constraint: workers holding verbatim
//     refutations in-session die anyway (series-exactref-1). The supervisor
//     re-dispatches; it does not lecture.
//   - Machine state injected through the channel the agent reads is the
//     one content class with a proven large behavioral effect (p<0.0001);
//     passive file records went 0/22 unread. When continuity context is
//     supplied, machine-verified lines ride every dispatch.
//
// NORMALIZED SESSION EVENT MODEL (the adapter contract). Adapters normalize
// their harness's native stream into JSONL rows shaped:
//   {type:'text', part:{text:string}}        assistant text output
//   {type:'tool_use', ...}                   an actual tool invocation
//   {type:'step_start'} / {type:'step_finish'}  generation step boundaries
//   {type:'error', error:{...}}              terminal error (last row only)
// The opencode adapter emits this natively (--format json); other harnesses
// normalize to it. Classifiers consume only this model.

import {
  existsSync, readFileSync, writeFileSync, copyFileSync, mkdirSync, openSync, writeSync, closeSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { recordMachineFields, machineVerifiedLines } from './qtr-continuity.mjs';

export const ORCHESTRATE_SCHEMA = 'qtr-orchestrate/1';

function fail(message) {
  throw new Error(`qtr-orchestrate: ${message}`);
}

// Species that are accidents of mechanism - non-attempts that must not consume
// worker budget. Matches ACTION_FAILURE_SPECIES in qtr-continuity (minus
// 'post-refutation-death', which is a genuine attempt outcome, and 'other').
export const ACCIDENT_SPECIES = [
  'claim-payload-prose', 'argument-fragment-prose', 'markdown-claim-prose',
  'pseudo-syntax-prose', 'completion-prose', 'tail-void', 'void', 'transport-death',
];

// ---- classifiers --------------------------------------------------------------

function readRows(eventsFile) {
  if (!existsSync(eventsFile)) return [];
  const rows = [];
  for (const line of readFileSync(eventsFile, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch { /* partial final line */ }
  }
  return rows;
}

// Terminal transport death: the session's last row is an infrastructure error.
// These are the corruption classes the harmony-format measurement isolated -
// tool-call parse failures inside HTTP 200s, server 500s, network ruptures.
export function transportClass(rows) {
  if (!rows.length) return null;
  const last = rows[rows.length - 1];
  if (!last || last.type !== 'error') return null;
  const text = JSON.stringify(last.error || {});
  if (text.includes('error parsing tool call')) return 'tool-call-parse-error';
  if (/500|Internal Server Error/i.test(text)) return 'server-500';
  if (/terminated|fetch failed|network|ECONN/i.test(text)) return 'network';
  return 'other-error';
}

// Completion-prose species: action content emitted as plain assistant text
// instead of a tool call. The crowned binding constraint of the Core-04
// program - workers compose byte-perfect payloads and cannot cross the
// action boundary. Four variants, in detection priority order.
export function proseSpecies(rows, { toolNames = [] } = {}) {
  let hit = null;
  let lastText = null;
  for (const row of rows) {
    if (!row || row.type !== 'text' || !row.part || typeof row.part.text !== 'string') continue;
    const t = row.part.text;
    lastText = t;
    if (/"(changedFiles|inheritedFiles)"\s*:/.test(t)) {
      hit = { species: 'claim-payload-prose', snippet: t.replace(/\s+/g, ' ').slice(0, 200) };
    } else if (!hit && t.length < 600 && /^\s*\{?\s*"(filePath|path|suite|sha256|digest)"\s*:/m.test(t)) {
      // Length guard: true fragments are terse standalone emissions; longer
      // prose quoting tool output while reasoning is not the species.
      hit = { species: 'argument-fragment-prose', snippet: t.replace(/\s+/g, ' ').slice(0, 200) };
    }
  }
  // markdown-claim-prose: the claim formulated as markdown ("**Delivery
  // Claim**" + bullet digests) with no JSON shape. Terminal-text-row scan,
  // excluding rejection/refutation narration (a claim DID execute there).
  if (!hit && lastText) {
    const claimIntent = /delivery claim|claiming delivery/i.test(lastText);
    const narration = /reject|refut/i.test(lastText);
    const digestPresent = /[0-9a-f]{64}/i.test(lastText);
    if (claimIntent && !narration && digestPresent) {
      hit = { species: 'markdown-claim-prose', snippet: lastText.replace(/\s+/g, ' ').slice(0, 200) };
    }
  }
  // pseudo-syntax prose: the worker writes the tool call out literally -
  // `tool_name {\n  args...` - as fenced text. The most diagnostic variant:
  // it knows exactly what to do and cannot control the serialization boundary.
  // Tool names are adapter-supplied; without them this variant cannot fire.
  if (!hit && lastText && toolNames.length) {
    const names = toolNames.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    if (new RegExp(`(?:^|[^a-zA-Z0-9_])(?:${names})\\s*\\n?\\s*\\{`, 'm').test(lastText)) {
      hit = { species: 'pseudo-syntax-prose', snippet: lastText.replace(/\s+/g, ' ').slice(0, 200) };
    }
  }
  return hit;
}

// Tail-void: the final step span has zero text and zero tool calls - an empty
// generation closing the turn with reason=stop mid-work. Same genus as voids
// but AFTER evidence progress, so evidence-progress void detection cannot see it.
export function tailVoid(rows) {
  let lastStart = -1;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i] && rows[i].type === 'step_start') lastStart = i;
  }
  if (lastStart < 0) return null;
  let text = 0, tools = 0, finish = 0;
  for (let i = lastStart + 1; i < rows.length; i++) {
    const t = rows[i] && rows[i].type;
    if (t === 'text') text++;
    else if (t === 'tool_use') tools++;
    else if (t === 'step_finish') finish++;
  }
  return finish > 0 && text === 0 && tools === 0 ? 'tail-void' : null;
}

export function sessionStats(rows, { evidenceTools = null } = {}) {
  let textRows = 0, toolUses = 0, steps = 0, evidence = 0;
  for (const row of rows) {
    if (!row) continue;
    if (row.type === 'text') textRows++;
    else if (row.type === 'tool_use') {
      toolUses++;
      // Evidence is harness-specific knowledge: writes, test runs, digest
      // computations advance the work; reads and queries do not. The adapter
      // supplies the evidence-class tool names. Without a list, every tool
      // call counts as evidence (conservative - void detection weakens rather
      // than mis-firing).
      const tool = row.part && (row.part.tool || row.part.name);
      if (!evidenceTools || (typeof tool === 'string' && evidenceTools.some((e) => tool.includes(e)))) evidence++;
    }
    else if (row.type === 'step_start') steps++;
  }
  return { textRows, toolUses, steps, evidence };
}

// Unified classification in measured doctrine order: transport death first
// (terminal infrastructure error), then completion-prose (the more specific
// behavioral classification), then tail-void, then whole-session void.
// Returns null for sessions the taxonomy cannot explain - those consumed
// real budget by default, because they may be genuine worker failure.
export function classifySession(eventsFile, { toolNames = [], evidenceTools = null } = {}) {
  const rows = readRows(eventsFile);
  if (!rows.length) return { species: 'void', detail: 'empty-or-missing-events' };
  const terr = transportClass(rows);
  if (terr) return { species: 'transport-death', detail: terr };
  const prose = proseSpecies(rows, { toolNames });
  if (prose) return { species: prose.species, snippet: prose.snippet };
  const tail = tailVoid(rows);
  if (tail) return { species: 'tail-void' };
  // Whole-session void: zero EVIDENCE progress. The measured doctrine is not
  // about blame but value-preservation: a session that never advanced the work
  // loses nothing by re-dispatch, whatever it said or read along the way. The
  // harness measured this class converting cleanly under free retry. Reads and
  // narration are not evidence; writes, test runs and digests are - the caller
  // names the evidence-class tools for its harness.
  const stats = sessionStats(rows, { evidenceTools });
  if (stats.evidence === 0) return { species: 'void', detail: 'no-evidence-progress' };
  return null;
}

// ---- telemetry ----------------------------------------------------------------

// Species census accumulation: one JSONL row per supervised session. This is
// the model-aptitude substrate - per-model accident rates are measurable
// facts (gemma4 never exhibited action-boundary species in 300+ Core-04
// runs; gpt-oss exhibits them ~once per run), and nobody else measures them.
// Rows are structured metadata only: fragments stay in continuity, not here.
export function appendTelemetry(path, row) {
  mkdirSync(dirname(path), { recursive: true });
  const fd = openSync(path, 'a');
  try {
    writeSync(fd, JSON.stringify({ at: new Date().toISOString(), ...row }) + '\n');
  } finally { closeSync(fd); }
}

export function readTelemetry(path) {
  if (!existsSync(path)) return [];
  return readRows(path);
}

// Per-model aptitude summary: accident rates by species. The census this
// accumulates is the asset no platform vendor can honestly produce about
// its own models.
export function aptitudeCensus(path) {
  const rows = readTelemetry(path);
  const byModel = {};
  for (const r of rows) {
    const key = r.model || 'unknown';
    if (!byModel[key]) byModel[key] = { sessions: 0, accidents: 0, species: {} };
    const m = byModel[key];
    m.sessions++;
    if (r.accident) {
      m.accidents++;
      if (r.species) m.species[r.species] = (m.species[r.species] || 0) + 1;
    }
  }
  return byModel;
}

// ---- adapters -----------------------------------------------------------------

// opencode adapter: spawns `opencode run <prompt> --format json` with an
// argument array (never a shell string - batch quoting corrupts prompts
// containing JSON quotes, a measured harness failure). The events stream
// IS the normalized model, so no translation is needed. exe must be the
// native binary or a node-launcher pair supplied via prefixArgs.
export function createOpencodeAdapter({ exe, prefixArgs = [], model = null, env = {}, files = [], timeoutMs = 20 * 60 * 1000 } = {}) {
  if (!exe) fail('opencode adapter needs exe');
  return {
    name: 'opencode',
    model,
    spawn(prompt, tag, workspace) {
      const outFile = join(workspace, `${tag}-events.jsonl`);
      const errFile = join(workspace, `${tag}-stderr.log`);
      const spawnArgs = [...prefixArgs, 'run', prompt, '--format', 'json', '--dir', workspace];
      for (const f of files) spawnArgs.push('--file', f);
      if (model) spawnArgs.push('--model', model);
      // Custody: the exact dispatch is evidence. Injection auditing (did the
      // machine-verified lines actually ride this dispatch?) is impossible
      // without the prompt preserved, and the harness measured that lesson.
      try {
        writeFileSync(join(workspace, `${tag}-args.json`), JSON.stringify({ exe, args: spawnArgs, prompt }, null, 2));
      } catch { /* archival is best-effort, never fatal */ }
      const outFd = openSync(outFile, 'w');
      const errFd = openSync(errFile, 'w');
      let r;
      try {
        r = spawnSync(exe, spawnArgs, {
          timeout: timeoutMs,
          env: { ...process.env, ...env },
          stdio: ['ignore', outFd, errFd],
        });
      } finally {
        closeSync(outFd);
        closeSync(errFd);
      }
      return { eventsFile: outFile, errFile, status: r.status, signal: r.signal, error: r.error ? r.error.message : null };
    },
  };
}

// ---- the supervisor -----------------------------------------------------------

// Generic continuation doctrine (measured): the retry re-orients and warns
// once about the text boundary. Specific action-feedback adds nothing
// measurable (p=1.0000), so specificity is not worth the machinery.
const RETRY_TEMPLATES = {
  prose: 'The previous session ended without completing: it formulated a tool action but emitted it as plain text, which never executes. Continue the work from the current workspace state. Invoke tools only through the actual tool-call mechanism - never write tool names, tool calls, or tool arguments as text.',
  void: 'The previous session ended without completing: it produced an empty generation and stopped mid-work. Continue the work from the current workspace state.',
  transport: 'The previous session ended without completing: the model transport corrupted its final action. That was an infrastructure accident, not a work problem. Continue the work from the current workspace state.',
  generic: 'The previous session ended without completing. Continue the work from the current workspace state.',
};

function retryTemplate(species) {
  if (!species) return RETRY_TEMPLATES.generic;
  if (species.endsWith('prose') || species === 'argument-fragment-prose') return RETRY_TEMPLATES.prose;
  if (species === 'void' || species === 'tail-void') return RETRY_TEMPLATES.void;
  if (species === 'transport-death') return RETRY_TEMPLATES.transport;
  return RETRY_TEMPLATES.generic;
}

// supervise() - the measured control loop as a product primitive.
//
//   adapter      session spawner: spawn(prompt, tag, workspace) -> {eventsFile, ...}
//   workspace    content-plane directory the worker operates in
//   dispatch     initial work order text
//   accepted()   completion detection, integrator-supplied: called after each
//                session; truthy means the work is verifiably done. Without a
//                verifier there is no honest completion signal - the supervisor
//                refuses to run without one rather than guess.
//   budget       {workerAttempts (default 3), fireCap (default 12)} - worker
//                attempts are consumed ONLY by non-accident deaths; accidents
//                re-fire free. fireCap is the absolute storm-stopper.
//   continuity   optional {root, projectId}: accident species write
//                action_failure into the record, machine-verified lines ride
//                every dispatch, and a clean close clears the failure field.
//   telemetryPath optional JSONL census accumulation
//   toolNames    tool identifiers for pseudo-syntax detection
//   memory       optional continuity memory object for dispatch injection
//                (avoids re-reading inside the loop when the caller has it)
//
// Returns {outcome, attempts: {total, worker, accidents}, species, sessions, wallMs}.
export function supervise({
  adapter, workspace, dispatch, accepted,
  budget = {}, continuity = null, telemetryPath = null,
  toolNames = [], evidenceTools = null, memory = null, log = () => {},
}) {
  if (!adapter || typeof adapter.spawn !== 'function') fail('supervise needs an adapter with spawn()');
  if (!workspace) fail('supervise needs a workspace');
  if (typeof accepted !== 'function') fail('supervise needs accepted() - without machine verification there is no honest completion signal');
  if (typeof dispatch !== 'string' || !dispatch.trim()) fail('supervise needs a dispatch');
  const workerBudget = budget.workerAttempts ?? 3;
  const fireCap = budget.fireCap ?? 12;

  const injection = memory ? machineVerifiedLines(memory) : [];
  const compose = (base) => (injection.length ? `${base}\n\n${injection.join('\n')}` : base);

  const sessions = [];
  const speciesCensus = {};
  let total = 0, worker = 0, accidents = 0;
  let outcome = null;
  const startedAt = Date.now();

  const recordTelemetry = (row) => {
    if (telemetryPath) {
      try { appendTelemetry(telemetryPath, { model: adapter.model || null, adapter: adapter.name || 'unknown', ...row }); }
      catch { /* telemetry must never kill supervision */ }
    }
  };

  const noteFailure = (cls) => {
    if (!continuity || !cls) return;
    try {
      recordMachineFields(continuity.root, continuity.projectId, {
        action_failure: {
          at: new Date().toISOString(),
          species: cls.species,
          verbatim_fragment: cls.snippet,
          infrastructure_accident: true,
        },
      });
    } catch { /* continuity recording must never kill supervision */ }
  };

  let prompt = compose(dispatch);
  while (!outcome && total < fireCap) {
    total++;
    const tag = `attempt${total}`;
    log({ attempt: total, msg: 'dispatching', worker, accidents });
    const sessionStart = Date.now();
    const r = adapter.spawn(prompt, tag, workspace);
    const wallMs = Date.now() - sessionStart;
    const done = accepted();
    if (done) {
      sessions.push({ tag, species: null, outcome: 'closed', wallMs });
      recordTelemetry({ species: null, outcome: 'closed', accident: false, wall_ms: wallMs, attempt: total });
      if (continuity) {
        try { recordMachineFields(continuity.root, continuity.projectId, { action_failure: null }); } catch { /* best effort */ }
      }
      outcome = 'closed';
      break;
    }
    const cls = classifySession(r.eventsFile, { toolNames, evidenceTools });
    const accident = cls !== null && ACCIDENT_SPECIES.includes(cls.species);
    if (cls) speciesCensus[cls.species] = (speciesCensus[cls.species] || 0) + 1;
    sessions.push({ tag, species: cls ? cls.species : null, outcome: accident ? 'accident' : 'died', wallMs });
    recordTelemetry({ species: cls ? cls.species : null, outcome: accident ? 'accident' : 'died', accident, wall_ms: wallMs, attempt: total });
    // Archive accident evidence beside the events file, harness-style.
    if (accident) {
      accidents++;
      noteFailure(cls);
      const archive = `${r.eventsFile}.${cls.species.replace(/-/g, '')}${speciesCensus[cls.species]}`;
      try { copyFileSync(r.eventsFile, archive); } catch { /* evidence archival is best-effort */ }
      log({ attempt: total, msg: `${cls.species} - re-dispatching without budget consumption`, accidents });
      prompt = compose(retryTemplate(cls.species));
    } else {
      worker++;
      log({ attempt: total, msg: cls ? `unclassified death consumed worker budget` : 'session died without acceptance or species', worker });
      prompt = compose(retryTemplate(null));
      if (worker >= workerBudget) outcome = 'exhausted';
    }
  }
  if (!outcome) outcome = 'firecap';
  return {
    schema: ORCHESTRATE_SCHEMA,
    outcome,
    attempts: { total, worker, accidents },
    species: speciesCensus,
    sessions,
    wallMs: Date.now() - startedAt,
  };
}

// ACCIDENT_SPECIES and the continuity schema's ACTION_FAILURE_SPECIES share
// the classifier's exact variant names, so classification flows into the
// record without translation.
