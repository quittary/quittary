# Quittary — full context in one file

**Read this first. This is the canonical briefing for any agent or session
starting work on this project. It consolidates what the other docs carry in
scatter; they remain as deep-dives, this file is the scope. It is a living
document — updating it is part of shipping any milestone (see the duty at
the end).** Last updated: 2027-01-02, after the verified-work merge.

---

## 1. What this is

**Quittary is a local-first, agent-independent engineering continuity
control plane.** The thesis: *the work remembers, the worker can change.*
Projects own their context; agents are replaceable workers. A checkpoint
records the decision, what failed, and the exact next action — not a chat
transcript. A **Traveler** is the signed, portable bundle that carries a
project across machines, IDEs, and AI providers. Primary success criterion:
*new machine, new IDE, no chat history — continue.*

Owner: **Nate** (machine SUPERCOMPUETOR, Windows). Built with Devin as the
primary engineering agent. The name comes from *quittance* — the legal
receipt-of-discharge: the product is the receipt your deliverable carries.

Current published state: **v0.6.2 on npm**, site at quittary.com (landing
`/travelers`, API/checkout on quittary.dev), repo `github.com/quittary/quittary`.
Commercial model is settled law (DECISIONS.md): local use free, Pro $12/mo
for licensed client deliveries, contractual not metered.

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
- **Decisions are recorded once and not re-litigated.** DECISIONS.md is
  settled law; re-opening requires explicit reason.
- **Isolation is lexical.** `tests/isolation.test.mjs` scans src/ for
  vendor couplings and sibling-project references. The product is
  vendor-neutral infrastructure — no inference provider names, no machine
  paths, no references to the sibling experiments in product source.

## 3. Architecture map (src/, ~65 modules — the load-bearing ones)

| Subsystem | Modules | What it does |
|---|---|---|
| Continuity core | `qtr-continuity`, `qtr-dash-continuity` | checkpoints, machine fields, the brief ("do not redo what this proves") |
| Travelers | `qtr-bundle`, `qtr-travel-lock`, `qtr-seal` | signed portable bundles; export/import; secret-scanning with schema-aware digest exemptions; signer pinning |
| **Verified work** | `qtr-verisurface`, `qtr-veripack` | the newest subsystem: hidden-test verification surface + worker harness bridge. Workers implement deliverables in a confined workspace; verification lives in a vault they cannot reach; verdicts are ed25519-signed and return into continuity. **This is the magic sauce** — see docs/verified-work.md |
| Dashboard | `qtr-serve`, `qtr-dash-*` | zero-dependency local web UI on 127.0.0.1:4173; inception wizard, intake, project panes, workspace management |
| MCP | `qtr-mcp`, `qtr-mcp-broker`, `qtr-mcp-client`, `qtr-mcp-pair` | read-only project access for agents; tool catalog; hyphenless tool names (harmony-format transport) |
| Orchestration | `qtr-orchestrate`, `qtr-coordinator`, `qtr-supervise-demo` | multi-agent supervision, model-aptitude census |
| Commerce/identity | `qtr-license`, `qtr-identity`, `qtr-keys`, `qtr-anchor`, `qtr-scope*` | licensing chain, ed25519 signing throughout, scoped perimeters with signed manifests |
| CLI spine | `qtr.mjs` (repo root) | every command in AGENTS.md's table |

## 4. Verification — how to prove anything

```
node --test tests/*.test.mjs     # the full suite, ~373 tests, seconds on a healthy machine
node --test tests/<one>.test.mjs # isolation while iterating
```

Suite green is table stakes. For UX work, **browser-verify before merge** —
the wizard batch caught a real bug (checkpoint next-action requirement)
only because browser testing exercised the true flow. CI runs test +
semgrep + gitleaks + a Cloudflare Workers build; all four must pass.
Known nuisance: 1-2 tests flake under heavy parallel load on the owner PC
(not in CI); re-run before believing a failure.

## 5. Hard landmines — learn from our scars

- **The worktree trap**: this repo is checked out as linked worktrees
  (Quittary-033/034/035...). `main` is checked out in another worktree —
  `git checkout main` here fails. Branch off `origin/main` directly.
- **PowerShell is not bash**: no heredocs in shell commands; `npx` breaks in
  PowerShell for npm-global execution — use `npx.cmd` in user-facing copy.
- **UTF-8 BOMs brick JSON state files.** Windows editors/redirects write
  them. The continuity loader is now BOM-tolerant; don't regress it, and
  strip BOMs when you find them.
- **Cross-language escaping**: generating JS test content through PowerShell
  or JS templates corrupts `$`/`${}` sequences. Verify generated content
  byte-level before trusting it (measured species in the Core-04 lab).
- **opencode user-config contamination**: worker sessions must run with a
  scrubbed `XDG_CONFIG_HOME` + explicit `OPENCODE_CONFIG`, or the operator's
  global MCP servers leak into the confined session. Measured incident;
  regression-tested in veripack tests.
- **Platform-dependent path validation is no validation**: backslash and
  drive-letter traversal semantics differ across OSes; the verification
  surface treats both as hostile on every platform.
- **`state/registry.json` does not exist in this repo checkout** — the
  repo's own tree is vestigial (continuity.json + CONTINUE.md only, stale
  since 2026-12-30). This file you are reading is the canonical continuity
  surface for the product itself. Don't run `qtr init` here.

## 6. Where the bodies are buried — project geography

- **This repo** (`C:\Projects\Quittary-035`): the product. Work happens on
  feature branches, squash-merged PRs.
- **The lab** (`C:\Projects\AI-Team-Lab`): the measurement infrastructure —
  Core-04 verified-worker lab, print-queue exercises. This is where the
  doctrine was *measured* before it was productized. Treat as read-carefully
  evidence archive, not a place to freelancingly edit.
- **vodka-run / accessibility-suite** (`C:\Games\...`): the owner's gaming
  and accessibility tooling — separate project, shared machine.
- **MACHINE.md** (`C:\ProgramData\DevinFix\MACHINE.md`): machine-level facts
  — hardware, agents roster, memory quirks, the projects-and-how-we-work
  narrative. Windows-1252 encoded — read/write with `-Encoding Default`.

## 7. What shipped recently (the proof this file is current)

| When | What |
|---|---|
| 2027-01-02 | **PR #23 merged — verified work**: Travelers carry verification workpackages; confined workers execute them; signed verdicts return into continuity. Live proof: gpt-oss:20b implemented both proof units through the hardened surface, ACCEPTED first cycle, general-purpose implementations (bytes inspected). Two latent bugs surfaced and fixed: scanner-vs-digest collision, BOM bricking. |
| 2027-01-02 | **PR #22 merged — inception wizard batch**: seed copy, approval-pane folder Browse, perimeter prefill trap fixed, structure questions render inline with answer recording, decision checkpoints write to project memory. Browser-verified end to end. |
| 2026-12-30 | Core-04 pilot P01 ruled Branch A-capable: first controlled interruption pilot, byte-faithful freeze, evidence discipline perfect — the measurement that justified productizing verified work. |
| (earlier) | v0.6.2 published: one-click self-updating dashboard, port handover, permissions editing. |

## 8. Active backlog — the honest queue

In priority order as last set with the owner:

1. **Update-flow stranding** — the probe-reuse trap: update detection reuses
   a probe in a way that can strand users on the old version. Needs the deep
   fix, not copy tweaks. (Diagnosed but unfixed — start here.)
2. **Seed-evidence → structure pane prominence** — evidence gathered at
   inception should surface prominently in the project structure pane.
3. **Dashboard branding match** — dashboard visual identity should match
   the quittary.com site.
4. **P4c–P8 program items** — MCP proposals surface, accessibility ladder,
   **Traveler encryption posture for verification sections** (the known
   residual exposure: raw bundles carry tests as plaintext; the delivery-key
   machinery exists and the integration is deliberately deferred),
   distribution writeup, machine inventory.
5. **Test-harness parallelism flakes** — intermittent under load on the
   owner machine; not CI. Worth hardening when touched next.

## 9. How the owner works — read before your first action

- **Nate's UX reports are the roadmap.** When he hits a friction in real
  use, that's the next batch — treat his lived experience as the spec.
- **Evidence over speculation, always.** Measure before answering; say
  "I don't know, checking" rather than guessing. He will test your claims.
- **Directness is respect.** No validation-seeking, no hedging filler.
  If his instinct is right, say so and prove it; if wrong, say so and show why.
- **He runs multiple agent systems** (Devin, opencode+gpt-oss locally,
  Gemini tooling, ChatGPT/Codex) and compares them deliberately — that's
  research, not clutter. Don't "clean up" his agent processes unasked.
- **Destructive operations need explicit confirmation** — always.
- He often works deep into the night; sessions are long and context is
  precious — which is, of course, the entire point of this product.

## 10. The maintenance duty

**This file is part of the definition of done.** When a milestone ships —
PR merged, release cut, doctrine changed, backlog re-ordered, landmine
discovered — the same commit or its immediate follow-up updates CONTEXT.md.
Sections most likely to move: §7 (recent ships — keep to ~4 rows, roll older
into one line), §8 (backlog order is the owner's call), §5 (new scars).
If you are reading this file and it contradicts what the repo shows,
**the repo is right and this file is stale — fix it as your first act.**
