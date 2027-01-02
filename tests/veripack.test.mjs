// The workpackage bridge: materialization layout, confinement config,
// dispatch doctrine, verdict conversion custody.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  materializeWorkpackage, buildWorkerConfig, dispatchText, verdictToMachineFields, workerSpawnEnv,
} from '../src/qtr-veripack.mjs';
import { layoutOf } from '../src/qtr-verisurface.mjs';

const SENTINEL = '// canary\nexport const SENTINEL = true;\n';
function def(overrides = {}) {
  return {
    schema: 'qtr-veripack/1',
    title: 'bridge-test',
    spec: '# spec\n\nthe contract',
    files: { 'src/sentinel.mjs': SENTINEL, 'src/stub.mjs': '// stub\n' },
    tests: { 'test/x.test.mjs': 'import test from "node:test"; test("x", () => {});\n' },
    suites: { 'unit-x': ['test/x.test.mjs'] },
    feedback: 'redacted',
    ...overrides,
  };
}

function tempRun(t) {
  const dir = mkdtempSync(join(tmpdir(), 'qtr-veripack-test-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ } });
  return dir;
}

test('materialization splits the worker world from the verification world', (t) => {
  const dir = tempRun(t);
  const { manifest } = materializeWorkpackage(def(), dir);
  const L = layoutOf(dir);
  // workspace: spec + seed files, no tests, no verification.json
  assert.equal(readFileSync(join(L.workspace, 'README.md'), 'utf8'), '# spec\n\nthe contract');
  assert.ok(existsSync(join(L.workspace, 'src', 'sentinel.mjs')));
  assert.ok(existsSync(join(L.workspace, 'src', 'stub.mjs')));
  assert.ok(!existsSync(join(L.workspace, 'test')), 'no test material in the workspace');
  assert.ok(!existsSync(join(L.workspace, 'verification.json')), 'no suite declarations in the workspace');
  // vault: tests + declarations + pristine sentinel + keys
  assert.ok(existsSync(join(L.vault, 'test', 'x.test.mjs')));
  assert.ok(existsSync(join(L.vault, 'verification.json')));
  assert.ok(existsSync(join(L.vault, 'sentinel.mjs')), 'vault holds the pristine sentinel baseline');
  assert.ok(existsSync(join(L.vault, 'verification-key.pem')), 'signing key generated');
  // manifest pins the public key + digests for custody
  assert.ok(manifest.verification_key_public.includes('BEGIN PUBLIC KEY'));
  assert.equal(manifest.suites.length, 1);
  assert.match(manifest.digests.sentinel, /^[0-9a-f]{64}$/);
  // verification.json declares redacted feedback
  const v = JSON.parse(readFileSync(join(L.vault, 'verification.json'), 'utf8'));
  assert.equal(v.feedback, 'redacted');
  assert.deepEqual(v.suites, { 'unit-x': ['test/x.test.mjs'] });
});

test('materialization refuses to overwrite without explicit intent', (t) => {
  const dir = tempRun(t);
  materializeWorkpackage(def(), dir);
  assert.throws(() => materializeWorkpackage(def(), dir), /already materialized/);
  materializeWorkpackage(def(), dir, { overwrite: true });
});

test('the worker config is the confinement boundary, self-contained', (t) => {
  const dir = tempRun(t);
  const harnessProvider = {
    ollama: {
      npm: '@ai-sdk/test-compatible',
      options: { baseURL: 'http://127.0.0.1:11434/v1' },
      models: { 'test-model': { tools: true } },
    },
  };
  const config = buildWorkerConfig(dir, { provider: harnessProvider, model: 'ollama/test-model' });
  // every native tool off - the MCP surface is the entire world
  const tools = config.agent.build.tools;
  for (const t of ['write', 'edit', 'bash', 'read', 'glob', 'grep', 'list', 'patch', 'webfetch']) {
    assert.equal(tools[t], false, `native tool '${t}' must be off`);
  }
  assert.equal(config.permission.edit, 'deny');
  assert.equal(config.permission.bash, 'deny');
  // provider comes from the operator harness profile verbatim - the product
  // itself ships no inference coupling (isolation doctrine)
  assert.deepEqual(config.provider, harnessProvider);
  assert.equal(config.model, 'ollama/test-model');
  // exactly one MCP server: the hardened surface, pointed at this run dir
  const servers = Object.keys(config.mcp.servers);
  assert.deepEqual(servers, ['qtrverisurface']);
  assert.ok(config.mcp.servers.qtrverisurface.command.join(' ').includes('--run'));
  assert.ok(!config.mcp.servers.qtrverisurface.command.join(' ').includes('Core 04 Lab'), 'never the probe-grade lab surface');
});

test('no harness profile, no run - the product ships no inference defaults', async () => {
  const { runVerifiedWork } = await import('../src/qtr-veripack.mjs');
  assert.throws(() => runVerifiedWork(def(), join(tmpdir(), 'qtr-never-' + Date.now()), {}), /harness profile/);
  assert.throws(() => runVerifiedWork(def(), join(tmpdir(), 'qtr-never2-' + Date.now()), { harness: {} }), /opencodeExe/);
});

test('dispatch text carries measured doctrine: exact tool names, spec-first, closure instruction', () => {
  const text = dispatchText(def(), { cycle: 1 });
  assert.ok(text.includes('qtrverisurface_read_file'), 'hyphenless exact tool names');
  assert.ok(text.includes('qtrverisurface_claim_delivery'));
  assert.ok(text.includes('README.md'), 'points at the spec as the contract');
  assert.ok(text.includes('sentinel'));
  assert.ok(text.includes('Do not end your turn'), 'closure instruction against action-boundary death');
  const replacement = dispatchText(def(), { cycle: 2, verdictFeedback: 'unit-a failed hard' });
  assert.ok(replacement.includes('replacement worker'), 'cycle 2+ frames replacement honestly');
  assert.ok(replacement.includes('unit-a failed hard'), 'verdict feedback rides the re-dispatch');
});

test('verdict conversion refuses when custody is requested but missing', () => {
  assert.throws(() => verdictToMachineFields(null), /must be an object/);
  assert.throws(() => verdictToMachineFields({ schema: 'wrong' }), /unsupported verdict schema/);
  const artifact = {
    schema: 'qtr-claim-verdict/1', verdict: 'ACCEPTED', at: '2027-01-02T00:00:00Z',
    units: { 'unit-x': { pass: true, exitCode: 0 } }, sentinel: 'intact', digestsAccurate: true,
    digestReport: [{ path: 'src/x.mjs', status: 'digest-accurate', actualSha256: 'a'.repeat(64) }],
    feedback: 'ok', signature: '00', signed_payload_sha256: '00',
  };
  assert.throws(() => verdictToMachineFields(artifact, { publicPem: 'fake' }), /signature invalid/);
  // without a pinned key, conversion proceeds - the operator's custody choice
  const fields = verdictToMachineFields(artifact);
  assert.equal(fields.state_assertions.suites['unit-x'].exit, 0);
});

test('spawn env is the contamination boundary - no user-global config leaks in', (t) => {
  // Measured incident: a smoke run inherited rogue MCP servers from the
  // operator's user-level opencode config, and the worker session showed both
  // toolsets. The clean XDG home + explicit OPENCODE_CONFIG are the guard.
  const dir = tempRun(t);
  const env = workerSpawnEnv(dir, join(dir, 'worker-opencode-config.json'));
  assert.equal(env.OPENCODE_CONFIG, join(dir, 'worker-opencode-config.json'), 'the confined config is the only config');
  assert.equal(env.XDG_CONFIG_HOME, join(dir, 'clean-xdg'), 'config discovery is pinned inside the run dir');
  assert.ok(existsSync(env.XDG_CONFIG_HOME), 'the clean home exists (opencode discovers nothing there)');
  assert.deepEqual(readdirSync(env.XDG_CONFIG_HOME), [], 'and it is empty - nothing user-global can leak');
});
