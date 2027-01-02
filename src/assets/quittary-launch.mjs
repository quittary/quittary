// quittary-launch.mjs — the canonical version-agnostic launcher.
//
// THE STABLE INTERFACE. This script lives at ~/.quittary/quittary-launch.mjs
// and is what every shortcut points at, forever. It is copied there verbatim
// by the product (self-healing at serve time) and by the setup installer
// (the external recovery vector). It must never depend on product internals:
// any version, present or future, must be launchable through it — including
// versions older than the machinery that wrote this file.
//
// What it does: scans every known install layout, picks the newest valid
// quittary package by semver, and launches it against the workspace.
// What it never does: pin a version, trust a shortcut, or require the
// version that wrote it to still exist.
//
// Zero dependencies. Plain node. No network. No writes.

// Self-version: the launchpad repair machinery only ever overwrites this file
// forward. An older product must never downgrade the resolver a newer one
// installed - the resolver is shared infrastructure across all versions.
export const LAUNCHPAD_VERSION = 1;

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';

const home = process.env.QUITTARY_HOME || join(homedir(), '.quittary');
const workspace = process.env.QTR_ROOT || join(home, 'workspace');
// The workspace dir must exist for the spawn cwd; creating an empty one is
// harmless - first-run initialization is the product's own job.
mkdirSync(workspace, { recursive: true });

function semver(v) {
  if (typeof v !== 'string') return null;
  const m = v.match(/^(\d+)\.(\d+)\.(\d+)$/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function newer(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

// Every install layout the product has ever used. New layouts are added
// here as they appear; old ones never leave — a stranded install is
// precisely the thing this resolver exists to reach.
function* candidateDirs() {
  // self-update layout: installations/<version>-<random>/node_modules/quittary
  const inst = join(home, 'installations');
  if (existsSync(inst)) {
    for (const d of readdirSync(inst)) {
      yield join(inst, d, 'node_modules', 'quittary');
    }
  }
  // installer layout: app or app-<version>/node_modules/quittary
  if (existsSync(home)) {
    for (const d of readdirSync(home)) {
      if (d === 'app' || /^app-\d/.test(d)) {
        yield join(home, d, 'node_modules', 'quittary');
      }
    }
  }
}

function inspect(pkgDir) {
  try {
    const cli = join(pkgDir, 'qtr.mjs');
    const pkgFile = join(pkgDir, 'package.json');
    if (!statSync(cli).isFile()) return null;
    const info = JSON.parse(readFileSync(pkgFile, 'utf8'));
    if (info.name !== 'quittary') return null;
    const v = semver(info.version);
    if (!v) return null;
    return { cli, version: info.version, parts: v, dir: pkgDir };
  } catch { return null; }
}

const installs = [];
for (const dir of candidateDirs()) {
  const found = inspect(dir);
  if (found) installs.push(found);
}

if (!installs.length) {
  console.error('');
  console.error('  Quittary is not installed in any layout this launcher knows.');
  console.error('  Recovery: download and run the setup from https://quittary.com/travelers');
  console.error('  It is safe to run again - it repairs exactly this state.');
  console.error('');
  process.exit(1);
}

installs.sort((a, b) => newer(a.parts, b.parts) ? -1 : 1);
const best = installs[0];

if (installs.length > 1) {
  console.log(`quittary launcher: ${installs.length} installs present, newest is ${best.version} - launching it`);
}

// --existing is the upgrade safety brake: it refuses to initialize over an
// empty workspace. But a first run HAS no workspace yet, so the brake must
// only engage when one exists - otherwise the launcher would deadlock the
// exact first-run it exists to start.
const initialized = existsSync(join(workspace, 'state', 'tree.json')) && existsSync(join(workspace, 'state', 'registry.json'));
const args = [best.cli, 'serve', ...(initialized ? ['--existing'] : []), ...process.argv.slice(2)];
const r = spawnSync(process.execPath, args, {
  cwd: workspace,
  stdio: 'inherit',
  env: { ...process.env, QTR_ROOT: workspace },
});
process.exit(r.status ?? 1);
