import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { Script } from 'node:vm';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const __dirname = fileURLToPath(new URL('.', import.meta.url));
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRegistry, saveRegistry, addTask } from '../src/qtr-identity.mjs';
import { emitEvent } from '../src/qtr-events.mjs';
import { startServer, buildStatus } from '../src/qtr-serve.mjs';
import { createTree, saveTree, loadTree, addUser, registerTreeProject, assignProject, unassignProject, authenticate } from '../src/qtr-tree.mjs';
import { setBudget, recordSpend } from '../src/qtr-spend.mjs';

function project() {
  const dir = mkdtempSync(join(tmpdir(), 'qtr-serve-'));
  mkdirSync(join(dir, 'state'), { recursive: true });
  const reg = createRegistry({ projectId: 'quittary', name: 'qtr', root: dir });
  addTask(reg, { taskId: 'task-one', name: 'Task one' });
  saveRegistry(reg, join(dir, 'state', 'registry.json'));
  emitEvent(join(dir, 'state', 'events.jsonl'),
    { source: 'devin', kind: 'completed', task_id: 'task-one' });
  return dir;
}

// A recorded legacy Solo activation, for the plan view.
function subscribe(dir) {
  writeFileSync(join(dir, 'state', 'purchases.json'), JSON.stringify({
    schema: 'qtr-purchases/1.0',
    activations: [{
      serial: 'qtl_0000aaaa-1111bbbb-2222cccc', txn_id: 'txn_test',
      entitlements: { solo: true, seats: 1, projects: 3, subscription_status: 'active' },
      activated_at: new Date().toISOString(),
    }],
  }, null, 2));
}

test('buildStatus aggregates registry, events, threads, audit', () => {
  const dir = project();
  try {
    const s = buildStatus(dir);
    assert.equal(s.tasks.length, 1);
    assert.equal(s.tasks[0].status, 'pending');
    assert.ok(s.lines.length >= 1);
    assert.equal(s.audit_ok, true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('server serves dashboard + api on localhost only', async () => {
  const dir = project();
  let server;
  try {
    server = await startServer(dir, { port: 0 });
    const port = server.address().port;
    const html = await (await fetch(`http://127.0.0.1:${port}/`)).text();
    assert.match(html, /quittary/);
    // no tree -> setup mode, not a crash and not data
    const s = await (await fetch(`http://127.0.0.1:${port}/api/status`)).json();
    assert.equal(s.needs_setup, true);
    const nf = await fetch(`http://127.0.0.1:${port}/nope`);
    assert.equal(nf.status, 404);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('admin endpoints: auth, add-user, assign, checkout round trip', async () => {
  const dir = project();
  let server;
  try {
    const { createTree, saveTree, registerTreeProject } = await import('../src/qtr-tree.mjs');
    const t = createTree({ adminId: 'nate', adminPassword: 'pw-1' });
    saveTree(t, dir);
    registerTreeProject(t, dir, {
      project_id: 'quittary', canonical_root: dir,
      required_clearance: 'viewer', locker_tools: [],
    });
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok) => fetch(`${base}${p}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '' },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const bad = await post('/api/auth', { user_id: 'nate', password: 'nope' });
    assert.ok(bad.error);
    const { token } = await post('/api/auth', { user_id: 'nate', password: 'pw-1' });
    assert.ok(token);
    const added = await post('/api/admin/add-user',
      { user_id: 'w1', kind: 'model', password: 'wpw', clearance: 'operator' }, token);
    assert.equal(added.added, 'w1');
    const co = await post('/api/checkout', { project_id: 'quittary' }, token);
    assert.ok(co.checkout_token);
    const noTok = await post('/api/checkout', { project_id: 'quittary' });
    assert.ok(noTok.error);
    // read surface is session-gated: no token -> 401
    const unauth = await fetch(`${base}/api/status`);
    assert.equal(unauth.status, 401);
    const s = await (await fetch(`${base}/api/status`,
      { headers: { 'x-qtr-session': token } })).json();
    assert.equal(s.tree.projects[0].state, 'checked-out');
    assert.equal(s.tree.users.length, 2);
    assert.equal(s.viewer_clearance, 'owner');
    // queues surface: owner sees roster + the (empty) governed queues
    assert.ok(s.queues);
    assert.equal(s.queues.roster.users_active, 1);
    assert.equal(s.queues.roster.by_kind.model, 1);
    assert.ok(Array.isArray(s.queues.moderation_pending));
    assert.ok(Array.isArray(s.queues.tool_requests));
    assert.ok(Array.isArray(s.queues.scope_pending));
    assert.ok(Array.isArray(s.queues.material_grants));
    // roster is admin information: a plain operator's queues hide it
    const { token: wtok } = await post('/api/auth', { user_id: 'w1', password: 'wpw' });
    const sv = await (await fetch(`${base}/api/status`,
      { headers: { 'x-qtr-session': wtok } })).json();
    assert.equal(sv.viewer_clearance, 'operator');
    assert.equal(sv.queues.roster, null);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

// Asset references make network requests without the user choosing anything:
// external src, stylesheet/preload links, css url() and @import. Navigation
// anchors (<a href>) are NOT asset references - they fetch nothing until
// clicked - so they are deliberately absent from this pattern.
const EXTERNAL_ASSET = /src\s*=\s*"https?:|<link[^>]*href\s*=\s*"https?:|url\(["']?https?:|@import|cdn\.|googleapis|unpkg|jsdelivr/;

test('dashboard html contains no external asset references', () => {
  const dir = project();
  let server;
  return startServer(dir, { port: 0 }).then(async (s) => {
    server = s;
    const html = await (await fetch(`http://127.0.0.1:${s.address().port}/`)).text();
    assert.ok(!EXTERNAL_ASSET.test(html), 'external asset reference in shell html');
  }).finally(async () => {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  });
});

test('remove-user endpoint: confirm required, owner protected, record stays', async () => {
  const dir = project();
  let server;
  try {
    const { createTree, saveTree, addUser } = await import('../src/qtr-tree.mjs');
    const tree = createTree({ adminId: 'nate', adminPassword: 'pw-1' });
    addUser(tree, { user_id: 'w1', password: 'wpw', clearance: 'operator' });
    saveTree(tree, dir);
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok) => fetch(`${base}${p}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '' },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const { token } = await post('/api/auth', { user_id: 'nate', password: 'pw-1' });
    // no confirm -> refused
    const noConfirm = await post('/api/admin/remove-user', { user_id: 'w1' }, token);
    assert.ok(noConfirm.error, 'removal without confirm refused');
    // the owner can never be removed
    const ownerTry = await post('/api/admin/remove-user', { user_id: 'nate', confirm: true }, token);
    assert.ok(ownerTry.error, 'owner removal refused');
    // unknown user -> refused
    const ghost = await post('/api/admin/remove-user', { user_id: 'ghost', confirm: true }, token);
    assert.ok(ghost.error, 'unknown user refused');
    // unexpected fields -> refused
    const sloppy = await post('/api/admin/remove-user', { user_id: 'w1', confirm: true, extra: 1 }, token);
    assert.ok(sloppy.error, 'unexpected fields refused');
    // a real removal succeeds and the record stays, marked removed
    const gone = await post('/api/admin/remove-user', { user_id: 'w1', confirm: true }, token);
    assert.ok(!gone.error, 'proper removal accepted: ' + (gone.error || ''));
    assert.equal(gone.status, 'removed');
    assert.ok(gone.removed_at, 'removal timestamped');
    assert.equal(gone.removed_by, 'nate', 'removal attributed');
    // their session dies immediately
    const { token: wtok } = await post('/api/auth', { user_id: 'w1', password: 'wpw' }).catch(() => ({}));
    const s = await (await fetch(`${base}/api/status`, { headers: { 'x-qtr-session': token } })).json();
    const rec = s.tree.users.find((u) => u.user_id === 'w1');
    assert.equal(rec.status, 'removed', 'the record stays visible, marked removed');
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('display preferences render from cookies into the first paint, safely', async () => {
  const dir = project();
  const server = await startServer(dir, { port: 0 });
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const plain = await (await fetch(base + '/')).text();
    assert.ok(plain.includes('<html lang="en">'), 'no cookie, the html tag carries no theme attributes');
    const dark = await (await fetch(base + '/', { headers: { cookie: 'qtr-theme=dark; qtr-cb=1' } })).text();
    assert.ok(dark.includes('<html lang="en" data-theme="dark"'), 'dark theme rendered server-side on the html tag');
    assert.ok(dark.includes('data-cb>'), 'colorblind flag rendered server-side on the html tag');
    // anything outside the exact accepted shapes must be dropped, not echoed
    const evil = await (await fetch(base + '/', { headers: { cookie: 'qtr-theme=dark"><script>alert(1)</script>' } })).text();
    assert.ok(evil.includes('<html lang="en">'), 'malformed theme value rejected - tag unchanged');
    assert.ok(!evil.includes('alert(1)'), 'no cookie content reflected into html');
    const light = await (await fetch(base + '/', { headers: { cookie: 'qtr-theme=light' } })).text();
    assert.ok(light.includes('<html lang="en" data-theme="light">'), 'explicit light renders too');
  } finally {
    await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('dashboard inline scripts are valid JavaScript', async () => {
  const dir = project();
  const server = await startServer(dir, { port: 0 });
  try {
    const html = await (await fetch(`http://127.0.0.1:${server.address().port}/`)).text();
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 1);
    new Script(scripts[0][1]);
    assert.ok(!EXTERNAL_ASSET.test(html), 'external asset reference in shell html');
  } finally {
    await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('dashboard continue flow for a second project: memory, traveler, import, delivery', async () => {
  const dir = project();
  const other = mkdtempSync(join(tmpdir(), 'qtr-serve-b-'));
  const restored = mkdtempSync(join(tmpdir(), 'qtr-serve-dst-'));
  const source = 'export const b = 2;\r\n';
  writeFileSync(join(dir, 'org-only.txt'), 'ORG-FILE\n');
  writeFileSync(join(other, 'main.mjs'), source);
  writeFileSync(join(other, 'notes.txt'), Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n'));
  let server;
  try {
    const { createTree, saveTree, loadTree, addUser, registerTreeProject, authenticate, assignProject, setProjectBrief } =
      await import('../src/qtr-tree.mjs');
    const tree = createTree({ adminId: 'owner-fake', adminPassword: 'pw-owner' });
    addUser(tree, { user_id: 'viewer-fake', password: 'pw-view', clearance: 'viewer' });
    registerTreeProject(tree, dir, { project_id: 'quittary', canonical_root: dir });
    registerTreeProject(tree, dir, { project_id: 'client-b', canonical_root: other });
    registerTreeProject(tree, dir, { project_id: 'secret-atlas', canonical_root: restored });
    saveTree(tree, dir);
    const admin = authenticate(loadTree(dir), dir, { user_id: 'owner-fake', password: 'pw-owner' });
    assignProject(loadTree(dir), dir, admin, { user_id: 'viewer-fake', project_id: 'client-b' });
    setProjectBrief(loadTree(dir), dir, admin, { project_id: 'client-b', deliverables: [{ id: 'ship-it', name: 'Ship it' }] });

    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok) => fetch(`${base}${p}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '' },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const get = (p, tok) => fetch(`${base}${p}`, { headers: { 'x-qtr-session': tok || '' } });
    const { token } = await post('/api/auth', { user_id: 'owner-fake', password: 'pw-owner' });
    const { token: viewer } = await post('/api/auth', { user_id: 'viewer-fake', password: 'pw-view' });

    const save = (kind, fields, tok = token) => post('/api/admin/continuity', { project_id: 'client-b', kind, fields }, tok);
    assert.equal((await save('intent', { objective: 'MEMO-OBJECTIVE', constraints: 'MEMO-RULE' })).ok, true);
    assert.equal((await save('checkpoint', { summary: 'MEMO-PROGRESS', next: 'MEMO-NEXT' })).ok, true);
    assert.ok((await save('checkpoint', { summary: 'x', next: 'y' }, viewer)).error);
    assert.ok((await save('checkpoint', { summary: 'x', next: 'y' }, '')).error);
    assert.ok((await post('/api/admin/travel', { project_id: 'client-b' }, viewer)).error);
    assert.ok((await post('/api/admin/travel', { project_id: 'client-b' })).error);
    assert.equal((await get('/api/project?id=client-b')).status, 401);
    const seen = await (await get('/api/project?id=client-b', token)).json();
    assert.equal(seen.continuation.next, 'MEMO-NEXT');
    assert.match(seen.continuation.brief, /MEMO-RULE[^]*ship-it/);
    const limited = await (await get('/api/project?id=client-b', viewer)).text();
    assert.doesNotMatch(limited, /MEMO-|continuation/);

    const status = async (tok) => (await get('/api/status', tok)).text();
    const mine = JSON.parse(await status(token));
    const resume = mine.tree.projects.find((p) => p.project_id === 'client-b').resume;
    assert.equal(resume.next, 'MEMO-NEXT');
    assert.ok(Date.parse(resume.at));
    assert.equal(mine.viewer_id, 'owner-fake');
    assert.equal(mine.can_enroll, true);
    assert.deepEqual(mine.operator.alerts.filter((a) => a.text.includes('over deliverable cap')), []);
    assert.doesNotMatch(JSON.stringify(mine), /MEMO-OBJECTIVE|MEMO-RULE/);
    const theirs = await status(viewer);
    assert.doesNotMatch(theirs, /MEMO-|secret-atlas|"resume"/);
    assert.equal(JSON.parse(theirs).can_enroll, false);

    const again = await post('/api/admin/enroll', { project_id: 'client-b', canonical_root: dir }, token);
    assert.match(again.error, /already enrolled/);
    assert.equal(loadTree(dir).projects['client-b'].canonical_root, other);
    assert.ok(loadTree(dir).projects['client-b'].assigned_users.includes('viewer-fake'));
    assert.match((await post('/api/admin/enroll', { project_id: 'ghost', canonical_root: join(dir, 'nope') }, token)).error, /does not exist/);
    assert.ok(!loadTree(dir).projects.ghost);
    assert.ok((await post('/api/auth', { user_id: 'owner-fake', password: 'wrong' })).error);
    const enroll = (project_id, canonical_root) => post('/api/admin/enroll', { project_id, canonical_root }, token);
    const spelled = process.platform === 'win32' ? dir.toUpperCase() : dir;
    assert.match((await enroll('second-name', spelled)).error, /already enrolled as 'quittary'/);
    const registered = mkdtempSync(join(tmpdir(), 'qtr-serve-reg-'));
    try {
      mkdirSync(join(registered, 'state'));
      saveRegistry(createRegistry({ projectId: 'real-id', name: 'r', root: registered }), join(registered, 'state', 'registry.json'));
      assert.match((await enroll('wrong-id', registered)).error, /registered as 'real-id'/);
      assert.ok(!loadTree(dir).projects['wrong-id'] && !loadTree(dir).projects['second-name']);
    } finally { rmSync(registered, { recursive: true, force: true }); }
    assert.equal(JSON.parse(theirs).queues.subscription, null);
    assert.equal(mine.queues.subscription.plan, 'local');

    assert.ok((await post('/api/deliverable', { project_id: 'client-b', deliverable_id: 'ship-it', done: true }, token)).done);
    assert.match(readFileSync(join(other, 'state', 'CONTINUE.md'), 'utf8'), /\[x\] ship-it/);

    const trip = await post('/api/admin/travel', { project_id: 'client-b' }, token);
    assert.ok(trip.bundle_text, trip.error);
    const bundle = JSON.parse(trip.bundle_text);
    assert.equal(bundle.project_id, 'client-b');
    assert.deepEqual(Object.keys(bundle.sections.contents).sort(), ['AGENTS.md', 'main.mjs', 'notes.txt']);
    assert.ok(!existsSync(join(dir, 'state', 'exports')));

    const target = join(restored, 'fresh');
    const staged = await post('/api/admin/import', { bundle_text: trip.bundle_text, confirmed: false, target_dir: target }, token);
    assert.equal(staged.requires_pinning, true);
    assert.equal(staged.signer_key_id, trip.key_id);
    const done = await post('/api/admin/import', {
      bundle_text: trip.bundle_text, confirmed: true, target_dir: target,
      pin_key_id: trip.key_id, pin_pubkey: trip.signer_pub, project_id: 'client-b',
    }, token);
    assert.equal(done.staged, true, done.error);
    assert.equal(done.recovery.next_action, 'MEMO-NEXT');
    assert.match(done.brief, /MEMO-OBJECTIVE/);
    assert.equal(readFileSync(join(target, 'main.mjs'), 'utf8'), source);

    assert.match((await post('/api/admin/ship', { licensee: 'acme', include_content: true }, token)).error, /project_id/);
    assert.ok((await post('/api/admin/ship', { project_id: 'nope', licensee: 'acme' }, token)).error);
    const ship = await post('/api/admin/ship', { project_id: 'client-b', licensee: 'acme', include_content: true }, token);
    assert.ok(ship.files, ship.error);
    assert.deepEqual([ship.marked, ship.marked_files, ship.unmarked_files], [true, 1, 1]);
    const delivered = readFileSync(join(dir, 'state', 'exports', ship.files[0]), 'utf8');
    const shipment = JSON.parse(delivered);
    assert.equal(shipment.project_id, 'client-b');
    assert.equal(shipment.sections.continuity, undefined);
    assert.deepEqual(Object.keys(shipment.sections.contents).sort(), ['main.mjs', 'notes.txt']);
    for (const entry of Object.values(shipment.sections.contents)) {
      assert.doesNotMatch(Buffer.from(entry.b64, 'base64').toString(), /MEMO-|ORG-FILE/);
    }
    assert.doesNotMatch(delivered, /MEMO-/);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    for (const d of [dir, other, restored]) rmSync(d, { recursive: true, force: true });
  }
});

test('local checkout needs no purchase; protected projects want a fresh code; plan actions are owner-only', async () => {
  const dir = project();
  let server;
  try {
    const { createTree, saveTree, loadTree, addUser, registerTreeProject, enroll2fa, authenticate, assignProject } = await import('../src/qtr-tree.mjs');
    const tree = createTree({ adminId: 'owner-fake', adminPassword: 'pw-owner' });
    addUser(tree, { user_id: 'guard-fake', password: 'pw-guard', clearance: 'operator' });
    addUser(tree, { user_id: 'viewer-fake', password: 'pw-view', clearance: 'viewer' });
    saveTree(tree, dir);
    registerTreeProject(loadTree(dir), dir, { project_id: 'quittary', canonical_root: dir, require_2fa: true });
    const admin = authenticate(loadTree(dir), dir, { user_id: 'owner-fake', password: 'pw-owner' });
    assignProject(loadTree(dir), dir, admin, { user_id: 'guard-fake', project_id: 'quittary' });
    const enrolled = loadTree(dir);
    const { recovery } = enroll2fa(enrolled, 'guard-fake');
    saveTree(enrolled, dir);

    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok) => fetch(`${base}${p}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '' },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const get = async (p, tok) => (await fetch(`${base}${p}`, { headers: { 'x-qtr-session': tok } })).json();
    const { token } = await post('/api/auth', { user_id: 'guard-fake', password: 'pw-guard', second_factor: recovery[0] });
    assert.ok(token);
    assert.equal((await get('/api/project?id=quittary', token)).project.require_2fa, true);
    assert.match((await post('/api/checkout', { project_id: 'quittary' }, token)).error, /second factor/);
    assert.match((await post('/api/checkout', { project_id: 'quittary', second_factor: recovery[0] }, token)).error, /second factor/);
    assert.ok((await post('/api/checkout', { project_id: 'quittary', second_factor: recovery[1] }, token)).checkout_token);

    const { token: viewer } = await post('/api/auth', { user_id: 'viewer-fake', password: 'pw-view' });
    const { token: owner } = await post('/api/auth', { user_id: 'owner-fake', password: 'pw-owner' });
    for (const tok of [viewer, token, '']) {
      assert.ok((await post('/api/admin/reverify', {}, tok)).error);
      assert.ok((await post('/api/admin/activate', { serial: 'qtl_0000aaaa-1111bbbb-2222cccc' }, tok)).error);
    }
    assert.match((await post('/api/admin/activate', { serial: 'nope', registry: 'http://127.0.0.1:1' }, owner)).error, /serial must look like/);

    subscribe(dir);
    const mine = await get('/api/status', owner);
    assert.equal(mine.queues.subscription.serial, 'qtl_…cccc');
    assert.equal(mine.queues.subscription.plan, 'local');
    assert.equal(mine.queues.subscription.active, false);
    assert.equal(mine.queues.roster.users_cap, null);
    assert.equal(mine.queues.roster.projects_cap, null);
    writeFileSync(join(dir, 'state', 'org-grant.json'), JSON.stringify({ max_users: 1, max_projects: 0 }));
    const limited = await get('/api/status', owner);
    assert.equal(limited.queues.roster.over_cap, true);
    assert.equal(limited.queues.roster.over_project_cap, true);
    assert.doesNotMatch(JSON.stringify(limited.operator.alerts), /seat cap|project limit/i);
    assert.equal(mine.tree.projects[0].require_2fa, true);
    assert.doesNotMatch(JSON.stringify(mine), /0000aaaa/);
    assert.equal((await get('/api/status', viewer)).queues.subscription, null);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('example, names, enrollment objective and the operator instruction', async () => {
  const dir = project();
  const extra = mkdtempSync(join(tmpdir(), 'qtr-serve-new-'));
  const restored = mkdtempSync(join(tmpdir(), 'qtr-serve-ex-'));
  let server;
  try {
    const { createTree, saveTree, loadTree, addUser, registerTreeProject, authenticate, assignProject, roster } =
      await import('../src/qtr-tree.mjs');
    const tree = createTree({ adminId: 'owner-fake', adminPassword: 'pw-owner' });
    addUser(tree, { user_id: 'op-on', password: 'pw-on', clearance: 'operator' });
    addUser(tree, { user_id: 'op-off', password: 'pw-off', clearance: 'operator' });
    addUser(tree, { user_id: 'view-on', password: 'pw-view', clearance: 'viewer' });
    saveTree(tree, dir);
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok) => fetch(`${base}${p}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '' },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const get = async (p, tok) => (await fetch(`${base}${p}`, { headers: { 'x-qtr-session': tok } })).json();
    const login = async (user_id, password) => (await post('/api/auth', { user_id, password })).token;
    const owner = await login('owner-fake', 'pw-owner');
    const operator = await login('op-on', 'pw-on');
    const outsider = await login('op-off', 'pw-off');
    const viewer = await login('view-on', 'pw-view');

    for (const tok of [operator, viewer, '']) assert.ok((await post('/api/admin/example', {}, tok)).error);
    assert.ok(!existsSync(join(dir, 'state', 'examples')));
    const { project_id } = await post('/api/admin/example', {}, owner);
    assert.match(project_id, /^print-queue-/);
    assert.equal((await post('/api/admin/example', {}, owner)).project_id, project_id);
    assert.equal(Object.keys(loadTree(dir).projects).length, 1);
    assert.equal(roster(loadTree(dir), dir).projects_active, 0);
    const root = loadTree(dir).projects[project_id].canonical_root;
    assert.ok(root.startsWith(join(dir, 'state', 'examples')));
    assert.equal(spawnSync(process.execPath, ['--test', 'prints.test.mjs'], { cwd: root }).status, 0);
    const view = await get(`/api/project?id=${project_id}`, owner);
    assert.equal(view.project.name, 'Print queue');
    assert.equal(view.project.example, true);
    assert.equal(view.continuation.history.length, 2);
    assert.equal(view.continuation.history[1].supersedes, 1);
    assert.match(view.continuation.next, /retry test/);
    assert.ok(Date.parse(view.verify.checked_at));
    const trip = await post('/api/admin/travel', { project_id }, owner);
    const target = join(restored, 'copy');
    const done = await post('/api/admin/import', {
      bundle_text: trip.bundle_text, confirmed: true, target_dir: target,
      pin_key_id: trip.key_id, pin_pubkey: trip.signer_pub, project_id,
    }, owner);
    assert.equal(done.staged, true, done.error);
    assert.match(done.brief, /Print queue[^]*printer and ticket ID/);
    assert.equal((await post('/api/admin/example', { action: 'hide' }, owner)).ok, true);
    assert.equal(loadTree(dir).projects[project_id].lifecycle, 'archived');
    assert.ok(existsSync(join(root, 'prints.mjs')));
    assert.equal((await post('/api/admin/example', {}, owner)).project_id, project_id);
    assert.equal(loadTree(dir).projects[project_id].lifecycle, 'active');

    const added = await post('/api/admin/enroll', {
      project_id: 'fresh-one', canonical_root: extra, name: 'Fresh <One>', objective: 'Ship the first version',
    }, owner);
    assert.equal(added.project_id, 'fresh-one', added.error);
    assert.equal((await get('/api/project?id=fresh-one', owner)).continuation.objective, 'Ship the first version');
    const { saveIntent } = await import('../src/qtr-continuity.mjs');
    saveIntent(restored, 'came-back', { objective: 'Original objective' });
    const kept = await post('/api/admin/enroll', { project_id: 'came-back', canonical_root: restored, objective: 'Replace it' }, owner);
    assert.equal(kept.project_id, 'came-back', kept.error);
    assert.equal((await get('/api/project?id=came-back', owner)).continuation.objective, 'Original objective');
    assert.ok((await post('/api/admin/project-name', { project_id: 'fresh-one', name: 'x' }, operator)).error);
    assert.ok((await post('/api/admin/project-name', { project_id: 'fresh-one', name: 'x'.repeat(101) }, owner)).error);
    assert.equal((await post('/api/admin/project-name', { project_id, name: '  Label queue ' }, owner)).ok, true);
    assert.equal(loadTree(dir).projects[project_id].name, 'Label queue');
    assert.equal(JSON.parse(readFileSync(join(root, 'state', 'registry.json'), 'utf8')).project.name, 'Label queue');

    const admin = authenticate(loadTree(dir), dir, { user_id: 'owner-fake', password: 'pw-owner' });
    for (const user_id of ['op-on', 'view-on']) assignProject(loadTree(dir), dir, admin, { user_id, project_id });
    const share = (text, tok = owner) => post('/api/admin/operator-brief', { project_id, text }, tok);
    assert.ok((await share('x', operator)).error);
    assert.ok((await share('y'.repeat(2001))).error);
    assert.ok((await share('AKIA' + 'ABCDEFGHIJKLMNOP')).error);
    assert.equal((await share('SHARED-INSTRUCTION print the blue batch')).ok, true);
    const seen = await get(`/api/project?id=${project_id}`, operator);
    assert.match(seen.project.operator_brief.text, /SHARED-INSTRUCTION/);
    assert.equal(seen.continuation, undefined);
    assert.equal(seen.project.last_checkpoint, null);
    assert.doesNotMatch(JSON.stringify(seen), /Use printer and ticket ID|history/);
    assert.equal((await get(`/api/project?id=${project_id}`, viewer)).project.operator_brief, undefined);
    assert.match((await get(`/api/project?id=${project_id}`, outsider)).error, /not assigned/);
    for (const tok of [operator, viewer, owner]) {
      assert.doesNotMatch(JSON.stringify(await get('/api/status', tok)), /SHARED-INSTRUCTION/);
    }
    const again = await post('/api/admin/travel', { project_id }, owner);
    const shipped = await post('/api/admin/export', { project_id, include_content: true }, owner);
    assert.ok(!again.bundle_text.includes('SHARED-INSTRUCTION'));
    assert.ok(!readFileSync(join(dir, 'state', 'exports', shipped.bundle), 'utf8').includes('SHARED-INSTRUCTION'));
    assert.equal((await share('   ')).ok, true);
    assert.equal((await get(`/api/project?id=${project_id}`, operator)).project.operator_brief, null);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    for (const d of [dir, extra, restored]) rmSync(d, { recursive: true, force: true });
  }
});

test('intake over the dashboard: owner only, read-only, and refused when sources change', async () => {
  const dir = project();
  const loose = mkdtempSync(join(tmpdir(), 'qtr-serve-intake-'));
  const enrolled = mkdtempSync(join(tmpdir(), 'qtr-serve-intake-'));
  let server;
  // Never reach a model configured on this machine.
  const prev = process.env.QUITTARY_PLAN_MODEL;
  delete process.env.QUITTARY_PLAN_MODEL;
  try {
    const { createTree, saveTree, loadTree, addUser, registerTreeProject } = await import('../src/qtr-tree.mjs');
    const tree = createTree({ adminId: 'owner-fake', adminPassword: 'pw-owner' });
    addUser(tree, { user_id: 'admin-fake', password: 'pw-admin', clearance: 'admin' });
    saveTree(tree, dir);
    writeFileSync(join(enrolled, 'README.md'), 'Goal: count labels.\n');
    writeFileSync(join(loose, 'README.md'), 'Goal: print labels.\n');
    registerTreeProject(loadTree(dir), dir, { project_id: 'labels', canonical_root: enrolled });
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = async (p, b, tok) => {
      const res = await fetch(`${base}${p}`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '' }, body: JSON.stringify(b),
      });
      return { ...(await res.json()), cache: res.headers.get('cache-control') };
    };
    const login = async (user_id, password) => (await post('/api/auth', { user_id, password })).token;
    const owner = await login('owner-fake', 'pw-owner');
    const admin = await login('admin-fake', 'pw-admin');
    assert.match((await (await fetch(base + '/api/admin/intake', { headers: { 'x-qtr-session': owner } })).json()).error, /POST required/);
    const intake = (b, tok = owner) => post('/api/admin/intake', b, tok);
    const snapshot = () => [readFileSync(join(dir, 'state', 'tree.json'), 'utf8'),
      readFileSync(join(dir, 'state', 'audit.jsonl'), 'utf8'),
      readdirSync(enrolled, { recursive: true }).join(), readdirSync(loose, { recursive: true }).join()].join('|');
    const before = snapshot();

    for (const tok of ['', admin]) assert.ok((await intake({ action: 'preview', project_id: 'labels' }, tok)).error);
    assert.match((await intake({ action: 'preview', project_id: 'labels', path: loose })).error, /either/);
    assert.match((await intake({ action: 'preview' })).error, /either/);
    assert.match((await intake({ action: 'preview', project_id: 'labels', backend: 'http://127.0.0.1:1' })).error, /unexpected/);
    assert.match((await intake({ action: 'preview', path: '\\\\server\\share' })).error, /full path/);
    assert.match((await intake({ action: 'preview', path: 'relative/folder' })).error, /full path/);
    assert.match((await intake({ action: 'preview', project_id: 'nope' })).error, /unknown project/);
    assert.match((await intake({ action: 'preview', path: loose, extra: 'x'.repeat(200000) })).error, /too large/);

    const byId = await intake({ action: 'preview', project_id: 'labels' });
    assert.match(byId.message, /count labels/);
    assert.equal(byId.cache, 'no-store');
    assert.equal(byId.local_model, null);
    assert.equal((await intake({ action: 'preview', path: enrolled })).fingerprint, byId.fingerprint);
    const byPath = await intake({ action: 'preview', path: loose });
    assert.match(byPath.message, /print labels/);
    const answer = (fingerprint) => JSON.stringify({
      fingerprint, objective: 'Print labels', status: 'Planned', constraints: [], questions: [], sources: ['README.md'], deliverables: [],
    });
    const review = (extra) => intake({ action: 'review', path: loose, fingerprint: byPath.fingerprint, reply: answer(byPath.fingerprint), ...extra });
    assert.equal((await review()).draft.requires_human_signoff, true);
    assert.match((await review({ fingerprint: 'stale' })).error, /changed/);
    assert.match((await intake({ action: 'ask', path: loose, fingerprint: byPath.fingerprint })).error, /no local model/);
    assert.equal(snapshot(), before, 'intake writes nothing and enrolls nothing');
    writeFileSync(join(loose, 'README.md'), 'Goal: something else.\n');
    assert.match((await review()).error, /changed/);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    for (const d of [dir, loose, enrolled]) rmSync(d, { recursive: true, force: true });
    if (prev !== undefined) process.env.QUITTARY_PLAN_MODEL = prev;
  }
});

test('home shows decisions, reviews and ready human steps to those allowed to read memory', async () => {
  const dir = project();
  const work = mkdtempSync(join(tmpdir(), 'qtr-serve-board-'));
  let server;
  try {
    const { createTree, saveTree, loadTree, addUser, registerTreeProject, authenticate, assignProject } = await import('../src/qtr-tree.mjs');
    const { loadRegistry, transitionTask } = await import('../src/qtr-identity.mjs');
    const { createScopeManifest, ensureProjectKeys, signManifest } = await import('../src/qtr-scope.mjs');
    const tree = createTree({ adminId: 'owner-fake', adminPassword: 'pw-owner' });
    addUser(tree, { user_id: 'viewer-fake', password: 'pw-view', clearance: 'viewer' });
    saveTree(tree, dir);
    const registry = createRegistry({ projectId: 'route', name: 'Route', root: work });
    addTask(registry, { taskId: 'pick-format', name: 'Pick a format', note: 'SECRET-NOTE' });
    const registryPath = join(work, 'state', 'registry.json');
    saveRegistry(registry, registryPath);
    const keys = ensureProjectKeys(work, 'route');
    const human = (id, name, depends_on = []) => ({ id, name, requires: { human_input: true, depends_on } });
    writeFileSync(join(work, 'state', 'scope.json'), JSON.stringify(signManifest(createScopeManifest({
      project_id: 'route',
      deliverables: [
        human('sign-off', 'Owner sign-off'),
        { id: 'build', name: 'Build', requires: { human_input: false } },
        human('ship', 'Ship it', [{ id: 'build', strength: 'hard' }]),
      ],
    }), keys.privatePem, keys.key_id)));
    registerTreeProject(loadTree(dir), dir, { project_id: 'route', canonical_root: work });
    const admin = authenticate(loadTree(dir), dir, { user_id: 'owner-fake', password: 'pw-owner' });
    assignProject(loadTree(dir), dir, admin, { user_id: 'viewer-fake', project_id: 'route' });

    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const login = async (user_id, password) => (await (await fetch(`${base}/api/auth`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user_id, password }),
    })).json()).token;
    const owner = await login('owner-fake', 'pw-owner');
    const viewer = await login('viewer-fake', 'pw-view');
    const status = async (tok) => (await fetch(`${base}/api/status`, { headers: { 'x-qtr-session': tok } })).text();
    const resume = async () => JSON.parse(await status(owner)).tree.projects.find((p) => p.project_id === 'route').resume;
    const move = (to) => {
      const current = loadRegistry(registryPath);
      transitionTask(current, 'pick-format', to);
      saveRegistry(current, registryPath);
    };

    assert.deepEqual((await resume()).attention, ['Human input: Owner sign-off']);
    assert.ok(Number.isFinite(Date.parse((await resume()).task_at)));
    move('active');
    move('decision');
    const decision = await status(owner);
    assert.doesNotMatch(decision, /SECRET-NOTE|PRIVATE KEY/);
    assert.deepEqual((await resume()).attention, ['Decision needed: Pick a format', 'Human input: Owner sign-off']);
    move('active');
    move('review');
    assert.deepEqual((await resume()).attention, ['Review needed: Pick a format', 'Human input: Owner sign-off']);
    move('completed');
    assert.deepEqual((await resume()).attention, ['Human input: Owner sign-off']);

    const theirs = await status(viewer);
    assert.match(theirs, /"route"/);
    assert.doesNotMatch(theirs, /attention|task_at|Owner sign-off|Pick a format/);

    writeFileSync(join(work, 'state', 'scope.json'), '{broken');
    assert.deepEqual((await resume()).attention, []);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    for (const d of [dir, work]) rmSync(d, { recursive: true, force: true });
  }
});

test('a shared project does not share the owner dashboard with its scoped admin', async (t) => {
  const root = project();
  const tree = createTree({ adminId: 'alice', adminPassword: 'test-alice' });
  addUser(tree, { user_id: 'bob', password: 'test-bob', clearance: 'admin' });
  tree.users.bob.admin_scope = ['shared'];
  addUser(tree, { user_id: 'other', password: 'test-other' });
  tree.users.other.status = 'locked';
  saveTree(tree, root);
  for (const id of ['shared', 'private-other']) {
    const dir = join(root, id);
    mkdirSync(dir);
    registerTreeProject(tree, root, { project_id: id, canonical_root: dir });
  }
  const owner = authenticate(tree, root, { user_id: 'alice', password: 'test-alice' });
  const scoped = authenticate(tree, root, { user_id: 'bob', password: 'test-bob' });
  const server = await startServer(root, { port: 0 });
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  const get = (token, path = '/api/status') => fetch('http://127.0.0.1:' + server.address().port + path, { headers: { 'x-qtr-session': token } });
  const s = await (await get(scoped)).json();
  assert.deepEqual(s.tree.projects.map((p) => p.project_id), ['shared']);
  assert.deepEqual(s.tree.users.map((u) => u.user_id), ['bob']);
  assert.equal(s.queues.roster, null);
  assert.equal(s.operator.access, null);
  assert.equal(s.operator.locker, null);
  assert.deepEqual(s.tasks, []);
  assert.equal(JSON.stringify(s).includes('private-other'), false);
  assert.equal(s.operator.alerts.some((a) => a.text.includes('other')), false);
  assert.equal((await get(scoped, '/api/project?id=shared')).status, 200);
  assert.equal((await get(scoped, '/api/project?id=private-other')).status, 403);
  const adminPost = async (token, name) => (await fetch('http://127.0.0.1:' + server.address().port + '/api/admin/' + name, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': token }, body: '{}',
  })).json();
  for (const name of ['users', 'discover']) assert.deepEqual(await adminPost(scoped, name), { error: 'owner or master access required' });
  assert.equal((await adminPost(owner, 'users')).projects.length, 2);
  assert.equal((await (await get(owner)).json()).tree.projects.length, 2);
});

test('dashboard reports only successful personal actions, not previews or shared work', async (t) => {
  const root = project(), work = mkdtempSync(join(tmpdir(), 'qtr-personal-')), events = [];
  const tree = createTree({ adminId: 'alice', adminPassword: 'test-alice' });
  registerTreeProject(tree, root, { project_id: 'fixture', canonical_root: work });
  const token = authenticate(tree, root, { user_id: 'alice', password: 'test-alice' });
  const server = await startServer(root, { port: 0, onUsage: (...args) => events.push(args) });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    for (const dir of [root, work]) rmSync(dir, { recursive: true, force: true });
  });
  const post = async (name, body) => (await fetch('http://127.0.0.1:' + server.address().port + '/api/admin/' + name, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': token },
    body: JSON.stringify({ project_id: 'fixture', ...body }),
  })).json();
  assert.ok((await post('continuity', { kind: 'intent', fields: { objective: 'test' } })).ok);
  const save = () => post('continuity', { kind: 'checkpoint', fields: { summary: 'fixture', next: 'review' } });
  assert.ok((await save()).ok);
  const trip = await post('travel', {});
  assert.ok(trip.bundle_text, trip.error);
  const request = { bundle_text: trip.bundle_text, target_dir: join(root, 'restored') };
  const preview = await post('import', { ...request, confirmed: false });
  assert.equal(preview.requires_pinning, true);
  assert.deepEqual(events, [['checkpoint-saved'], ['traveler-created']]);
  const done = await post('import', { ...request, confirmed: true, pin_key_id: trip.key_id, pin_pubkey: trip.signer_pub });
  assert.ok(done.staged, done.error);
  const updated = loadTree(root);
  addUser(updated, { user_id: 'second', password: 'fixture-only' });
  saveTree(updated, root);
  assert.ok((await save()).ok);
  assert.deepEqual(events, [['checkpoint-saved'], ['traveler-created'], ['traveler-restored']]);
});

test('non-top user sees nonempty queue items only for assigned projects, not unassigned or revoked projects', async (t) => {
  const root = project();
  const dirA = mkdtempSync(join(tmpdir(), 'qtr-q-a-'));
  const dirR = mkdtempSync(join(tmpdir(), 'qtr-q-r-'));
  const dirU = mkdtempSync(join(tmpdir(), 'qtr-q-u-'));
  const tree = createTree({ adminId: 'alice', adminPassword: 'test-alice' });
  addUser(tree, { user_id: 'op1', password: 'op1-password', clearance: 'operator' });
  registerTreeProject(tree, root, { project_id: 'assigned-p', canonical_root: dirA });
  registerTreeProject(tree, root, { project_id: 'revoked-p', canonical_root: dirR });
  registerTreeProject(tree, root, { project_id: 'unassigned-p', canonical_root: dirU });
  const ownerTok = authenticate(tree, root, { user_id: 'alice', password: 'test-alice' });
  assignProject(tree, root, ownerTok, { user_id: 'op1', project_id: 'assigned-p' });
  assignProject(tree, root, ownerTok, { user_id: 'op1', project_id: 'revoked-p' });

  for (const pid of ['assigned-p', 'revoked-p', 'unassigned-p']) {
    setBudget(tree, root, ownerTok, { project_id: pid, currency: 'USD', total: 100 });
    recordSpend(tree, root, ownerTok, { project_id: pid, kind: 'currency', amount: 25 });
  }

  const opTok = authenticate(loadTree(root), root, { user_id: 'op1', password: 'op1-password' });
  const server = await startServer(root, { port: 0 });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    for (const dir of [root, dirA, dirR, dirU]) rmSync(dir, { recursive: true, force: true });
  });

  const getStatus = async () => (await fetch(`http://127.0.0.1:${server.address().port}/api/status`, {
    headers: { 'x-qtr-session': opTok },
  })).json();

  const before = await getStatus();
  const beforeSpendIds = (before.queues?.spend || []).map((x) => x.project_id).sort();
  assert.deepEqual(beforeSpendIds, ['assigned-p', 'revoked-p'], 'non-top user sees nonempty spend queue for assigned projects only');

  unassignProject(loadTree(root), root, ownerTok, { user_id: 'op1', project_id: 'revoked-p' });

  const after = await getStatus();
  const afterSpendIds = (after.queues?.spend || []).map((x) => x.project_id).sort();
  assert.deepEqual(afterSpendIds, ['assigned-p'], 'revoked project disappears from queue on next request while assigned project stays');
});

test('folder browse lists directories only, hides system secret dirs, gates access', async () => {
  const dir = project();
  let server;
  try {
    const { createTree, saveTree, registerTreeProject } = await import('../src/qtr-tree.mjs');
    const t = createTree({ adminId: 'nate', adminPassword: 'pw-1' });
    saveTree(t, dir);
    registerTreeProject(t, dir, { project_id: 'quittary', canonical_root: dir, required_clearance: 'viewer', locker_tools: [] });
    // a navigation playground: dirs visible, files invisible, .ssh hidden
    mkdirSync(join(dir, 'play', 'alpha'), { recursive: true });
    mkdirSync(join(dir, 'play', 'beta'), { recursive: true });
    mkdirSync(join(dir, 'play', '.ssh'), { recursive: true });
    writeFileSync(join(dir, 'play', 'readme.txt'), 'not a directory - must not appear');
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok) => fetch(`${base}${p}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '' },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const { token } = await post('/api/auth', { user_id: 'nate', password: 'pw-1' });

    const res = await post('/api/admin/browse', { path: join(dir, 'play') }, token);
    const names = res.entries.map((e) => e.name);
    assert.ok(names.includes('alpha') && names.includes('beta'), 'directories listed');
    assert.ok(!names.includes('readme.txt'), 'files never listed');
    assert.ok(!names.includes('.ssh'), 'system secret dirs hidden');
    assert.equal(res.parent ? 1 : 0, 1, 'parent provided for navigation');

    // wrong credentials: nothing
    const denied = await post('/api/admin/browse', { path: join(dir, 'play') });
    assert.ok(denied.error);
    // nonsense paths get honest errors, never crashes or leaks
    const missing = await post('/api/admin/browse', { path: join(dir, 'no-such-place') }, token);
    assert.ok(/does not exist/.test(missing.error));
    const relative = await post('/api/admin/browse', { path: 'play' }, token);
    assert.ok(relative.error);
    const file = await post('/api/admin/browse', { path: join(dir, 'play', 'readme.txt') }, token);
    assert.ok(/not a folder/.test(file.error));
    // root level responds with something navigable on every platform
    const roots = await post('/api/admin/browse', { path: '' }, token);
    assert.ok(roots.entries.length >= 1);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('inception endpoint mints a governed project and refuses malformed plans', async () => {
  const dir = project();
  let server;
  const target = mkdtempSync(join(tmpdir(), 'qtr-incept-t-'));
  writeFileSync(join(target, 'README.md'), '# Inception target\n');
  try {
    const { createTree, saveTree } = await import('../src/qtr-tree.mjs');
    const t = createTree({ adminId: 'nate', adminPassword: 'pw-1' });
    saveTree(t, dir);
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok) => fetch(`${base}${p}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '' },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const { token } = await post('/api/auth', { user_id: 'nate', password: 'pw-1' });

    const plan = {
      project_id: 'clip-pipe', name: 'Clip pipeline', canonical_root: target,
      objective: 'clips get queued for upload automatically',
      constraints: ['never upload raw clips publicly'],
      deliverables: [
        { id: 'dl-watch', name: 'watch recordings', acceptance: 'queue entry appears', who: 'agent', where: 'local',
          requires: { human_input: false, tools: ['node'], services: [], decisions: [], questions: [], depends_on: [] } },
        { id: 'dl-upload', name: 'upload queued clips', acceptance: 'confirmation logged', who: 'joint', where: 'local',
          requires: { human_input: false, tools: ['node'], services: ['youtube-upload'], decisions: [], questions: [], depends_on: [{ id: 'dl-watch', strength: 'hard' }] } },
      ],
      run_policy: { mode: 'barrier', skip: [] },
      perimeter: { allowed_tools: ['node'], network: true, paid: false, never_include: ['*.pem'], extra_dirs: [] },
    };

    // happy path: one call mints the whole birth certificate
    const r = await post('/api/admin/incept', plan, token);
    assert.equal(r.project_id, 'clip-pipe');
    assert.equal(r.approved, true);
    const scope = JSON.parse(readFileSync(join(target, 'state', 'scope.json'), 'utf8'));
    assert.equal(scope.manifest.deliverables.length, 2);
    assert.equal(scope.manifest.network, true);
    assert.deepEqual(scope.manifest.allowed_tools, ['node']);
    assert.equal(scope.manifest.deliverables[1].requires.services[0], 'youtube-upload');
    assert.equal(scope.manifest.deliverables[0].acceptance, 'queue entry appears');
    assert.ok(scope.signature, 'founding manifest is signed');
    const cont = JSON.parse(readFileSync(join(target, 'state', 'continuity.json'), 'utf8'));
    assert.equal(cont.objective, 'clips get queued for upload automatically');
    assert.match(cont.constraints, /never upload raw/);
    assert.ok(existsSync(join(target, 'state', 'registry.json')));
    // the transparency record: the founding CR is on file, approved
    const reqs = JSON.parse(readFileSync(join(target, 'state', 'scope-requests.json'), 'utf8'));
    const founding = Object.values(reqs.requests)[0];
    assert.equal(founding.status, 'approved');
    assert.match(founding.summary, /founding inception/);

    // refusal matrix: nothing writes when the plan is malformed
    const t2 = mkdtempSync(join(tmpdir(), 'qtr-incept-t2-'));
    const bads = {
      'unknown field': { ...plan, project_id: 'p2', canonical_root: t2, hack: true },
      'missing objective': { ...plan, project_id: 'p2', canonical_root: t2, objective: '  ' },
      'no steps': { ...plan, project_id: 'p2', canonical_root: t2, deliverables: [] },
      'dep on unknown step': { ...plan, project_id: 'p2', canonical_root: t2,
        deliverables: [{ id: 'dl-x', name: 'x', requires: { depends_on: [{ id: 'dl-ghost', strength: 'hard' }] } }] },
      'self dependency': { ...plan, project_id: 'p2', canonical_root: t2,
        deliverables: [{ id: 'dl-x', name: 'x', requires: { depends_on: [{ id: 'dl-x', strength: 'hard' }] } }] },
      'bad run policy': { ...plan, project_id: 'p2', canonical_root: t2, run_policy: { mode: 'yeet' } },
    };
    for (const [name, body] of Object.entries(bads)) {
      const res = await post('/api/admin/incept', body, token);
      assert.ok(res.error, name + ' must be refused');
      assert.ok(!existsSync(join(t2, 'state', 'scope.json')), name + ' must not mint');
    }
    // no auth: nothing
    const unauth = await post('/api/admin/incept', plan);
    assert.ok(unauth.error);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
    rmSync(target, { recursive: true, force: true });
  }
});

test('incept-assist: instruct builds the paste-loop packet, parse validates, abuse refused', async () => {
  const dir = project();
  let server;
  try {
    const { createTree, saveTree } = await import('../src/qtr-tree.mjs');
    const t = createTree({ adminId: 'nate', adminPassword: 'pw-1' });
    saveTree(t, dir);
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok) => fetch(`${base}${p}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '' },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const { token } = await post('/api/auth', { user_id: 'nate', password: 'pw-1' });
    const idea = 'a tool that watches my clips folder and queues uploads';

    // instruct: the instruction carries the seed as evidence, nothing else needed
    const ins = await post('/api/admin/incept-assist', { action: 'instruct', idea, pasted: '' }, token);
    assert.ok(ins.message.includes('intake planner'), 'the proven instruction text is reused');
    assert.ok(ins.message.includes('Owner idea') && ins.message.includes('watches my clips'), 'the seed is the evidence');
    assert.ok(ins.fingerprint);

    // parse: a well-formed agent reply becomes a validated draft
    const reply = JSON.stringify({
      fingerprint: ins.fingerprint,
      objective: 'clips are queued for upload automatically',
      status: 'nothing exists yet',
      constraints: ['never upload raw clips publicly'],
      questions: [],
      sources: ['Owner idea'],
      deliverables: [
        { id: 'dl-watch', name: 'watch recordings', acceptance: 'clip detected', who: 'agent', where: 'local',
          sources: ['Owner idea'],
          requires: { human_input: false, tools: ['node'], decisions: [], questions: [], depends_on: [], services: [] } },
        { id: 'dl-queue', name: 'queue uploads', acceptance: 'queue entry appears', who: 'joint', where: 'local',
          sources: ['Owner idea'],
          requires: { human_input: true, tools: ['node'], decisions: [], questions: [], depends_on: [{ id: 'dl-watch', strength: 'hard' }], services: ['youtube-upload'] } },
      ],
    });
    const parsed = await post('/api/admin/incept-assist', { action: 'parse', idea, pasted: '', fingerprint: ins.fingerprint, reply }, token);
    assert.equal(parsed.draft.schema, 'intake-draft/1');
    assert.equal(parsed.draft.deliverables.length, 2);
    assert.equal(parsed.draft.deliverables[1].requires.depends_on[0].id, 'dl-watch');
    assert.equal(parsed.draft.deliverables[1].requires.services[0], 'youtube-upload');
    assert.equal(parsed.draft.requires_human_signoff, true, 'the draft itself declares it is not approval');

    // refusal matrix
    const stale = await post('/api/admin/incept-assist', { action: 'parse', idea: 'EDITED seed', pasted: '', fingerprint: ins.fingerprint, reply }, token);
    assert.ok(stale.error && stale.error.includes('seed changed'), 'editing the seed after copying is caught');
    const garbage = await post('/api/admin/incept-assist', { action: 'parse', idea, pasted: '', fingerprint: ins.fingerprint, reply: 'not json' }, token);
    assert.ok(garbage.error, 'non-json refused');
    const noseed = await post('/api/admin/incept-assist', { action: 'instruct', idea: '', pasted: '' }, token);
    assert.ok(noseed.error, 'empty seed refused');
    const secret = await post('/api/admin/incept-assist', { action: 'instruct', idea: 'key: -----BEGIN RSA PRIVATE KEY----- abc', pasted: '' }, token);
    assert.ok(secret.error, 'secret-shaped seed refused');
    const secretReply = await post('/api/admin/incept-assist', { action: 'parse', idea, pasted: '', fingerprint: ins.fingerprint,
      reply: reply.replace('clips are queued', 'key -----BEGIN RSA PRIVATE KEY----- zzz clips are queued') }, token);
    assert.ok(secretReply.error, 'secret-shaped reply refused');
    const foreign = JSON.parse(reply);
    foreign.fingerprint = 'deadbeef';
    const mismatched = await post('/api/admin/incept-assist', { action: 'parse', idea, pasted: '', fingerprint: ins.fingerprint, reply: JSON.stringify(foreign) }, token);
    assert.ok(mismatched.error, 'a reply written for different sources refused');
    const unauth = await post('/api/admin/incept-assist', { action: 'instruct', idea, pasted: '' });
    assert.ok(unauth.error, 'no session, no bridge');
    const badfield = await post('/api/admin/incept-assist', { action: 'instruct', idea, pasted: '', hack: true }, token);
    assert.ok(badfield.error, 'unexpected fields refused');
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('self-registration pendings, the owner decides, and the abuse matrix refuses', async () => {
  const dir = project();
  let server;
  try {
    const { createTree, saveTree } = await import('../src/qtr-tree.mjs');
    const t = createTree({ adminId: 'nate', adminPassword: 'pw-1' });
    saveTree(t, dir);
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok, extraHeaders = {}) => fetch(`${base}${p}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '', origin: base, ...extraHeaders },
      body: JSON.stringify(b),
    }).then((r) => r.json());

    // a stranger registers: pending, never active
    const reg = await post('/api/register', { user_id: 'casey', password: 'casey-pass-99' });
    assert.equal(reg.registered, 'casey');
    assert.equal(reg.status, 'pending');
    // pending accounts cannot sign in, and the refusal is honest about why
    const early = await post('/api/auth', { user_id: 'casey', password: 'casey-pass-99' });
    assert.ok(early.error && early.error.includes('waiting for the workspace owner'), 'pending sign-in explains itself');
    assert.ok(!early.error.includes('qtr-tree:'), 'internal module prefix never leaks to the user');
    // the pending user is forced to the minimum no matter what is asked for
    const tree = loadTree(dir);
    assert.equal(tree.users.casey.kind, 'human');
    assert.equal(tree.users.casey.clearance, 'viewer');
    assert.equal(tree.users.casey.status, 'pending');

    // abuse matrix
    const dup = await post('/api/register', { user_id: 'casey', password: 'whatever-99' });
    assert.ok(dup.error && dup.error.includes('taken'), 'duplicate refused');
    const short = await post('/api/register', { user_id: 'newcomer', password: 'short' });
    assert.ok(short.error, 'short password refused');
    const inject = await post('/api/register', { user_id: 'newcomer', password: 'long-enough-99', clearance: 'owner' });
    assert.ok(inject.error && inject.error.includes('unexpected'), 'injected fields refused');
    const noorigin = await fetch(`${base}/api/register`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user_id: 'nobody', password: 'long-enough-99' }),
    }).then((r) => r.json());
    assert.ok(noorigin.error, 'missing origin refused - no cross-site posting');
    const evilorigin = await post('/api/register', { user_id: 'nobody', password: 'long-enough-99' }, '', { origin: 'http://evil.example.com' });
    assert.ok(evilorigin.error, 'foreign origin refused');
    const admindup = await post('/api/register', { user_id: 'nate', password: 'long-enough-99' });
    assert.ok(admindup.error, 'existing owner name refused');

    // a non-owner cannot decide
    const { token: ownerTok } = await post('/api/auth', { user_id: 'nate', password: 'pw-1' });
    const unauth = await post('/api/admin/decide-user', { user_id: 'casey', approve: true });
    assert.ok(unauth.error, 'unauthenticated decide refused');

    // decline removes the account entirely - no limbo
    await post('/api/register', { user_id: 'declined', password: 'long-enough-99' });
    const dec = await post('/api/admin/decide-user', { user_id: 'declined', approve: false }, ownerTok);
    assert.equal(dec.approved, false);
    assert.ok(!loadTree(dir).users.declined, 'declined account is gone');

    // approval activates, and the new user can sign in
    const app = await post('/api/admin/decide-user', { user_id: 'casey', approve: true }, ownerTok);
    assert.equal(app.approved, true);
    const signed = await post('/api/auth', { user_id: 'casey', password: 'casey-pass-99' });
    assert.ok(signed.token, 'approved user signs in');
    // double-decide refuses: the decision is made exactly once
    const again = await post('/api/admin/decide-user', { user_id: 'casey', approve: false }, ownerTok);
    assert.ok(again.error, 'no re-deciding an active user');
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('restart-update: refusal matrix holds; the happy path is the live handoff', async () => {
  const dir = project();
  let server;
  try {
    const { createTree, saveTree } = await import('../src/qtr-tree.mjs');
    const t = createTree({ adminId: 'nate', adminPassword: 'pw-1' });
    saveTree(t, dir);
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok, extraHeaders = {}) => fetch(`${base}${p}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '', origin: base, ...extraHeaders },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const { token } = await post('/api/auth', { user_id: 'nate', password: 'pw-1' });

    // nothing installed anywhere: honest refusal
    const none = await post('/api/admin/restart-update', { version: '9.9.9', confirm: true }, token);
    assert.ok(none.error && none.error.includes('No installed update'), 'uninstalled version refused');

    // unauthenticated and ill-formed
    const unauth = await post('/api/admin/restart-update', { version: '9.9.9', confirm: true });
    assert.ok(unauth.error, 'unauthenticated refused');
    const noconfirm = await post('/api/admin/restart-update', { version: '9.9.9' }, token);
    assert.ok(noconfirm.error && noconfirm.error.includes('Confirm'), 'unconfirmed refused');
    const evilorigin = await post('/api/admin/restart-update', { version: '9.9.9', confirm: true }, token, { origin: 'http://evil.example.com' });
    assert.ok(evilorigin.error, 'foreign origin refused');
    const getreq = await fetch(`${base}/api/admin/restart-update`).then((r) => r.json()).catch(() => ({}));
    assert.ok(getreq.error, 'GET refused');

    // a record pointing at a vanished package: refused, never executed
    writeFileSync(join(dir, 'state', 'update-launcher.json'), JSON.stringify({
      schema: 'qtr-update-launcher/1', version: '9.9.9',
      cli: join(dir, 'nonexistent', 'qtr.mjs'), launcher: join(dir, 'x.lnk'),
    }));
    const missing = await post('/api/admin/restart-update', { version: '9.9.9', confirm: true }, token);
    assert.ok(missing.error && missing.error.includes('missing or does not match'), 'vanished package refused');

    // a record whose package.json version disagrees: refused
    mkdirSync(join(dir, 'fakepkg'), { recursive: true });
    writeFileSync(join(dir, 'fakepkg', 'qtr.mjs'), '// not really');
    writeFileSync(join(dir, 'fakepkg', 'package.json'), JSON.stringify({ name: 'quittary', version: '0.0.1' }));
    writeFileSync(join(dir, 'state', 'update-launcher.json'), JSON.stringify({
      schema: 'qtr-update-launcher/1', version: '9.9.9',
      cli: join(dir, 'fakepkg', 'qtr.mjs'), launcher: join(dir, 'x.lnk'),
    }));
    const mismatched = await post('/api/admin/restart-update', { version: '9.9.9', confirm: true }, token);
    assert.ok(mismatched.error && mismatched.error.includes('missing or does not match'), 'version-mismatched package refused');

    // the record schema itself is validated, not trusted blind
    writeFileSync(join(dir, 'state', 'update-launcher.json'), JSON.stringify({ schema: 'evil', version: '9.9.9', cli: 'C:\\Windows\\System32\\cmd.exe' }));
    const badschema = await post('/api/admin/restart-update', { version: '9.9.9', confirm: true }, token);
    assert.ok(badschema.error, 'foreign schema refused');
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('set-clearance and delete-project: owner authority with honest limits', async () => {
  const dir = project();
  let server;
  try {
    const { createTree, saveTree, addUser, verifySession } = await import('../src/qtr-tree.mjs');
    const t = createTree({ adminId: 'nate', adminPassword: 'pw-1' });
    addUser(t, { user_id: 'worker', password: 'pw-2', clearance: 'viewer' });
    saveTree(t, dir);
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok, extraHeaders = {}) => fetch(`${base}${p}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '', origin: base, ...extraHeaders },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const { token } = await post('/api/auth', { user_id: 'nate', password: 'pw-1' });
    const { token: wtoken } = await post('/api/auth', { user_id: 'worker', password: 'pw-2' });

    // enroll a project to delete later
    const projdir = join(dir, 'someproj');
    mkdirSync(projdir, { recursive: true });
    writeFileSync(join(projdir, 'README.md'), '# test');
    const pid = 'someproj';
    const enr = await post('/api/admin/enroll', { project_id: pid, canonical_root: projdir }, token);
    assert.ok(!enr.error, 'enroll works: ' + JSON.stringify(enr));

    // ---- set-clearance ----
    const nonowner = await post('/api/admin/set-clearance', { user_id: 'nate', clearance: 'admin' }, wtoken);
    assert.ok(nonowner.error, 'non-owner cannot set clearance');
    const selfowner = await post('/api/admin/set-clearance', { user_id: 'nate', clearance: 'admin' }, token);
    assert.ok(selfowner.error && selfowner.error.includes('owner'), 'the owner cannot be re-cleared');
    const tomaster = await post('/api/admin/set-clearance', { user_id: 'worker', clearance: 'master' }, token);
    assert.ok(tomaster.error, 'master is never a target here');
    const badlevel = await post('/api/admin/set-clearance', { user_id: 'worker', clearance: 'superuser' }, token);
    assert.ok(badlevel.error, 'unknown clearance refused');
    const inj = await post('/api/admin/set-clearance', { user_id: 'worker', clearance: 'admin', evil: 1 }, token);
    assert.ok(inj.error, 'injection field refused');
    const promoted = await post('/api/admin/set-clearance', { user_id: 'worker', clearance: 'operator' }, token);
    assert.strictEqual(promoted.clearance, 'operator', 'promotion lands');
    // live effect: the existing session resolves the new clearance immediately
    const treeNow = JSON.parse(readFileSync(join(dir, 'state', 'tree.json'), 'utf8'));
    assert.strictEqual(treeNow.users.worker.clearance, 'operator', 'tree carries the new clearance');

    // ---- delete-project ----
    const noconfirm = await post('/api/admin/delete-project', { project_id: pid }, token);
    assert.ok(noconfirm.error && noconfirm.error.includes('Confirm'), 'unconfirmed deletion refused');
    const byviewer = await post('/api/admin/delete-project', { project_id: pid, confirm: true }, wtoken);
    assert.ok(byviewer.error, 'operator cannot delete projects');
    const ghost = await post('/api/admin/delete-project', { project_id: 'no-such', confirm: true }, token);
    assert.ok(ghost.error, 'unknown project refused');
    const gone = await post('/api/admin/delete-project', { project_id: pid, confirm: true }, token);
    assert.strictEqual(gone.deleted, pid, 'deletion lands');
    const treeAfter = JSON.parse(readFileSync(join(dir, 'state', 'tree.json'), 'utf8'));
    assert.ok(!treeAfter.projects[pid], 'project unregistered from the tree');
    assert.ok(existsSync(join(projdir, 'README.md')), 'the folder on disk is never touched');
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('inception creates the project folder for idea-only seeds, one level deep only', async () => {
  const dir = project();
  let server;
  const parent = mkdtempSync(join(tmpdir(), 'qtr-incept-parent-'));
  try {
    const { createTree, saveTree } = await import('../src/qtr-tree.mjs');
    const t = createTree({ adminId: 'nate', adminPassword: 'pw-1' });
    saveTree(t, dir);
    server = await startServer(dir, { port: 0 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (p, b, tok) => fetch(`${base}${p}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-qtr-session': tok || '' },
      body: JSON.stringify(b),
    }).then((r) => r.json());
    const { token } = await post('/api/auth', { user_id: 'nate', password: 'pw-1' });
    const plan = (root, pid) => ({
      project_id: pid, name: pid, canonical_root: root,
      objective: 'a brand new project from an idea alone',
      constraints: [],
      deliverables: [{ id: 'dl-first', name: 'first step', acceptance: 'it exists',
        requires: { human_input: false, tools: [], services: [], decisions: [], questions: [], depends_on: [] } }],
      run_policy: { mode: 'barrier', skip: [] },
      perimeter: { allowed_tools: [], network: false, paid: false, never_include: [], extra_dirs: [] },
    });

    // one level inside an existing parent: created and incepted
    const fresh = join(parent, 'brand-new-project');
    const r = await post('/api/admin/incept', plan(fresh, 'fresh-proj'), token);
    assert.equal(r.project_id, 'fresh-proj');
    assert.ok(existsSync(join(fresh, 'state', 'scope.json')), 'manifest minted in the created folder');

    // two levels deep: refused, nothing created
    const deep = join(parent, 'no-such-parent', 'child');
    const r2 = await post('/api/admin/incept', plan(deep, 'deep-proj'), token);
    assert.ok(r2.error);
    assert.ok(!existsSync(join(parent, 'no-such-parent')), 'never creates a chain of folders');
  } finally {
    if (server) await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
    rmSync(parent, { recursive: true, force: true });
  }
});

// The handoff race, exercised for real. Species history: the update restart
// spawns the new version WITHOUT --open; the probe-reuse logic was gated
// behind the launch flag, so a child hitting the still-alive old server
// crashed with an uncaught EADDRINUSE in ~200ms - before the old server
// yielded. The API-level restart tests never spawned a real child, so the
// species shipped in the release notes as a feature. This test boots two
// real copies of the package at different versions and runs the genuine
// race: old server holds the port, child spawns (no --open, exactly as the
// update flow spawns it), old server dies, the child must win the port.
test('update handoff: a no---open child survives the busy port and wins the race', { timeout: 45000 }, async () => {
  const timeoutMs = 25000;
  const dir = project();
  const { createTree: ct, saveTree: st } = await import('../src/qtr-tree.mjs');
  st(ct({ adminId: 'nate', adminPassword: 'pw-1' }), dir);

  // two copies of the package, differing only in version
  const pkgroot = mkdtempSync(join(tmpdir(), 'qtr-handoff-'));
  const copies = {};
  const { cpSync } = await import('node:fs');
  for (const [tag, ver] of [['old', '90.0.0'], ['new', '90.0.1']]) {
    const dest = join(pkgroot, tag);
    mkdirSync(dest, { recursive: true });
    cpSync(join(__dirname, '..', 'qtr.mjs'), join(dest, 'qtr.mjs'));
    cpSync(join(__dirname, '..', 'src'), join(dest, 'src'), { recursive: true });
    writeFileSync(join(dest, 'package.json'), JSON.stringify({ name: 'quittary', version: ver, type: 'module' }));
    copies[tag] = dest;
  }

  const port = 24100 + (process.pid % 500);
  const procs = [];
  // qtr.mjs is a dispatcher: it spawnSync-inherits stdio into the actual
  // server grandchild. Pipes would be held open by an orphaned grandchild and
  // node --test could never exit - so output goes to files, and kills target
  // the whole process group (detached makes the dispatcher the group leader).
  const { openSync, closeSync } = await import('node:fs');
  const spawnServe = (copy, tag) => {
    const logFile = join(pkgroot, tag + '.log');
    const fd = openSync(logFile, 'a');
    const p = spawn(process.execPath, [join(copy, 'qtr.mjs'), 'serve', '--existing', '--port', String(port)], {
      cwd: dir, stdio: ['ignore', fd, fd], windowsHide: true, detached: true,
      env: { ...process.env, QUITTARY_NO_OPEN: '1' },
    });
    closeSync(fd);
    p.logFile = logFile;
    procs.push(p);
    return p;
  };
  const outOf = (p) => { try { return readFileSync(p.logFile, 'utf8'); } catch { return ''; } };
  const killTree = (p) => {
    if (process.platform !== 'win32') { try { process.kill(-p.pid, 'SIGKILL'); } catch {} }
    try { p.kill('SIGKILL'); } catch {}
  };
  const who = async () => {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/who`, { signal: AbortSignal.timeout(1500) });
      return r.ok ? await r.json() : null;
    } catch { return null; }
  };
  try {
    // old version boots and holds the port
    spawnServe(copies.old, 'old');
    let w = null;
    for (let i = 0; i < 30 && !(w && w.version === '90.0.0'); i++) { await new Promise((r) => setTimeout(r, 300)); w = await who(); }
    console.error('[handoff-test] old serving: ' + JSON.stringify(w));
    assert.equal(w && w.version, '90.0.0', 'old version serving: ' + outOf(procs[0]).slice(-300));

    // the child spawns exactly as the update restart spawns it: no --open,
    // parent still alive and holding the port
    const child = spawnServe(copies.new, 'new');
    let childExit = null;
    child.on('exit', (c) => { childExit = c; });

    // the parent yields shortly after, as in the real handoff
    setTimeout(() => killTree(procs[0]), 1200);

    // the child must survive the busy port and win: the port ends up
    // answering with the NEW version
    let final = null;
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 500));
      final = await who();
      if (final && final.version === '90.0.1') break;
      if (childExit !== null && childExit !== 0) break;
    }
    console.error('[handoff-test] final probe: ' + JSON.stringify(final) + ' childExit: ' + childExit);
    assert.equal(final && final.version, '90.0.1',
      'the child must win the handoff, not crash. child output: ' + outOf(child).slice(-400));
  } finally {
    for (const p of procs) killTree(p);
    await new Promise((r) => setTimeout(r, 800));
    rmSync(dir, { recursive: true, force: true });
    rmSync(pkgroot, { recursive: true, force: true });
  }
});
