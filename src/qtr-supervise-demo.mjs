// qtr-supervise-demo.mjs - `qtr supervise --demo`: the production supervision
// loop running against a SCRIPTED worker, honestly labeled as one.
//
// What this demonstrates and what it does not:
//   REAL: the control loop in qtr-orchestrate.mjs - session classification,
//   accident-vs-worker budget accounting, generic retry doctrine, mandatory
//   machine acceptance. Every line of supervision executed here is the
//   shipping code path.
//   SCRIPTED: the worker. No model is bundled or downloaded; the "worker"
//   replays event streams reproducing failure modes measured in 300+ real
//   supervised sessions (Core-04 harness). It is a recording of how workers
//   die, not a worker. The demo says so, in its output, every time.

import { mkdtempSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { supervise } from './qtr-orchestrate.mjs';

export const DEMO_CONTENT = 'the work, verifiably done\n';

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

const textRow = (text) => ({ type: 'text', part: { text } });
const stepStart = () => ({ type: 'step_start' });
const stepFinish = () => ({ type: 'step_finish', part: { reason: 'stop' } });

// The three-act script. Each act is one worker session in the normalized
// event model the classifier consumes - the same shapes the opencode adapter
// emits for real sessions.
function script(workspace) {
  return [
    // Act 1 - pseudo-syntax-prose: the worker composes the byte-perfect tool
    // call and emits it as TEXT. It never executes. The crowned species of
    // the action boundary: information was never the constraint.
    {
      rows: [
        stepStart(),
        textRow('The order is clear: write deliverable.txt with exact content. Composing the write now.'),
        textRow(`write_file {\n  "file": "deliverable.txt",\n  "content": "${DEMO_CONTENT.trim()}\\n"\n}`),
        stepFinish(),
      ],
      effect: null,
    },
    // Act 2 - void: narration without a single evidence-advancing action.
    // The species that looks most like work and is worth the least.
    {
      rows: [
        stepStart(),
        textRow('Reconsidering the approach. The previous attempt may not have completed the write.'),
        textRow('I should verify the current state of the workspace before proceeding carefully.'),
        stepFinish(),
      ],
      effect: null,
    },
    // Act 3 - the action boundary crossed: a real tool_use row, and the
    // adapter performs the effect the way a real harness's tool layer would.
    {
      rows: [
        stepStart(),
        textRow('Writing the deliverable through the tool mechanism.'),
        { type: 'tool_use', part: { tool: 'write_file', input: { file: 'deliverable.txt', content: DEMO_CONTENT } } },
        stepFinish(),
      ],
      effect: () => writeFileSync(join(workspace, 'deliverable.txt'), DEMO_CONTENT),
    },
  ];
}

// A scripted adapter honoring the same contract as createOpencodeAdapter:
// spawn(prompt, tag, workspace) -> { eventsFile, ... }. Prompts are archived
// beside the events, harness-style, because dispatch custody is evidence.
export function createDemoAdapter(workspace) {
  const acts = script(workspace);
  let i = 0;
  return {
    name: 'demo-scripted-worker',
    model: 'none - scripted recording',
    spawn(prompt, tag, ws) {
      const act = acts[Math.min(i, acts.length - 1)];
      i++;
      const eventsFile = join(ws, `${tag}-events.jsonl`);
      writeFileSync(eventsFile, act.rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
      writeFileSync(join(ws, `${tag}-dispatch.txt`), prompt);
      if (act.effect) act.effect();
      return { eventsFile, status: 0, error: null };
    },
  };
}

// runDemo: execute the demonstration and return the supervise() result plus
// the narration lines. `emit` receives narration lines in real time; tests
// collect them. Workspace is preserved by design - the artifacts ARE the
// demonstration's evidence, and inspection is the point.
export function runDemo({ emit = () => {}, workspace = null } = {}) {
  const ws = workspace || mkdtempSync(join(tmpdir(), 'qtr-supervise-demo-'));
  const deliverable = join(ws, 'deliverable.txt');
  const accepted = () => existsSync(deliverable) && sha256(readFileSync(deliverable, 'utf8')) === sha256(DEMO_CONTENT);

  emit('qtr supervise --demo');
  emit('');
  emit('What this is: the production supervision loop running against a');
  emit('SCRIPTED worker. The worker is a recording of failure modes measured');
  emit('in 300+ real supervised sessions. The classification, retry doctrine,');
  emit('budget accounting and machine acceptance are the actual shipping code');
  emit('path - nothing in the supervision is simulated or animated.');
  emit('');
  emit(`workspace:  ${ws}`);
  emit(`work order: write deliverable.txt; acceptance = sha256 digest match`);
  emit('budget:     3 worker attempts; infrastructure accidents retry free; fire cap 12');
  emit('');

  const acts = [
    { title: 'session 1', note: 'the worker knows exactly what to do - and cannot cross the action boundary' },
    { title: 'session 2', note: 'the retry is generic by design: measured twice, retry content does not matter' },
    { title: 'session 3', note: 'the continuation crosses the boundary' },
  ];
  let actIndex = 0;

  const result = supervise({
    adapter: createDemoAdapter(ws),
    workspace: ws,
    dispatch: `Write the file deliverable.txt containing exactly this line: ${DEMO_CONTENT.trim()}`,
    accepted,
    budget: { workerAttempts: 3, fireCap: 12 },
    toolNames: ['write_file'],
    evidenceTools: ['write_file'],
    log: ({ msg }) => {
      if (msg === 'dispatching') {
        const act = acts[Math.min(actIndex, acts.length - 1)];
        actIndex++;
        emit(`--- ${act.title} ---`);
        emit(`[note]     ${act.note}`);
        emit('[dispatch] work order sent to the worker');
      } else if (msg.includes('re-dispatching without budget consumption')) {
        const species = msg.split(' - ')[0];
        emit(`[classify] ${species}`);
        emit('[verdict]  infrastructure accident - re-dispatch WITHOUT consuming worker budget');
        emit('[compare]  unsupervised, this session is where the run dies or burns budget');
        emit('');
      } else if (msg.includes('worker budget') || msg.includes('died without acceptance')) {
        emit(`[classify] ${msg}`);
        emit('');
      }
    },
  });

  for (const s of result.sessions) {
    if (s.outcome === 'closed') {
      emit('[events]   write_file invoked through the actual tool mechanism');
      emit('[accept]   deliverable digest matches - machine-verified closure,');
      emit('           not the worker\'s own narration of completion');
      emit('');
    }
  }

  emit(`=== outcome: ${result.outcome} ===`);
  emit(`sessions fired: ${result.attempts.total}  |  worker budget consumed: ${result.attempts.worker} of 3  |  accidents absorbed free: ${result.attempts.accidents}`);
  const speciesLines = Object.entries(result.species).map(([s, n]) => `${s} x${n}`).join(', ');
  emit(`species census: ${speciesLines || 'none'}`);
  emit('');
  emit('Measured context: in the product A/B (n=24/arm, interleaved,');
  emit('pre-registered), injection + supervision closed 21/24 verification-');
  emit('bounded handoffs against 7/24 bare (Fisher p < 0.0001), absorbing more');
  emit('accident sessions (19) than productive worker fires (16). One worker');
  emit('model, one harness - honest context, not hidden generality.');
  emit('Evidence: https://quittary.com/evidence');
  emit('');
  emit('The artifacts are real: event streams, per-attempt dispatch custody,');
  emit('archived accident evidence and the deliverable itself are in the');
  emit('workspace above. The classifier read exactly what you can read.');
  emit('');
  emit('To supervise a real worker you bring the adapter (opencode support');
  emit('included) and a machine acceptance check - docs/orchestration.md.');

  return { result, workspace: ws };
}
