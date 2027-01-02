# Orchestration: supervised worker sessions

`src/qtr-orchestrate.mjs` — session supervision for AI workers, ported from a
measured experimental doctrine. This is a library primitive: you bring the
worker, the verifier, and the integration; Quittary brings the control loop.

## What it is for

AI worker sessions die at the action boundary in specific, classifiable ways
that have nothing to do with the work: the worker composes a correct tool call
and emits it as plain text; the model produces an empty generation mid-work;
the transport corrupts the final action. These are infrastructure accidents,
not worker failures — and in every shipping multi-agent framework we measured,
they silently consume the worker's budget or kill the run.

`supervise()` runs the loop that the measurements say works: spawn the worker,
machine-check completion after every session, classify deaths, and re-dispatch
accidents **without consuming the worker's budget**. Only authentic failures
(unclassified deaths) consume budget.

## The evidence basis

Every design decision in this module traces to a pre-registered measurement in
the QTR Core-04 harness (one worker model, synthetic verification-bounded
tasks — honest context, not hidden generality):

- Workers die emitting byte-perfect tool calls as prose — information was never
  the constraint; the action boundary is.
- Budget-free accident retries are the active ingredient. In the product A/B
  (n=24/arm, interleaved), the package — injection + supervision — closed 21/24
  verification-bounded handoffs against 7/24 bare (Fisher p < 0.0001), absorbing
  more accident sessions (19) than productive worker fires (16).
- Dispatch *content* in retries measurably does not matter — twice,
  independently (accident species and completion-narrative species). The retry
  is the medicine; what it says is decoration. That is why the retry templates
  here are short and generic.
- Machine-verified state injected into every dispatch eliminates redo-work
  (p < 0.0001 in prior series) — so `memory` injection is built in rather than
  optional.

## See it first: the demo

```text
qtr supervise --demo
```

runs the production control loop against a scripted worker in a temporary
workspace — no tree, keys or setup required. The worker replays failure modes
measured in real supervised sessions (the signature species: a byte-perfect
tool call emitted as text, then a void); the classification, retry doctrine,
budget accounting and machine acceptance are the actual shipping code path,
and the narration says so. Artifacts — event streams, dispatch custody,
accident archives, the deliverable — are preserved for inspection.

## Usage

```js
import { supervise, createOpencodeAdapter } from './qtr-orchestrate.mjs';

const result = supervise({
  adapter,            // session spawner - see the contract below
  workspace,          // directory the worker operates in
  dispatch,           // the initial work-order text
  accepted: () => /* machine-checked completion, truthy when done */,
  budget: { workerAttempts: 3, fireCap: 12 },
  continuity: { root, projectId },   // optional - action_failure write-back
  telemetryPath,                     // optional - JSONL census accumulation
  toolNames,                         // for pseudo-syntax detection
  evidenceTools,                     // tools whose use counts as evidence progress
  memory,                            // optional continuity record - injection
});
```

Returns `{ outcome, attempts, species, sessions, wallMs }` with outcome one of
`closed | exhausted | firecap`.

### The adapter contract

```js
adapter.spawn(prompt, tag, workspace) -> { eventsFile, ... }
```

Spawn one worker session synchronously; return the path to its JSONL event
log. The event log drives all classification: `text` rows, `tool_use` rows
(with `part.tool` names), `step_finish` rows. `createOpencodeAdapter` is the
included implementation for opencode (`--format json` streams); anything that
produces equivalent rows works — the classifier never sees your worker, only
its events.

### `accepted()` is mandatory

supervise refuses to run without a machine completion check. Without a
verifier there is no honest completion signal — a worker's own narration of
completion is exactly the failure this module exists to survive.

### Death species detected

`claim-payload-prose`, `argument-fragment-prose`, `markdown-claim-prose`,
`pseudo-syntax-prose` (the worker writes the tool call out as text — the
signature species of the action boundary), `void`, `tail-void` (empty
generations), `transport-death`. Accidents re-dispatch free. Everything else
is an authentic worker outcome and consumes budget.

### The census

`appendTelemetry` rows accumulate per session with model attribution;
`aptitudeCensus` aggregates species/outcome/accident rates per model —
`qtr census` prints it. Worker reliability is model-dependent and measurable;
this is the surface for knowing which models close what.

## Honest limitations

- Measured with one worker model in one harness. Species rates are
  model-dependent; closure rates do not transfer across models without
  replication — the census exists precisely because of that.
- This is a primitive, not a daemon. Process lifecycle, concurrency, and lane
  management are your integration.
- The evidence for injection + supervision is strong; the evidence is also
  young. The measurements are published in the harness custody chain so you
  can check them rather than trust them.
