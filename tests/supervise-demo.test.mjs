import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { runDemo, DEMO_CONTENT, createDemoAdapter } from '../src/qtr-supervise-demo.mjs';

function collect() {
  const lines = [];
  return { lines, emit: (l) => lines.push(l) };
}

test('demo: closes through the production loop with zero worker budget consumed', () => {
  const { lines, emit } = collect();
  const { result } = runDemo({ emit });
  assert.equal(result.outcome, 'closed');
  assert.equal(result.attempts.total, 3);
  assert.equal(result.attempts.worker, 0, 'accident deaths must not consume worker budget');
  assert.equal(result.attempts.accidents, 2);
  assert.deepEqual(result.species, { 'pseudo-syntax-prose': 1, void: 1 });
});

test('demo: artifacts are real and inspectable - deliverable, events, dispatch custody, archives', () => {
  const { emit } = collect();
  const { workspace } = runDemo({ emit });
  assert.equal(readFileSync(join(workspace, 'deliverable.txt'), 'utf8'), DEMO_CONTENT);
  const files = readdirSync(workspace);
  for (const tag of ['attempt1', 'attempt2', 'attempt3']) {
    assert.ok(files.includes(`${tag}-events.jsonl`), `${tag} events preserved`);
    assert.ok(files.includes(`${tag}-dispatch.txt`), `${tag} dispatch custody preserved`);
  }
  // Accident evidence archived beside the events, harness-style.
  assert.ok(files.some((f) => f.includes('pseudosyntaxprose')), 'accident archive preserved');
  // The dispatch of session 1 is the original work order; session 2's is the
  // measured generic retry doctrine - re-orienting, never lecturing.
  const first = readFileSync(join(workspace, 'attempt1-dispatch.txt'), 'utf8');
  const retry = readFileSync(join(workspace, 'attempt2-dispatch.txt'), 'utf8');
  assert.ok(first.includes('deliverable.txt'));
  assert.ok(/never write tool names, tool calls, or tool arguments as text/.test(retry));
});

test('demo: narration is honestly labeled - scripted worker, production supervision, no overclaim', () => {
  const { lines, emit } = collect();
  runDemo({ emit });
  const text = lines.join('\n');
  assert.ok(/SCRIPTED worker/.test(text), 'labels the worker as scripted');
  assert.ok(/nothing in the supervision is simulated or animated/.test(text));
  assert.ok(/recording of failure modes measured/.test(text));
  assert.ok(/One worker\s+model, one harness - honest context/.test(text), 'limitations travel with the numbers');
  assert.ok(/machine-verified closure/.test(text));
  // The claim boundary: supervision is real, the worker is not. Any wording
  // implying a live model ran would be dishonest marketing in executable form.
  assert.ok(!/real worker ran|live model|actual LLM/i.test(text));
});

test('demo adapter: honors the adapter contract shape', () => {
  const { emit } = collect();
  const { workspace } = runDemo({ emit });
  const adapter = createDemoAdapter(workspace);
  const r = adapter.spawn('prompt text', 'probe', workspace);
  assert.ok(typeof r.eventsFile === 'string' && existsSync(r.eventsFile));
  assert.equal(adapter.name, 'demo-scripted-worker');
  // Events are the normalized model the classifier consumes.
  const rows = readFileSync(r.eventsFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(rows.every((row) => typeof row.type === 'string'));
});

test('demo: sabotaged acceptance never closes - machine verification is load-bearing', async () => {
  // Negative control: the exact same scripted worker, but the machine check
  // always fails. Closure must become impossible no matter what the worker
  // writes or says - the doctrine that worker narration is not completion.
  const { supervise } = await import('../src/qtr-orchestrate.mjs');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const ws = mkdtempSync(join(tmpdir(), 'qtr-demo-negcontrol-'));
  try {
    const result = supervise({
      adapter: createDemoAdapter(ws),
      workspace: ws,
      dispatch: 'Write the file deliverable.txt containing exactly this line: the work, verifiably done',
      accepted: () => false,
      budget: { workerAttempts: 3, fireCap: 12 },
      toolNames: ['write_file'],
      evidenceTools: ['write_file'],
    });
    assert.notEqual(result.outcome, 'closed');
    // The deliverable was actually written in act 3 - and closure STILL did
    // not happen, because the machine check, not the artifact's existence in
    // isolation, is the completion signal the integrator controls.
    assert.equal(readFileSync(join(ws, 'deliverable.txt'), 'utf8'), DEMO_CONTENT);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});
