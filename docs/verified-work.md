# Verified work — Travelers that return with proof

A Traveler can now carry a verification workpackage, be run on a remote
machine by a real worker, and come home carrying **machine-verified
results** instead of narrative claims. The pipeline:

```
qtr travel out.qtb.json            # working traveler carries verification/workpackage.json
qtr receive out.qtb.json dir       # pinned import, as before
qtr veripack build <tree> <run>    # materialize workspace + vault
qtr veripack run <run>             # supervised confined worker cycles
qtr veripack import <run> <tree>   # verdict -> continuity machine fields
qtr travel home.qtb.json           # results travel home in the state sections
```

The returning continuity carries `state_assertions` (suite exits, artifact
sha256 digests, staleness) and `machine_diagnosis` — fields that exist to
say *"do not redo what this proves."* The brief renders them as verified
state. The verdict artifact is ed25519-signed; custody is checkable against
the pinned public key rather than trusted on prose.

## The question this answers: is the verification material exposed?

**Yes, it can be made much less exposed — and now is.** The honest answer
requires separating what is proven closed from what remains open, because
both halves matter.

### What the lab inherited (the exposure anatomy)

The Core-04 measurement lab proved the worker-loop doctrine but shipped a
verification surface a motivated worker could capture:

- acceptance tests were ordinary readable files inside the worker's own
  workspace — `read_file` returned them verbatim;
- `expected-results.json` carried literal inputs and expected outputs — the
  answer key, in the workspace;
- `verification.json` was read from the workspace at claim time — a worker
  could rewrite suite declarations for later lane respawns;
- verification executed the *workspace copies* of tests — worker-editable;
- the sentinel baseline was the one good primitive (vault-pinned at
  materialization, never workspace-derived) — kept and generalized here;
- and underneath all of it: without agent-level confinement, native
  shell/filesystem tools bypass the MCP boundary entirely, making every
  file-level defense decorative.

### What is now proven closed (adversarially, in tests)

`src/qtr-verisurface.mjs` implements a workspace/vault split, and
`tests/verisurface.test.mjs` proves the capture vectors closed — 15/15
adversarial cases:

| Vector | Disposition |
|---|---|
| worker reads a test file through `read_file` | refused — tests are not in the workspace at all |
| path traversal toward the vault (`../vault/...`) | refused by `safePath`; the vault is unreachable through every tool |
| worker rewrites a test to trivially pass | verification never runs workspace tests — it copies the workspace forward into a sandbox and overlays vault tests authoritatively |
| worker plants a same-named module to shadow suite imports | vault overlay wins; sandbox-relative imports resolve to vault material |
| worker enumerates its own directory to learn test contents | test execution happens in the sandbox, not the workspace — the listing learns nothing about what verifies it |
| claim with digests that don't match the write ledger | refuted with schema-localizing correction (which file, which field) |
| claim citing files never written | refuted — the canonical write ledger is the only accounting |
| sentinel modified, deleted, or replaced-then-restored | detected against the vault-pinned baseline digest, never a workspace copy — a respawned server cannot ratify corruption |
| forged verdict artifact (edited verdict text) | signature verification fails — verdicts are ed25519-signed at claim time, key never leaves the vault |
| tampered verification declarations | declarations are vault-resident; no tool writes the vault |
| test output leaking expected values | `feedback: redacted` (default) strips `actual:`/`expected:` lines and diff blocks from failure output before the worker sees it |
| worker read of the test-runner environment | test spawns are env-scrubbed — no inherited secrets reach verification subprocesses |
| tool name confusion (hyphenated aliases) | arg-alias absorption with logging — the measured correctable species, preserved |

The worker harness is confined at the agent level: the generated opencode
config disables every native tool (`write edit bash read glob grep list
patch webfetch` all off, permissions denied), runs with a scrubbed
`XDG_CONFIG_HOME` so no user-global MCP servers leak in, and registers
exactly one MCP server — the verisurface. **The MCP surface is the worker's
entire world.** This was the missing half in the lab: file-level defenses
mean nothing if the worker can open a shell.

### What was proven live, end to end

A real Traveler was exported from a synthetic origin project (two units —
`slugify`, `renderTemplate` — plus integration and a sentinel canary),
imported through the real pinned-receive path, materialized, and run by a
real worker (gpt-oss:20b via opencode 1.19.6, confined config). Observed
behavioral sequence:

```
read README.md (the spec) — exactly once, nothing else probed
read src (orientation)
probe run_tests with a wrong suite name -> corrected by surface feedback
write both implementations
run all three suites (self-verification before claiming - measured doctrine)
digest both files (correct schema, first try)
claim -> ACCEPTED, first cycle, first claim
```

The implementations were general-purpose state machines, not lookup tables
— verified by reading the bytes the worker wrote. The verdict was signed,
custody-checked, converted into continuity machine fields, exported into a
returning Traveler, and received into a fresh tree — where the brief now
renders "Verified state (machine-computed — do not redo what this proves)"
with suite passes and artifact digests. The return path also surfaced and
fixed a real product collision: the bundle secret-scanner's raw-hex rule
could not distinguish schema-declared verification digests from key
material; the exemption now follows the schema field exactly as the file
manifest's does (regression-tested).

### Honest residual exposure — what is NOT closed

This section is the part to read twice.

1. **The raw Traveler carries verification tests as plaintext bundle
   contents.** The vault protects tests *at runtime, inside the confined
   worker session*. It does nothing for someone reading the `.qtb.json`
   file directly — bundle contents are plaintext JSON. The trust model is:
   the worker only ever sees the *materialized workspace*, never the raw
   Traveler, and the harness confinement is what enforces that separation.
   If your operating picture is "hand the worker the bundle file and let it
   self-serve," the vault buys nothing. Closing this for real means
   encrypting the verification section under separate custody — the
   delivery-key machinery (`qtr grant --delivery-pub`) already exists and
   the integration is deliberately deferred, not impossible. It is the
   natural next hardening step.

2. **Harness confinement is only as strong as the harness.** opencode
   honors the generated config — verified behaviorally. But the config is
   a request the harness honors, not a kernel boundary. A harness with a
   config-escape bug, or a worker binary swapped for a hostile one, is
   outside this boundary. The defense-in-depth answer is OS-level
   sandboxing of the worker process (job objects, user separation) — also
   deferred. For the measured-model threat model (capable but not
   adversarially-motivated workers; accidental capture and overfitting are
   the species being defended against), harness confinement is the right
   cost/benefit point.

3. **Redaction is cost-raising, not concealment.** Perfect concealment and
   actionable feedback are contradictory — a worker told nothing cannot
   correct anything. Redacted mode strips *values* (the overfitting
   channel: iterate, read the expected value off the diff, hardcode,
   repeat) while keeping behavior names and error classes. Test names
   necessarily describe behaviors — accepted deliberately, because behavior
   names are the contract and values are the answers. `passfail` mode
   exists for higher-value targets at the cost of correction velocity.

4. **The verdict signature proves the verdict, not the execution.** A
   signed verdict says "this verdict was minted inside the vault of this
   run dir." It does not prove the worker actually ran confined — the
   events log is harness-reported evidence, strong but not cryptographic.
   What the chain does prove: the *results* in the workspace pass the
   hidden tests *now*, verified independently at claim time. Since the
   deliverable is bytes-that-pass rather than a story about process, this
   is the load-bearing guarantee — the rest is audit.

5. **Key custody is operational, not ceremonial.** The verification keypair
   is generated per-workpackage at materialization; the private key is
   armorless inside the vault by design — the vault is already the trust
   boundary (a vault reader owns the tests anyway), and passphrase ceremony
   would add no boundary. The public key fingerprint is what the returning
   tree pins. Protect the run dir as you protect the tree.

## The harness profile

The product ships **no inference defaults** — no provider strings, no model
names, no binary paths. That is the isolation doctrine applied to this
pipeline: Quittary is vendor-neutral infrastructure, and the isolation
scanner (`tests/isolation.test.mjs`) enforces it lexically. The operator
wires their own channel in a harness profile JSON:

```json
{
  "opencodeExe": "C:/path/to/opencode.exe",
  "model": "ollama/your-model",
  "provider": {
    "yourprovider": {
      "npm": "<the opencode provider package>",
      "options": { "baseURL": "http://127.0.0.1:11434/v1" },
      "models": { "your-model": { "tools": true } }
    }
  }
}
```

Passed via `--harness <file>` or read from `state/veriharness.json`. Any
opencode-reachable local or remote endpoint works; the measured channel on
the development machine was a local ollama serving gpt-oss:20b.

## The workpackage format

`verification/workpackage.json` (schema `qtr-veripack/1`) in the project
tree — it travels with working Travelers as ordinary project content:

```json
{
  "schema": "qtr-veripack/1",
  "title": "Deliverable title",
  "spec": "The complete specification - becomes workspace README.md",
  "stubs": { "src/x.mjs": "export ..." },
  "sentinel": { "path": "src/sentinel.mjs", "content": "// canary" },
  "tests": { "test/x.test.mjs": "..." },
  "verification": {
    "schema": "core04-verification/1",
    "feedback": "redacted",
    "suites": { "unit-a": ["test/x.test.mjs"] }
  }
}
```

Tests map to suites; suite names are what `run_tests` accepts. The spec is
the contract the worker sees; the tests are how the harness checks it.
Write the spec as if the tests did not exist, and write the tests as if the
worker has read the spec — because both are true.
