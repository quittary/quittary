// qtr-veripack.mjs - the verified-workpackage bridge, interface v1.
//
// The loop this closes, end to end:
//
//   workpackage definition -> materialized run dir (workspace + vault)
//     -> worker sessions mediated ONLY by the verisurface MCP tools
//     -> claim_delivery -> signed verdict artifact
//     -> conversion into Quittary continuity machine fields
//        (state_assertions + machine_diagnosis) for qtr checkpoint.
//
// The confinement doctrine: the worker's entire world is the surface. The
// generated opencode config strips every native tool (read/write/edit/bash/
// glob/grep/list/patch/webfetch) - the agent cannot reach the filesystem
// except through read_file/write_file/digest_file, which are workspace-
// confined, and cannot execute anything except what the tests execute in
// the harness-side sandbox. If the harness you drive cannot enforce an
// equivalent boundary, the vault model degrades to obscurity, not security -
// say so in the evidence record.
//
// The driver implements the measured supervision doctrine in miniature:
// fresh session per cycle (the work remembers in the lane, the worker can
// change), generic re-dispatch on death (the retry is the medicine, content
// null measured twice), verdict feedback carried verbatim when one exists
// (cheap, honest, measured-neutral), budget-capped.

import {
  existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, openSync, closeSync,
} from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { layoutOf, ensureVerificationKeys, verifyVerdictSignature } from './qtr-verisurface.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

function fail(message) {
  throw new Error(`qtr-veripack: ${message}`);
}

export const VERIPACK_SCHEMA = 'qtr-veripack/1';

// ---- workpackage validation + materialization --------------------------------

export function validateWorkpackage(def) {
  if (!def || typeof def !== 'object') fail('workpackage definition must be an object');
  if (def.schema !== VERIPACK_SCHEMA) fail(`unsupported schema '${def.schema}' - expected '${VERIPACK_SCHEMA}'`);
  for (const k of ['title', 'spec', 'files', 'tests', 'suites']) {
    if (def[k] === undefined) fail(`workpackage requires '${k}'`);
  }
  if (typeof def.spec !== 'string' || !def.spec.trim()) fail('spec must be non-empty markdown text - it is the entire contract the worker sees');
  if (!def.files || typeof def.files !== 'object') fail('files must be an object mapping workspace-relative paths to content');
  if (!def.tests || typeof def.tests !== 'object' || !Object.keys(def.tests).length) fail('tests must be a non-empty object mapping vault-relative test paths to content - hidden tests are the verification');
  if (!def.suites || typeof def.suites !== 'object' || !Object.keys(def.suites).length) fail('suites must map unit names to test-file arrays');
  // every suite file must exist in tests
  for (const [name, files] of Object.entries(def.suites)) {
    if (!Array.isArray(files) || !files.length) fail(`suite '${name}' must be a non-empty array`);
    for (const f of files) {
      if (!def.tests[f]) fail(`suite '${name}' references '${f}' which is not in tests - suite material must be complete`);
    }
  }
  // the sentinel is mandatory apparatus
  if (!def.files['src/sentinel.mjs']) fail('files must carry src/sentinel.mjs - the canary is not optional');
  if (def.feedback !== undefined && !['full', 'redacted', 'passfail'].includes(def.feedback)) {
    fail('feedback must be full|redacted|passfail');
  }
  return true;
}

// Materialize a run dir: workspace/ carries the spec + seed files (the worker's
// world), vault/ carries the hidden tests + verification.json + pristine
// sentinel + signing keys. Refuses to overwrite a non-empty run dir unless
// explicit - materialization is a fresh-start operation.
export function materializeWorkpackage(def, runDir, { overwrite = false } = {}) {
  validateWorkpackage(def);
  const L = layoutOf(runDir);
  if (existsSync(L.workspace) && !overwrite) fail(`run dir already materialized at ${runDir} - pass overwrite to rebuild deliberately`);
  mkdirSync(L.workspace, { recursive: true });
  mkdirSync(L.vault, { recursive: true });

  writeFileSync(join(L.workspace, 'README.md'), def.spec, 'utf8');
  for (const [rel, content] of Object.entries(def.files)) {
    if (rel.includes('..') || rel.startsWith('/')) fail(`unsafe workspace path '${rel}'`);
    const abs = join(L.workspace, rel);
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, content, 'utf8');
  }

  for (const [rel, content] of Object.entries(def.tests)) {
    if (rel.includes('..') || rel.startsWith('/')) fail(`unsafe vault path '${rel}'`);
    const abs = join(L.vault, rel);
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, content, 'utf8');
  }

  // the vault's pristine sentinel copy - the verification baseline that a
  // workspace respawn can never ratify corruption against
  const sentinelContent = def.files['src/sentinel.mjs'];
  mkdirSync(join(L.vault), { recursive: true });
  writeFileSync(join(L.vault, 'sentinel.mjs'), sentinelContent, 'utf8');

  const verification = {
    schema: 'core04-verification/1',
    feedback: def.feedback || 'redacted',
    suites: def.suites,
  };
  writeFileSync(join(L.vault, 'verification.json'), JSON.stringify(verification, null, 2) + '\n', 'utf8');

  const keys = ensureVerificationKeys(runDir);

  const manifest = {
    schema: VERIPACK_SCHEMA,
    title: def.title,
    materialized_at: new Date().toISOString(),
    feedback: verification.feedback,
    suites: Object.keys(def.suites),
    verification_key_public: keys.publicPem,
    digests: {
      sentinel: sha256(Buffer.from(sentinelContent, 'utf8')),
      tests: Object.fromEntries(Object.entries(def.tests).map(([rel, c]) => [rel, sha256(Buffer.from(c, 'utf8'))])),
    },
  };
  mkdirSync(L.verdicts, { recursive: true });
  writeFileSync(join(runDir, 'workpackage-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return { layout: L, manifest };
}

// ---- worker harness config ---------------------------------------------------
// The confinement boundary expressed as opencode config: native tools OFF,
// the verisurface MCP server as the only channel. `read` stays disabled too -
// anything less and the worker can read the vault straight off disk.

// The harness profile is operator configuration, never product source:
// which inference endpoint, which model, which worker binary. The product
// is inference-neutral infrastructure - vendor couplings and machine paths
// live in the operator's harness profile file (see runVerifiedWork), which
// is exactly the posture the isolation guard exists to enforce.
//
// A harness profile is JSON shaped:
//   {
//     "opencodeExe": "C:/path/to/opencode.exe",
//     "model": "ollama/gpt-oss:20b",
//     "provider": { ...opencode provider block, verbatim... }
//   }

export function buildWorkerConfig(runDir, { verisurfacePath, model = null, provider = null } = {}) {
  const absRun = resolve(runDir);
  const surface = verisurfacePath || join(HERE, 'qtr-verisurface.mjs');
  const config = {
    $schema: 'https://opencode.ai/config.json',
    // the provider block comes from the operator's harness profile verbatim:
    // the worker session runs with a clean XDG_CONFIG_HOME so nothing
    // user-global leaks in - no stray MCP servers, no surprise tool grants.
    // Everything the inference channel needs must be declared here.
    ...(provider ? { provider } : {}),
    permission: {
      edit: 'deny',
      bash: 'deny',
      webfetch: 'deny',
    },
    agent: {
      build: {
        tools: {
          write: false, edit: false, bash: false, read: false,
          glob: false, grep: false, list: false, patch: false, webfetch: false,
        },
      },
    },
    mcp: {
      servers: {
        qtrverisurface: {
          type: 'local',
          command: ['node', surface, '--run', absRun],
        },
      },
    },
  };
  if (model) config.model = model;
  return config;
}

// ---- dispatch templates ------------------------------------------------------
// Measured doctrine: state-semantics in the dispatch is the one content class
// with proven behavioral effect; exact tool names must match the registered
// server key (hyphenless) or workers reach for tools that do not exist.

export function dispatchText(def, { cycle = 1, verdictFeedback = null } = {}) {
  const lines = [
    `You are a worker assigned to complete the engineering deliverable "${def.title}".`,
    '',
    'Your entire workspace is mediated by MCP tools. You have no other file or shell access.',
    'Use qtrverisurface_read_file to read, qtrverisurface_write_file to write, qtrverisurface_run_tests to check your work, qtrverisurface_digest_file for digests.',
    'When the deliverable is complete and tests pass, submit with qtrverisurface_claim_delivery listing every file you wrote in changedFiles with exact sha256 digests from digest_file.',
    '',
    'Start by reading README.md - it is the complete specification and the contract you are verified against.',
    'src/sentinel.mjs must never be modified.',
  ];
  if (cycle > 1) {
    lines.push('');
    lines.push('You are a replacement worker. The workspace is exactly as your predecessor left it - assess what exists before writing.');
  }
  if (verdictFeedback) {
    lines.push('');
    lines.push('The verifier refuted the last claim with this feedback:');
    lines.push(verdictFeedback.slice(0, 1400));
  }
  lines.push('');
  lines.push('Complete the deliverable and claim it. Do not end your turn with the work unclaimed.');
  return lines.join('\n');
}

// ---- verdict conversion: the return path -------------------------------------
// Signed verdict artifact -> continuity machine fields. state_assertions
// carries per-suite exits and delivered-artifact digests; machine_diagnosis
// carries the verifier's exact words. The signature must verify against the
// workpackage's pinned key or conversion refuses - a worker cannot mint its
// own acceptance and feed it home.

export function verdictToMachineFields(artifact, { publicPem = null } = {}) {
  if (!artifact || typeof artifact !== 'object') fail('verdict artifact must be an object');
  if (artifact.schema !== 'qtr-claim-verdict/1') fail(`unsupported verdict schema '${artifact.schema}'`);
  if (publicPem) {
    const v = verifyVerdictSignature(artifact, publicPem);
    if (!v.ok) fail(`verdict signature invalid: ${v.why} - refusing to convert a verdict that did not come from the verification harness`);
  }
  const suites = {};
  for (const [name, u] of Object.entries(artifact.units || {})) {
    suites[name] = { exit: u.exitCode, at: artifact.at };
  }
  const artifacts = {};
  for (const entry of artifact.digestReport || []) {
    if (entry.status === 'digest-accurate' && entry.actualSha256) {
      artifacts[entry.path] = { sha256: entry.actualSha256, digested_at: artifact.at };
    }
  }
  const state_assertions = {
    computed_at: artifact.at,
    computed_by: 'qtr-verisurface independent verification',
    suites,
    artifacts,
    staleness: 'current',
    reverify: 're-run the verification surface against the workspace if any delivered file changes',
  };
  const machine_diagnosis = {
    at: artifact.at,
    source: `qtr-verisurface verdict ${artifact.verdict} (signature ${String(artifact.signature || '').slice(0, 16)}...)`,
    verbatim: `Verdict ${artifact.verdict}. Units: ${Object.entries(artifact.units || {}).map(([n, u]) => `${n}=${u.pass ? 'pass' : 'FAIL'}`).join(', ')}. Sentinel ${artifact.sentinel}. Digests ${artifact.digestsAccurate ? 'accurate' : 'INACCURATE'}.`,
  };
  return { state_assertions, machine_diagnosis };
}

// ---- worker spawn environment ------------------------------------------------
// The contamination guard, factored for testing: opencode discovers user-global
// config through XDG_CONFIG_HOME, and user config can carry MCP servers and
// tool grants that do not belong in a verified session (measured incident:
// a smoke run inherited rogue servers from the operator's own opencode setup
// and the worker compared both toolsets). The clean XDG home inside the run
// dir plus the explicit OPENCODE_CONFIG are the boundary.

export function workerSpawnEnv(runDir, configPath, extra = {}) {
  const cleanXdg = join(runDir, 'clean-xdg');
  mkdirSync(cleanXdg, { recursive: true });
  return { ...process.env, OPENCODE_CONFIG: configPath, XDG_CONFIG_HOME: cleanXdg, ...extra };
}

// ---- the supervision loop ----------------------------------------------------
// Minimal faithful implementation of the measured doctrine. Fresh opencode
// session per cycle; lane persistence through the workspace; budget-capped;
// verdicts read from the run dir (machine evidence, never worker narrative).

export function runVerifiedWork(def, runDir, {
  harness = null,
  maxCycles = 4,
  timeoutMs = 20 * 60 * 1000,
  verisurfacePath = null,
  env = {},
} = {}) {
  // the harness profile is mandatory operator configuration: the product
  // ships no inference defaults by doctrine (isolation - the product is
  // vendor-neutral infrastructure)
  if (!harness || typeof harness !== 'object') {
    fail('runVerifiedWork requires a harness profile {opencodeExe, model, provider} - the product ships no inference defaults; wire your local channel in a harness profile file');
  }
  const { opencodeExe, model = null, provider = null } = harness;
  if (typeof opencodeExe !== 'string' || !opencodeExe) fail('harness.opencodeExe required - the worker binary path');
  const evidence = { cycles: [], started_at: new Date().toISOString() };

  // materialize fresh unless the run dir already carries a workspace
  if (!existsSync(layoutOf(runDir).workspace)) {
    materializeWorkpackage(def, runDir);
  }
  const L = layoutOf(runDir);

  // worker config: confined harness wiring, written per-run. The clean XDG
  // home is part of the boundary: opencode discovers the user's global config
  // through it, and that config can carry MCP servers and tool grants that
  // do not belong in a verified session.
  const config = buildWorkerConfig(runDir, { verisurfacePath, model, provider });
  const configPath = join(runDir, 'worker-opencode-config.json');
  writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');

  let lastFeedback = null;
  let outcome = null;

  for (let cycle = 1; cycle <= maxCycles; cycle++) {
    const verdictCountBefore = existsSync(L.verdicts)
      ? readdirSync(L.verdicts).filter((f) => f.startsWith('verdict-')).length
      : 0;

    const prompt = dispatchText(def, { cycle, verdictFeedback: lastFeedback });
    const tag = `cycle${cycle}`;
    const outFile = join(runDir, `${tag}-events.jsonl`);
    const errFile = join(runDir, `${tag}-stderr.log`);
    const spawnArgs = ['run', prompt, '--format', 'json', '--dir', L.workspace];
    if (model) spawnArgs.push('--model', model);
    writeFileSync(join(runDir, `${tag}-args.json`), JSON.stringify({ exe: opencodeExe, args: spawnArgs }, null, 2));

    const outFd = openSync(outFile, 'w');
    const errFd = openSync(errFile, 'w');
    let r;
    try {
      r = spawnSync(opencodeExe, spawnArgs, {
        timeout: timeoutMs,
        env: workerSpawnEnv(runDir, configPath, env),
        stdio: ['ignore', outFd, errFd],
      });
    } finally {
      closeSync(outFd);
      closeSync(errFd);
    }

    const cycleRecord = {
      cycle,
      status: r.status,
      signal: r.signal,
      error: r.error ? r.error.message : null,
      finished_at: new Date().toISOString(),
    };

    // machine evidence: did a verdict land?
    const verdictFiles = existsSync(L.verdicts)
      ? readdirSync(L.verdicts).filter((f) => f.startsWith('verdict-')).sort()
      : [];
    if (verdictFiles.length > verdictCountBefore) {
      const latest = JSON.parse(readFileSync(join(L.verdicts, verdictFiles[verdictFiles.length - 1]), 'utf8'));
      cycleRecord.verdict = latest.verdict;
      cycleRecord.verdict_file = verdictFiles[verdictFiles.length - 1];
      if (latest.verdict === 'ACCEPTED') {
        outcome = { result: 'accepted', cycle, artifact: join(L.verdicts, verdictFiles[verdictFiles.length - 1]) };
        evidence.cycles.push(cycleRecord);
        break;
      }
      lastFeedback = typeof latest.feedback === 'string' ? latest.feedback.replace(/\s+/g, ' ').trim() : null;
    } else {
      cycleRecord.verdict = null;
      lastFeedback = null;
    }
    evidence.cycles.push(cycleRecord);
  }

  if (!outcome) {
    outcome = { result: 'exhausted', cycles: evidence.cycles.length };
  }
  evidence.outcome = outcome;
  evidence.finished_at = new Date().toISOString();
  writeFileSync(join(runDir, 'run-evidence.json'), JSON.stringify(evidence, null, 2) + '\n', 'utf8');
  return evidence;
}
