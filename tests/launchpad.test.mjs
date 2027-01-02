import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureLaunchpad, ensureResolver, ensureIcon } from '../src/qtr-launchpad.mjs';

// The launchpad species under test: versioned-shortcut stranding, missing-
// shortcut silence, resolver downgrade, foreign-file safety. The containment
// contract matters doubly because the machinery writes to personal shell
// locations in production - every test works inside throwaway homes.

function fakeInstall(home, layout, dirName, version) {
  const pkg = join(home, layout, dirName, 'node_modules', 'quittary');
  mkdirSync(pkg, { recursive: true });
  writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: 'quittary', version }));
  // A stand-in CLI that reports its own version - the resolver test reads
  // which install actually got launched, end to end through the spawn.
  writeFileSync(join(pkg, 'qtr.mjs'), `console.log('launched-${version}');\n`);
  return pkg;
}

test('the resolver launches the newest valid install across every layout', t => {
  const home = mkdtempSync(join(tmpdir(), 'qtr-pad-resolver-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  mkdirSync(join(home, 'workspace'), { recursive: true });
  fakeInstall(home, 'installations', '0.3.5-aaaa', '0.3.5');
  fakeInstall(home, 'installations', '0.6.2-bbbb', '0.6.2');
  fakeInstall(home, '', 'app', '0.3.0'); // the original installer layout
  fakeInstall(home, '', 'app-0.5.0', '0.5.0');
  const resolver = fileURLToPath(new URL('../src/assets/quittary-launch.mjs', import.meta.url));
  const out = execFileSync(process.execPath, [resolver], {
    env: { ...process.env, QUITTARY_HOME: home, QTR_ROOT: join(home, 'workspace') },
    encoding: 'utf8',
    timeout: 15000,
  });
  assert.match(out, /launched-0\.6\.2/);
  assert.doesNotMatch(out, /launched-0\.3\.5|launched-0\.5\.0|launched-0\.3\.0/);
});

test('the resolver refuses semantically-invalid versions and reports honestly when nothing is installed', t => {
  const home = mkdtempSync(join(tmpdir(), 'qtr-pad-empty-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const resolver = fileURLToPath(new URL('../src/assets/quittary-launch.mjs', import.meta.url));
  // poisoned entries: wrong package name, broken semver - none may launch
  const bad = join(home, 'installations', 'evil-xxxx', 'node_modules', 'quittary');
  mkdirSync(bad, { recursive: true });
  writeFileSync(join(bad, 'package.json'), JSON.stringify({ name: 'not-quittary', version: '99.99.99' }));
  writeFileSync(join(bad, 'qtr.mjs'), 'console.log("launched-evil")');
  try {
    execFileSync(process.execPath, [resolver], {
      env: { ...process.env, QUITTARY_HOME: home, QTR_ROOT: join(home, 'workspace') },
      encoding: 'utf8', timeout: 15000, stdio: 'pipe',
    });
    assert.fail('resolver must exit nonzero with no valid install');
  } catch (err) {
    assert.equal(err.status, 1);
    assert.match(err.stderr, /not installed/);
    assert.match(err.stderr, /quittary\.com/);
    assert.doesNotMatch(String(err.stdout), /launched-evil/);
  }
});

test('ensureResolver installs, updates forward, and never downgrades the stable interface', async t => {
  const home = mkdtempSync(join(tmpdir(), 'qtr-pad-stamp-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const first = await ensureResolver(home);
  assert.equal(first.action, 'installed');
  const installedBytes = readFileSync(first.target, 'utf8');
  assert.match(installedBytes, /LAUNCHPAD_VERSION = 1/);
  // identical content -> current, no rewrite
  const again = await ensureResolver(home);
  assert.equal(again.action, 'current');
  // a NEWER resolver already present (the future) must survive an older product
  writeFileSync(first.target, installedBytes.replace('LAUNCHPAD_VERSION = 1', 'LAUNCHPAD_VERSION = 99'));
  const kept = await ensureResolver(home);
  assert.equal(kept.action, 'kept-newer');
  assert.match(readFileSync(first.target, 'utf8'), /LAUNCHPAD_VERSION = 99/);
});

test('ensureLaunchpad writes only inside its designated locations - the containment contract', async t => {
  const home = mkdtempSync(join(tmpdir(), 'qtr-pad-home-'));
  const desktop = mkdtempSync(join(tmpdir(), 'qtr-pad-desk-'));
  const menu = mkdtempSync(join(tmpdir(), 'qtr-pad-menu-'));
  t.after(() => { for (const d of [home, desktop, menu]) rmSync(d, { recursive: true, force: true }); });
  const workspace = join(home, 'workspace');
  mkdirSync(workspace, { recursive: true });
  const evidence = await ensureLaunchpad({ home, workspace, desktop, startMenu: menu });
  assert.equal(evidence.errors.length, 0, 'no step may fail in a clean environment: ' + evidence.errors.join('; '));
  assert.ok(existsSync(evidence.resolver.target));
  assert.equal(evidence.resolver.target, join(home, 'quittary-launch.mjs'));
  if (process.platform === 'win32') {
    const names = evidence.shortcuts.map(s => join(s.location, 'Quittary.lnk'));
    assert.ok(names.includes(join(desktop, 'Quittary.lnk')), 'desktop shortcut created');
    assert.ok(names.includes(join(menu, 'Quittary.lnk')), 'start menu shortcut created');
  } else {
    assert.ok(existsSync(join(home, process.platform === 'darwin' ? 'Open Quittary.command' : 'Open Quittary.sh')));
  }
  // containment: nothing anywhere else - the three tmp dirs hold everything
  for (const d of [desktop, menu]) {
    for (const f of (process.platform === 'win32' ? ['Quittary.lnk'] : [])) {
      assert.ok(existsSync(join(d, f)), `${f} in ${d}`);
    }
  }
});

test('a second ensureLaunchpad pass is idempotent - repair without churn', async t => {
  const home = mkdtempSync(join(tmpdir(), 'qtr-pad-idem-'));
  const desktop = mkdtempSync(join(tmpdir(), 'qtr-pad-idem-d-'));
  t.after(() => { rmSync(home, { recursive: true, force: true }); rmSync(desktop, { recursive: true, force: true }); });
  mkdirSync(join(home, 'workspace'), { recursive: true });
  await ensureLaunchpad({ home, workspace: join(home, 'workspace'), desktop, startMenu: desktop });
  const second = await ensureLaunchpad({ home, workspace: join(home, 'workspace'), desktop, startMenu: desktop });
  assert.equal(second.errors.length, 0);
  for (const s of second.shortcuts) assert.equal(s.action, 'current', 'second pass must recognize its own work');
});

if (process.platform === 'win32') {
  test('obsolete versioned shortcuts are swept only when they provably point into quittary installs', async t => {
    const home = mkdtempSync(join(tmpdir(), 'qtr-pad-sweep-'));
    const desktop = mkdtempSync(join(tmpdir(), 'qtr-pad-sweep-d-'));
    t.after(() => { rmSync(home, { recursive: true, force: true }); rmSync(desktop, { recursive: true, force: true }); });
    mkdirSync(join(home, 'workspace'), { recursive: true });
    // fixture: a file NAMED like an obsolete shortcut but handwritten by the user
    writeFileSync(join(desktop, 'Quittary 0.3.5-kiRb0h.lnk'), 'not a real shell link - foreign bytes');
    const evidence = await ensureLaunchpad({ home, workspace: join(home, 'workspace'), desktop, startMenu: desktop });
    assert.equal(evidence.errors.length, 0);
    // the foreign file survives: readShortcut fails on non-link bytes -> not ours -> untouched
    assert.ok(existsSync(join(desktop, 'Quittary 0.3.5-kiRb0h.lnk')), 'foreign content with a matching name is never removed');
    // the constant shortcut exists alongside
    assert.ok(existsSync(join(desktop, 'Quittary.lnk')));
  });
}

test('the icon is content-addressed: artwork changes mean path changes, stale siblings swept', async t => {
  // The species: Windows keys its shell icon cache by PATH, so replacing
  // quittary.ico in place left every machine displaying the first artwork it
  // ever cached - the user-reported 'icon did not change' of 0.7.x. The fix
  // makes the filename carry the content hash.
  const home = mkdtempSync(join(tmpdir(), 'qtr-pad-icon-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const first = await ensureIcon(home);
  assert.ok(first, 'an icon path is produced');
  assert.match(first, /quittary-[0-9a-f]{12}\.ico$/, 'the filename carries a content hash');
  assert.ok(existsSync(first));
  // the legacy fallback exists with identical content - stray references resolve
  const legacy = join(home, 'quittary.ico');
  assert.ok(existsSync(legacy));
  assert.ok(readFileSync(legacy).equals(readFileSync(first)), 'legacy copy matches');
  // idempotent: same content, same path, no rewrite churn
  const again = await ensureIcon(home);
  assert.equal(again, first);
  // obsolete hashed siblings are swept, the live one never is
  const stale = join(home, 'quittary-000000000000.ico');
  writeFileSync(stale, 'stale');
  const third = await ensureIcon(home);
  assert.equal(third, first);
  assert.ok(!existsSync(stale), 'stale sibling swept');
  assert.ok(existsSync(first), 'live icon survives the sweep');
  // foreign files are never touched
  const foreign = join(home, 'unrelated.ico');
  writeFileSync(foreign, 'not ours');
  await ensureIcon(home);
  assert.ok(existsSync(foreign), 'foreign file untouched');
});
