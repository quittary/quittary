import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, lstat, readFile, readdir, writeFile, realpath, rm } from 'node:fs/promises';
import { homedir, devNull } from 'node:os';
import { dirname, join, relative, isAbsolute, sep, resolve } from 'node:path';
import { promisify } from 'node:util';
import { ensureLaunchpad } from './qtr-launchpad.mjs';

const run = promisify(execFile);
const current = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const registry = 'https://registry.npmjs.org/quittary';
const check = condition => { if (!condition) throw new Error('Update verification failed'); };
const digest = bytes => createHash('sha512').update(bytes).digest('base64');
const inside = (base, path) => { const r = relative(base, path); return !isAbsolute(r) && r !== '..' && !r.startsWith('..' + sep); };

export function validateRelease(meta, version, installed = current) {
  check(typeof version === 'string' && /^(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2}$/.test(version));
  const parts = installed.split('.').map(Number);
  const diff = version.split('.').map((v,i) => Number(v) - parts[i]).find(n => n !== 0);
  check(diff === undefined || diff > 0);
  check(meta.name === 'quittary' && meta.version === version && meta.dist?.tarball === `${registry}/-/quittary-${version}.tgz`);
  check(/^sha512-[A-Za-z0-9+/]{86}==$/.test(meta.dist.integrity) && meta.dist.attestations?.url?.startsWith('https://registry.npmjs.org/'));
  return meta.dist;
}

async function download(url, max) {
  const res = await fetch(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000) });
  check(res.ok && Number(res.headers.get('content-length')) <= max);
  const chunks = []; let size = 0;
  for await (const buf of res.body) { size += buf.length; check(size <= max); chunks.push(buf); }
  return Buffer.concat(chunks);
}

// Never follow links out of the workspace or replace an existing backup.
async function snapshot(source, dest, hashes, prefix = '') {
  check((await lstat(source)).isDirectory());
  if (dest) await mkdir(dest, { mode: 0o700 });
  for (const entry of (await readdir(source)).sort()) {
    const path = join(source, entry), out = dest && join(dest, entry), key = join(prefix, entry);
    const st = await lstat(path);
    if (st.isDirectory()) await snapshot(path, out, hashes, key);
    else {
      check(st.isFile() && st.size <= 128 * 1024 * 1024);
      const data = await readFile(path);
      hashes.push([key, digest(data)]);
      if (out) await writeFile(out, data, { flag: 'wx', mode: 0o600 });
    }
  }
}

async function backup(root, dest) {
  const manifest = async (source, output) => {
    const hashes = [];
    for (const name of ['state', 'metrics']) {
      if (name === 'metrics' && !existsSync(join(source,name))) continue;
      await snapshot(join(source,name), output && join(output,name), hashes, name);
    }
    return JSON.stringify(hashes);
  };
  for (const name of ['tree.json','registry.json']) check((await lstat(join(root,'state',name))).isFile());
  await mkdir(dest, { mode: 0o700 });
  const expected = await manifest(root,dest);
  check(expected === await manifest(dest) && expected === await manifest(root));
}

async function installPackage(dir, tarball) {
  const bin = dirname(process.execPath);
  const npm = [
    join(bin,'node_modules/npm/bin/npm-cli.js'),
    resolve(bin,'../lib/node_modules/npm/bin/npm-cli.js'),
    resolve(bin,'../share/nodejs/npm/bin/npm-cli.js'),
  ].find(existsSync);
  check(npm);
  const archive = join(dir, 'quittary.tgz');
  await writeFile(archive,tarball,{ flag:'wx',mode:0o600 });
  const env = {
    PATH: bin,
    HOME: dir,
    USERPROFILE: dir,
    npm_config_cache: join(dir,'cache'),
    npm_config_userconfig: devNull,
    npm_config_globalconfig: join(dir,'empty.npmrc'),
  };
  if (process.platform === 'win32') {
    Object.assign(env, { SystemRoot:process.env.SystemRoot, APPDATA:dir, LOCALAPPDATA:dir, TEMP:dir, TMP:dir });
  }
  const args = [
    npm, 'install', '--prefix', dir,
    '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--no-save', '--no-bin-links', '--update-notifier=false',
    archive,
  ];
  await run(process.execPath, args, {cwd:dir, windowsHide:true, timeout:90000, env});
  return join(dir,'node_modules','quittary');
}


export function createInstaller({ home = homedir(), get = download, unpack = installPackage, desktop = null } = {}) {
  let busy = false;
  return async ({root, port, version, authorize}) => {
    check(!busy); busy = true;
    let dir;
    try {
      authorize();
      const dist = validateRelease(JSON.parse((await get(registry+'/latest', 256*1024)).toString('utf8')),version);
      const bytes = await get(dist.tarball, 16*1024*1024);
      check('sha512-'+digest(bytes) === dist.integrity);
      authorize();
      const workspace = await realpath(root);
      let base = await realpath(home);
      for (const part of ['.quittary','installations']) {
        base = join(base,part);
        check(!inside(workspace,base));
        if (!existsSync(base)) await mkdir(base,{mode:0o700});
        check((await lstat(base)).isDirectory() && await realpath(base) === base);
      }
      dir = await mkdtemp(join(base,version+'-'));
      const pkg = await unpack(dir,bytes);
      const info = JSON.parse(await readFile(join(pkg,'package.json'),'utf8'));
      check(info.name === 'quittary' && info.version === version);
      for (const file of ['qtr.mjs','src/qtr-serve.mjs','src/qtr-dash-workspace.mjs']) check((await lstat(join(pkg,file))).isFile());
      authorize();
      const state = join(workspace,'state');
      check((await lstat(state)).isDirectory() && await realpath(state) === state);
      const saved = join(dir,'backup');
      check(!inside(workspace,saved));
      await backup(workspace,saved);
      authorize();
      // The launchpad is the launch answer now: one constant `Quittary.lnk`
      // at the version-agnostic resolver, created or repaired at every
      // install - instead of a per-update versioned shortcut that pinned the
      // user's habit-click to whatever they first launched. A custom home
      // (tests) must never reach the personal desktop or start menu: both
      // redirect into the throwaway install dir. Launchpad failure must not
      // strand an otherwise-verified install - it is repair machinery, and
      // the next serve start runs it again.
      const cli = join(pkg,'qtr.mjs');
      const custom = home !== homedir();
      let pad = null;
      try {
        pad = await ensureLaunchpad({
          home: join(home, '.quittary'),
          workspace,
          desktop: desktop ?? (custom ? dir : null),
          startMenu: custom ? dir : null,
        });
      } catch { /* the launchpad self-heals at the next opportunity */ }
      return {version, launcher:pad?.resolver?.target ?? null, backup:saved, cli, launchpad:pad};
    } catch (err) {
      if (dir) await rm(dir,{recursive:true,force:true}).catch(()=>{});
      throw err;
    } finally {busy=false;}
  };
}
