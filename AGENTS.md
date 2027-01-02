# AGENTS.md

**First read: [CONTEXT.md](CONTEXT.md) — the canonical full-scope briefing.**
It consolidates what the project is, its doctrine, architecture, landmines,
active backlog, and how the owner works. Updating CONTEXT.md is part of the
definition of done for any milestone.

## Quick reference for agents working in this repository

| Command | What it does | Typical use‑case | Notes / gotchas |
|--------|--------------|-----------------|------------------|
| `qtr init` | Seed a new Quittary workspace: creates `state/registry.json`, optionally creates the admin tree and 2FA. | First‑time setup or restoring a tree from a backup. | If `state/registry.json` already exists, the command resumes the admin‑creation step only. Do **not** run this on a repo that already has a Quittary tree – it will refuse to overwrite the registry. |
| `qtr init --admin <id> -p <pw>` | Create a fresh admin tree immediately. | Bootstrapping a new workspace from a clean slate. | The admin password must be at least 8 characters. |
| `qtr status` | Prints the current task status: *pending, blocked, next* etc. | Quick sanity check of a running tree. | Requires that `state/registry.json` exists. |
| `qtr serve` | Launch the local dashboard at `http://127.0.0.1:4173`. | Human‑friendly UI for project management. | No arguments; you can add `--port <n>` to change the port. |
| `qtr launch …` | Master launcher commands: `list`, `launch`, `pack`, `resume`, `suspect`, `adjudicate`, `scan`. | Managing launch packages and recovering from failures. |
| `qtr checkout <proj> -u <user> -p <pw> [--ttl <ms>]` | Check out a specific project with user credentials; optional TTL for the checkout. | Grant a temporary, authenticated view of a project for an external tool or collaborator. |
| `qtr checkin <co_token> [--note <text>]` | Check in a previously checked‑out project. | Return a checkout token to the tree after external use. |
| `qtr intent --objective <text> [--constraints <text>]` | Register a new high‑level intent for the current tree. | Defining a new work item. |
| `qtr checkpoint --summary <text> --next <text> [--decision --reason --supersedes N --failed --blocker --evidence --files --environment]` | Record a checkpoint: what was done, what next. | Every meaningful milestone should end with this command. | Machine-verified inputs: `--state-assertions/--machine-diagnosis/--action-failure <file.json>` accept machine-authored JSON files only (never hand-typed); a file containing JSON `null` clears the field. |
| `qtr census <telemetry.jsonl> [--json]` | Report per-model session accident rates by species from supervisor telemetry. | Reading the model-aptitude census accumulated by `qtr-orchestrate` supervision. | |
| `qtr veripack build <tree> <run-dir>` | Materialize a verification workpackage into a runtime workspace+vault layout. | Staging a verified-work run from a project carrying `verification/workpackage.json`. | Refuses to overwrite a non-empty run dir. |
| `qtr veripack run <run-dir> [--cycles n] [--harness f]` | Run the supervised confined-worker loop against a materialized run dir. | Executing the verified-work cycle: worker -> hidden tests -> signed verdict. | Requires a harness profile (`--harness` or `state/veriharness.json`) shaped `{opencodeExe, model, provider}` - the product ships no inference defaults. |
| `qtr veripack import <run-dir> <tree>` | Convert the latest signed verdict into continuity machine fields in the download tree. | The return path: verified results become `state_assertions`/`machine_diagnosis` so home knows not to redo what is proven. | Refuses unsigned/tampered verdicts - custody is signature-checked. |
| `qtr resume [--json]` | Print the brief that a fresh agent would copy into a new chat. | Quickly hand a worker over to another AI. | The brief carries machine-verified sections (verified state, machine diagnosis, last action failure, signed perimeter) immediately after the next action when recorded. |
| `qtr travel <out.qtb.json> [--key-pass <pw>] [--context-only] [--encrypt]` | Create a **Traveler** bundle for the current state. | Deliver a signed, optionally encrypted snapshot of a project to a downstream party. |
| `qtr hook [--capture-draft]` | Editor hook – consumes one JSON event on stdin. | Integrate with a code editor to capture commit events. |
| `qtr mcp` | Print the MCP (Model Context Protocol) tool catalog; no project access. |
| `qtr mcp --list-tools` | Print catalog as JSON and exit. |
| `qtr mcp --dashboard <port>` | Request read‑only access from the local dashboard. |
| `qtr mcp --project <absolute-folder>` | Open read‑only MCP over stdio for the given folder. |
| `qtr mcp --intake <absolute-folder> [--approved-baseline <sha256>]` | Intake a project over MCP with an optional baseline hash. |
| `qtr baseline preview <absolute-folder> <request.json>` | Owner review of a proposed baseline change. |
| `qtr export <out.qtb.json> [--content]` | Export the current state as a Traveler (un‑encrypted). |
| `qtr grant <licensee-id> [--rights a,b] [--ttl <ms>] [--delivery-pub <pem>]` | Grant a licensee permissions and optionally publish a public key for delivery. |
| `qtr send <outdir> --licensee <id> [--content] [--delivery-pub <pem>]` | Bundle a project, sign it, and output the package, signer, and PIN instructions. |
| `qtr receive <bundle> <dir> [--pin k --pubkey f] [--confirm]` | Receive a bundle, verify signature, and install it. |
| `qtr verify <dir>` | Audit context integrity of an imported copy. |
| `qtr probe <dir>` | Test whether an imported copy is usable. |
| `qtr anchor [--publish <url>]` | Sign and record a chain‑head attestation; optionally publish it. |
| `qtr keys [--delivery | --encrypt --key-pass <pw> | --release --key-pass <pw>]` | Manage cryptographic keys: deliver‑mode, encrypt a bundle, or release the tree. |
| `qtr activate <serial>` | Bind a quittary.dev purchase serial to the tree. |
| `qtr reverify` | Re‑check the bound serial with the issuer. |
| `qtr backup <file> -p <pw>` | Export an encrypted state archive (registry, keys, tree). |
| `qtr restore <file> -p <pw>` | Restore a state archive, overwriting the existing tree. |
| `qtr tree 2fa [user] -u u -p pw` | Enroll two‑factor authentication for the tree. |
| `qtr sink [--port n] [--state dir] [--seed json]` | Run the licensing service (anchors, grants, holders). |
| `qtr test` | Run the full test suite (`node --test tests/*.test.mjs`). |

---

### Environment and context

* **Node.js ≥ 22** is required. The code is ES‑module syntax (`.mjs`).
* The CLI looks for the project root by walking up from the current directory until it finds a folder that contains either `state/` or `qtr.mjs`.  The `QTR_ROOT` environment variable can be set to pin a specific root.
* A fresh tree starts with `state/registry.json` (created by `qtr init` or `scripts/init-state.mjs`).  Do **not** delete this file unless you want to wipe the tree.
* The admin user created during `qtr init` is the only account that can perform privileged actions.  Use `qtr tree 2fa` to add 2FA after setup.

---

### Common pitfalls

* Running `qtr init` on a folder that already has a Quittary tree will refuse to overwrite the existing registry.
* `qtr travel` and `qtr export` produce **Traveler** bundles; they are signed and may be encrypted with `--encrypt`.  The receiver must provide the correct key‑pass or PIN to unwrap them.
* `qtr mcp` without `--dashboard`, `--project`, or `--intake` gives you the catalog only – no project data will be accessible.
* The backup/restore commands operate on the entire state directory, including keys; keep the backup file secure.

---

### Quick checklist for an agent

1. Verify that the project root contains `state/registry.json`.  If not, run `qtr init`.
2. If you need an admin account, run `qtr init --admin <id> -p <pw>` or use the interactive prompt.
3. Start the dashboard with `qtr serve` to get the web UI.
4. When a new task is defined, record it with `qtr intent` and then progress with `qtr checkpoint`.
5. When a milestone is reached, use `qtr travel` (or `qtr export`) to hand off a Traveler.
6. For external tools, obtain a read‑only MCP session with `qtr mcp --dashboard <port>` or `qtr mcp --project <abs>`.

---

This file contains only the minimal, agent‑centric commands that avoid repetitive guesswork.  For deeper architectural understanding, see the source files under `src/` and the documentation under `docs/`.
