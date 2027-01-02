// qtr-launchpad.mjs - the canonical launcher installation and repair machinery.
//
// The stranding species this kills:
//   - versioned shortcuts: every update used to write `Quittary <ver>-<rand>.lnk`
//     and never replace it, so the user's habit-click pinned them to whatever
//     version they first launched. One constant shortcut now: `Quittary.lnk`,
//     pointing at the version-agnostic resolver, forever.
//   - missing-shortcut silence: nothing ever repaired a missing shortcut.
//     ensureLaunchpad runs at every serve start and at every update install -
//     the system heals itself at every opportunity.
//   - channel-dependency: a broken ancient install can never self-update, so
//     the external recovery vector (setup script) installs this same launchpad.
//     Whatever the user is stranded on, the way home is identical.
//
// Safety contract: only ever create/rewrite files the flow itself owns -
// exactly `Quittary.lnk` in Desktop/Start Menu, `quittary-launch.mjs` and
// `quittary.ico` in the .quittary home. Obsolete `Quittary <version>-*.lnk`
// shortcuts are removed only when they provably point into the quittary
// install layouts. Nothing foreign is ever touched.

import { constants, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

export const LAUNCHPAD_SCHEMA = 'qtr-launchpad/1';
const RESOLVER_NAME = 'quittary-launch.mjs';
const SHORTCUT_NAME = 'Quittary.lnk';

function resolverSource() {
  return new URL('./assets/quittary-launch.mjs', import.meta.url);
}

function stampOf(text) {
  const m = text.match(/LAUNCHPAD_VERSION\s*=\s*(\d+)/);
  return m ? Number(m[1]) : 0;
}

// Install or forward-update the resolver in the launchpad home. Never
// downgrades: a shared file across versions means the newest knowledge wins.
export async function ensureResolver(home) {
  const target = join(home, RESOLVER_NAME);
  const incoming = await readFile(resolverSource(), 'utf8');
  const incomingStamp = stampOf(incoming);
  let existingStamp = -1;
  let existing = null;
  try { existing = await readFile(target, 'utf8'); existingStamp = stampOf(existing); } catch { /* absent */ }
  if (existing !== null && existingStamp >= incomingStamp && existing === incoming) {
    return { action: 'current', target };
  }
  if (existing !== null && existingStamp > incomingStamp) {
    return { action: 'kept-newer', target };
  }
  await mkdir(home, { recursive: true, mode: 0o700 });
  await writeFile(target, incoming, { mode: 0o600 });
  return { action: existing === null ? 'installed' : 'updated', target };
}

// Copy the brand icon into the launchpad home so shortcuts carry identity
// independent of any versioned install dir. The filename carries a content
// hash: the Windows shell icon cache is keyed by PATH, not content, so
// replacing quittary.ico in place leaves every machine showing the artwork
// it first cached. A content-addressed name is a fresh cache key - when the
// artwork changes the path changes and the new icon appears immediately.
// The legacy unversioned copy is still written for stray references, and
// obsolete hashed siblings are swept. Best-effort: a missing asset never
// blocks anything.
export async function ensureIcon(home) {
  try {
    const source = new URL('./assets/quittary.ico', import.meta.url);
    const bytes = await readFile(source);
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    const target = join(home, `quittary-${hash}.ico`);
    const legacy = join(home, 'quittary.ico');
    const same = async (p) => {
      try { return (await readFile(p)).equals(bytes); } catch { return false; }
    };
    if (!(await same(target))) await writeFile(target, bytes, { mode: 0o600 });
    if (!(await same(legacy))) await writeFile(legacy, bytes, { mode: 0o600 });
    // Sweep obsolete content-addressed siblings - never the live one, never
    // the legacy fallback, never anything that does not match the pattern.
    try {
      for (const entry of await readdir(home)) {
        if (/^quittary-[0-9a-f]{12}\.ico$/.test(entry) && entry !== `quittary-${hash}.ico`) {
          await rm(join(home, entry), { force: true });
        }
      }
    } catch { /* sweeping is hygiene, not function */ }
    return target;
  } catch { return null; }
}

async function psCommand(command, env, timeout = 15000) {
  const system = process.env.SystemRoot;
  const powershell = join(system, 'System32/WindowsPowerShell/v1.0/powershell.exe');
  const fullEnv = {
    SystemRoot: system,
    windir: system,
    USERPROFILE: homedir(),
    PSModulePath: join(system, 'System32/WindowsPowerShell/v1.0/Modules'),
    ...env,
  };
  return run(powershell, ['-NoProfile', '-NonInteractive', '-Command', command], {
    windowsHide: true,
    timeout,
    env: fullEnv,
  });
}

export async function desktopPath() {
  const probe = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; [Environment]::GetFolderPath('DesktopDirectory')";
  const { stdout } = await psCommand(probe, {});
  const target = stdout.trim();
  return (await lstat(target)).isDirectory() ? target : null;
}

export function startMenuPath() {
  return join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
}

// Write one shortcut. Constant PowerShell source only - every variable
// travels through the environment, never interpolated into script text.
async function writeShortcut(linkPath, { nodeExe, resolver, workspace, icon }) {
  const command = [
    "$ErrorActionPreference = 'Stop'",
    '$shell = New-Object -ComObject WScript.Shell',
    '$link = $shell.CreateShortcut($env:Q_LINK)',
    '$link.TargetPath = $env:Q_NODE',
    '$link.Arguments = $env:Q_ARGS',
    '$link.WorkingDirectory = $env:Q_WORK',
    ...(icon ? ['$link.IconLocation = $env:Q_ICON'] : []),
    '$link.Save()',
  ].join('; ');
  await psCommand(command, {
    Q_LINK: linkPath,
    Q_NODE: nodeExe,
    Q_ARGS: '"' + resolver + '" --open',
    Q_WORK: workspace,
    ...(icon ? { Q_ICON: icon } : {}),
  });
}

// Read back where an existing shortcut points - the repair decision needs
// bytes, not assumption. Returns {target, args} or null.
async function readShortcut(linkPath) {
  try {
    const command = [
      "$shell = New-Object -ComObject WScript.Shell",
      '$link = $shell.CreateShortcut($env:Q_LINK)',
      '[Console]::OutputEncoding=[Text.Encoding]::UTF8',
      'Write-Output ($link.TargetPath + "`n" + $link.Arguments)',
    ].join('; ');
    const { stdout } = await psCommand(command, { Q_LINK: linkPath });
    const nl = stdout.indexOf('\n');
    if (nl < 0) return { target: stdout.trim(), args: '' };
    return { target: stdout.slice(0, nl).trim(), args: stdout.slice(nl + 1).trim() };
  } catch { return null; }
}

function pointsAtResolver(shortcut, resolverPath) {
  if (!shortcut) return false;
  return shortcut.args.replace(/\\/g, '/').includes(resolverPath.replace(/\\/g, '/'));
}

function isOurs(shortcut) {
  // Obsolete versioned shortcuts are only ever removed when they provably
  // point into the quittary install layouts - anything else is foreign and
  // stays exactly where it is.
  if (!shortcut) return false;
  const hay = (shortcut.target + ' ' + shortcut.args).replace(/\//g, '\\').toLowerCase();
  return hay.includes('.quittary\\installations\\') || /\.quittary\\app[^\\]*\\/.test(hay);
}

// Ensure one location carries a correct Quittary.lnk. Creates when absent,
// rewrites when it exists but does not point at the resolver (it is ours by
// name - the exact-name file IS the flow's own contract), never touches
// anything else.
async function ensureShortcutIn(dir, ctx) {
  const linkPath = join(dir, SHORTCUT_NAME);
  const exists = existsSync(linkPath);
  if (exists) {
    const current = await readShortcut(linkPath);
    if (pointsAtResolver(current, ctx.resolver)) return { location: dir, action: 'current' };
  }
  await writeShortcut(linkPath, ctx);
  return { location: dir, action: exists ? 'repaired' : 'created' };
}

// Remove obsolete versioned shortcuts - ours only, proven by target content.
async function sweepObsoleteIn(dir, resolverPath) {
  const removed = [];
  let entries = [];
  try { entries = readdirSync(dir); } catch { return removed; }
  for (const name of entries) {
    // exactly the shape the old flow wrote: Quittary <version>-<random>.lnk
    if (!/^Quittary \d+\.\d+\.\d+-[^\\]+\.lnk$/.test(name)) continue;
    const full = join(dir, name);
    const shortcut = await readShortcut(full);
    if (!isOurs(shortcut)) continue;
    try {
      const { unlink } = await import('node:fs/promises');
      await unlink(full);
      removed.push(name);
    } catch { /* a swept-or-locked file only costs tidiness */ }
  }
  return removed;
}

// The full repair pass. Best-effort by design: the dashboard must never fail
// to serve because a shortcut could not be written. Returns the evidence.
export async function ensureLaunchpad({
  home = join(homedir(), '.quittary'),
  workspace = join(home, 'workspace'),
  desktop = null, // tests pass an explicit dir; null = real desktop lookup
  startMenu = null,
  sweep = true,
} = {}) {
  const evidence = { resolver: null, icon: null, shortcuts: [], swept: [], errors: [] };
  const step = async (fn) => { try { return await fn(); } catch (e) { evidence.errors.push(e.message); return null; } };

  evidence.resolver = await step(() => ensureResolver(home));
  if (!evidence.resolver) return evidence; // without the resolver nothing else is meaningful
  evidence.icon = await step(() => ensureIcon(home));

  if (process.platform === 'win32') {
    const ctx = {
      nodeExe: process.execPath,
      resolver: evidence.resolver.target,
      workspace,
      icon: evidence.icon,
    };
    const locations = [];
    const desk = desktop !== null ? desktop : await step(() => desktopPath());
    if (desk) locations.push(desk);
    const menu = startMenu !== null ? startMenu : await step(async () => startMenuPath());
    if (menu && existsSync(menu)) locations.push(menu);
    for (const dir of locations) {
      const r = await step(() => ensureShortcutIn(dir, ctx));
      if (r) evidence.shortcuts.push(r);
      if (sweep) {
        const removed = await step(() => sweepObsoleteIn(dir, evidence.resolver.target));
        if (removed) evidence.swept.push(...removed);
      }
    }
  } else {
    // Unix: no desktop-entry integration - the launch script in the
    // launchpad home is the constant entry point, same contract as the
    // Windows shortcut: always the resolver, never a version.
    const script = join(home, process.platform === 'darwin' ? 'Open Quittary.command' : 'Open Quittary.sh');
    const quote = s => "'" + s.replaceAll("'", "'\\''") + "'";
    const body = '#!/bin/sh\nset -eu\nexec ' + [process.execPath, evidence.resolver.target, '--open'].map(quote).join(' ') + '\n';
    const written = await step(async () => {
      let current = null;
      try { current = await readFile(script, 'utf8'); } catch { /* absent */ }
      if (current === body) return { action: 'current' };
      await writeFile(script, body, { mode: 0o700 });
      return { action: current === null ? 'created' : 'repaired' };
    });
    if (written) evidence.shortcuts.push({ location: home, ...written });
  }
  return evidence;
}
