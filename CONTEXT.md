# Quittary — full context in one file

**Read this first. This is the canonical briefing for any agent or session
starting work on this project. It consolidates what the other docs carry in
scatter; they remain as deep-dives, this file is the scope. It is a living
document — updating it is part of shipping any milestone (see the duty at
the end).**

This file is public-safe by deliberate design: the repository is public,
so it carries product scope only — no internal machine topology, personal
details, or local paths. Internal annex material lives outside the repo.

Last updated: 2027-01-02, after the 0.7.3 dashboard-coherence release.

---

## 1. What this is

**Quittary is a local-first, agent-independent engineering continuity
control plane.** The thesis: *the work remembers, the worker can change.*
Projects own their context; agents are replaceable workers. A checkpoint
records the decision, what failed, and the exact next action — not a chat
transcript. A **Traveler** is the signed, portable bundle that carries a
project across machines, IDEs, and AI providers. Primary success criterion:
*new machine, new IDE, no chat history — continue.*

The name comes from *quittance* — the legal receipt-of-discharge: the
product is the receipt your deliverable carries.

Current published state: **v0.7.3 on npm**, site at quittary.com (landing
`/travelers`, API/checkout on quittary.dev), this repo is the product.
Commercial model is settled law (recorded in the owner-local DECISIONS.md): local use free, Pro for
licensed client deliveries, contractual not metered.

## 2. The doctrine — how evidence works here

These are not slogans; they decide disputes:

- **Bytes over narrative.** A claim, a passing test, and owner acceptance
  are different kinds of evidence. Never report from memory or plausible
  reconstruction — re-read the source this run.
- **Machine state beats re-derivation.** continuity-v2 machine fields
  (`state_assertions`, `machine_diagnosis`, `action_failure`) exist so the
  next worker does not redo what is already proven. They are written by
  machines (JSON files), never hand-typed prose.
- **Verify the verifier.** Test infrastructure is attack surface. Sentinels
  detect fixture corruption; verification material is custody, not content.
- **Decisions are recorded once and not re-litigated.** The decisions register is
  owner-local and not re-litigated without explicit reason.
- **Isolation is lexical.** `tests/isolation.test.mjs` scans src/ for
  vendor couplings and sibling-project references. The product is
  vendor-neutral infrastructure — no inference provider names, no machine
  paths, no references to sibling experiments in product source.
- **The repo is public.** Nothing internal — personal details, machine
  topology, local paths, unreleased strategy — is committed. Internal
  context lives outside the repo and is handed to agents separately.

## 3. Architecture map (src/, ~65 modules — the load-bearing ones)

| Subsystem | Modules | What it does |
|---|---|---|
| Continuity core | `qtr-continuity`, `qtr-dash-continuity` | checkpoints, machine fields, the brief ("do not redo what this proves") |
| Travelers | `qtr-bundle`, `qtr-travel-lock`, `qtr-seal` | signed portable bundles; export/import; secret-scanning with schema-aware digest exemptions; signer pinning |
| **Verified work** | `qtr-verisurface`, `qtr-veripack` | the newest subsystem: hidden-test verification surface + worker harness bridge. Workers implement deliverables in a confined workspace; verification lives in a vault they cannot reach; verdicts are ed25519-signed and return into continuity. See docs/verified-work.md |
| Dashboard | `qtr-serve`, `qtr-dash-*` | zero-dependency local web UI on 127.0.0.1:4173; inception wizard, intake, project panes, workspace management |
| MCP | `qtr-mcp`, `qtr-mcp-broker`, `qtr-mcp-client`, `qtr-mcp-pair` | read-only project access for agents; tool catalog; hyphenless tool names (harmony-format transport) |
| Orchestration | `qtr-orchestrate`, `qtr-coordinator`, `qtr-supervise-demo` | multi-agent supervision, model-aptitude census |
| Commerce/identity | `qtr-license`, `qtr-identity`, `qtr-keys`, `qtr-anchor`, `qtr-scope*` | licensing chain, ed25519 signing throughout, scoped perimeters with signed manifests |
| CLI spine | `qtr.mjs` (repo root) | every command in AGENTS.md's table |

## 4. Verification — how to prove anything

```
node --test tests/*.test.mjs     # the full suite, ~395 tests, seconds on a healthy machine
node --test tests/<one>.test.mjs # isolation while iterating
```

Suite green is table stakes. For UX work, **browser-verify before merge** —
the wizard batch caught a real bug (checkpoint next-action requirement)
only because browser testing exercised the true flow. CI runs test +
semgrep + gitleaks + a Cloudflare Workers build; all four must pass.
Known nuisance: occasional single-test flakes under heavy parallel load;
on Windows they present as EPERM-rename failures in fixture setup
(antivirus locking the atomic-write tmp file), never assertion failures -
different tests fail on identical code across runs. Re-run before believing a failure.

## 5. Hard landmines — learn from scars

- **The worktree trap**: development uses linked worktrees, and `main` is
  typically checked out in another one — `git checkout main` fails inside
  a worktree. Branch off `origin/main` directly.
- **PowerShell is not bash**: no heredocs in shell commands; `npx` breaks in
  PowerShell for npm-global execution — use `npx.cmd` in user-facing copy.
- **UTF-8 BOMs brick JSON state files.** Windows editors/redirects write
  them. The continuity loader is BOM-tolerant; don't regress it, and strip
  BOMs when you find them.
- **Cross-language escaping**: generating JS test content through shell
  templates corrupts `$`/`${}` sequences. Verify generated content
  byte-level before trusting it.
- **Worker-harness config contamination**: supervised worker sessions must
  run with a scrubbed `XDG_CONFIG_HOME` plus an explicit config path, or
  the operator's global agent-tool config (MCP servers, tool grants) leaks
  into the confined session. Regression-tested in veripack tests.
- **Platform-dependent path validation is no validation**: backslash and
  drive-letter traversal semantics differ across OSes; the verification
  surface treats both as hostile on every platform.
- **This repo checkout is not itself a live Quittary tree** — continuity
  for the product happens in git, PRs, and this file. Don't run `qtr init`
  here.

## 6. What shipped recently (the proof this file is current)

| When | What |
|---|---|
| 2027-01-02 | **v0.7.0-0.7.3, same day** - the update channel repaired end to end (launchpad resolver, handoff race fix, content-addressed icon); questions stage individually with structured affordances, and answering actually closes them; permission asks re-sign the widened perimeter instead of recording advice; the dashboard grows the Connect-agents page, the Danger zone, dark/light/colorblind-safe themes with a moonlit night landscape, and brand coherence throughout. |
| 2027-01-02 | **PR #23 — verified work**: Travelers carry verification workpackages; confined workers execute them; signed verdicts return into continuity. Live end-to-end proof with a real local-model worker, first-cycle acceptance, general-purpose implementations confirmed by byte inspection. Two latent bugs surfaced and fixed: scanner-vs-digest collision, BOM bricking. |
| 2027-01-02 | **PR #22 — inception wizard batch**: seed copy, approval-pane folder picker, perimeter prefill trap fixed, structure questions render inline with answer recording, decision checkpoints write to project memory. Browser-verified end to end. |

## 7. Active backlog

**Layering:** a program-level register exists owner-local (end goals,
evidence-derived needs, feature ideas — the measurement program this
product grew out of). What follows here is the product-facing subset;
program-level needs land in this list when they become product work.
Agents with owner-machine access can be pointed at the register for the
full picture; it is not in this repo by design (see the public-hygiene rule).

1. **Seed-evidence → structure pane prominence** — evidence gathered at
   inception should surface prominently in the project structure pane.
2. **Traveler encryption posture for verification sections** — the known
   residual exposure: raw bundles carry verification tests as plaintext.
   The delivery-key machinery exists; integration is deliberately deferred.
   See docs/verified-work.md's residual-exposure analysis.
3. **Test-harness parallelism flake hardening.**
4. **Ownership transfer as a governed act** - the owner key is the workspace
   root of trust and can never be deleted, but succession/transfer is real
   future scope: signed, audited, never a delete button.
5. **Agent-plugin distribution surface** - package the read-only MCP tools
   as a self-connecting plugin for agent hosts that support plugin-carried
   MCP servers, so connecting a project stops being a manual per-workspace dance.
6. **Consent-gated machine inventory** - the locker probe architecture
   (qtr-locker machineCapabilities) is deliberately local/offline/opt-in but
   shallow today. The owner-shaped version: the user explicitly agrees to a
   scan of installed programs, available models, and hardware, so tool
   declarations can be probe-verified rather than bare claims. Never a
   network call; the scan result is evidence the owner inspects first.
7. **Cloud remotes for Traveler exchange** - today Travelers move as files
   by hand. GitHub/cloud-storage remotes as governed send/receive endpoints;
   the anchor --publish url concept already exists for attestations.

## 7a. The update channel, repaired (2027-01-02)

The stranding species is dead at the architecture level. One resolver
(`src/assets/quittary-launch.mjs` — the stable interface, forward-only)
scans every install layout and launches the newest valid package; exactly
one constant `Quittary.lnk` points at it forever; every canonical-workspace
serve self-heals both; the setup installer is versionless and is the
external recovery vector for anyone the channel itself cannot reach.
Details and honest residuals: docs/launchpad.md.

## 7b. The brand carried into the dashboard (2027-01-02)

The public identity — the golden-hour field-guide landscape — now owns the
first impression: the sign-in renders the cover scene (derived, not copied,
from brand/quittary-cover.svg) with the serif wordmark in the cover's own
evergreen ink. The dark surfaces (rail, tickets) deepened from neutral
charcoal into the brand evergreen pair. The line-art illustration stays
inside tickets, where the launch-card design language puts it.

## 8. How work happens here

- **Real-use friction is the roadmap.** When the owner hits a problem in
  real use, that report is the next batch — lived experience is the spec.
- **Evidence over speculation, always.** Measure before answering; say
  "checking" rather than guessing. Claims get tested.
- **Directness is respect.** No validation-seeking, no hedging filler.
- **Destructive operations need explicit confirmation** — always.
- **Public hygiene is a release gate of its own**: before merging anything
  new, ask whether a line would matter if a stranger read it — because
  they can.

## 9. The maintenance duty

**This file is part of the definition of done.** When a milestone ships —
PR merged, release cut, doctrine changed, backlog re-ordered, landmine
discovered — the same commit or its immediate follow-up updates CONTEXT.md.
Sections most likely to move: §6 (recent ships — keep to ~3 rows, roll
older into one line), §7 (backlog order), §5 (new scars).
If you are reading this file and it contradicts what the repo shows,
**the repo is right and this file is stale — fix it as your first act.**
