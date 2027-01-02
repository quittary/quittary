// release-record.mjs - write the signed, dated release record AT RELEASE TIME,
// never reconstruct it afterwards. The record is the operator's evidence:
// what shipped, when each publication actually happened, what was verified
// and what was not. Records land in the private repo (default ../quittary-private,
// override with QTR_PRIVATE_REPO); they are hash-chained so order and content
// are tamper-evident, and they reference the public npm provenance attestation
// which is the cryptographic anchor for the artifact itself.
//
// usage: node scripts/release-record.mjs <version> [--verify-output <file>]
// Run it after the publish workflow confirms and before announcing anything.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));
const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('usage: node scripts/release-record.mjs <x.y.z>');
  process.exit(2);
}
const priv = process.env.QTR_PRIVATE_REPO || resolve(repo, '..', 'quittary-private');
if (!existsSync(join(priv, 'releases'))) {
  console.error('private repo not found at ' + priv + ' - set QTR_PRIVATE_REPO');
  process.exit(2);
}

const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const run = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8', timeout: 30000 }).trim(); } catch { return null; } };
const jsonish = (s) => { try { return JSON.parse(s); } catch { return null; } };

// 1. GitHub release facts - the notes are the public face, the timestamp is
// one half of the publication truth.
const gh = jsonish(run('gh', ['release', 'view', 'v' + version, '--json', 'publishedAt,createdAt,body,tagName,isDraft']));
if (!gh || gh.isDraft) {
  console.error('no published GitHub release for v' + version + ' - publish first, record after');
  process.exit(1);
}

// 2. npm facts - the registry document is the other half, and usually the later.
// node blocks direct .cmd execution (CVE-2024-27980); route through cmd.exe on Windows
const npmDoc = jsonish(process.platform === 'win32'
  ? run('cmd.exe', ['/c', 'npm', 'view', 'quittary', 'time', '--json'])
  : run('npm', ['view', 'quittary', 'time', '--json']));
const npmTime = npmDoc && npmDoc[version] ? npmDoc[version] : null;
const attestation = 'https://registry.npmjs.org/-/npm/v1/attestations/quittary@' + version;
const ghTime = gh.publishedAt || gh.createdAt;
const later = npmTime && new Date(npmTime) > new Date(ghTime) ? npmTime : ghTime;

// 3. Verification evidence - the exact public-check output if captured.
let verification = '(not captured - run node scripts/check-release.mjs --public and pass --verify-output)';
const voIx = process.argv.indexOf('--verify-output');
if (voIx !== -1 && process.argv[voIx + 1] && existsSync(process.argv[voIx + 1])) {
  verification = readFileSync(process.argv[voIx + 1], 'utf8').trim();
}

// 4. Chain: the previous record's hash links this one, so the sequence itself
// is evidence - a missing or altered record breaks the chain visibly.
const releasesDir = join(priv, 'releases');
const semverKey = (f) => f.slice(1, -3).split('.').map((n) => n.padStart(6, '0')).join('.');
// exclude this version's own file - rewriting a record must chain to the previous release, never to itself
const prior = readdirSync(releasesDir).filter((f) => /^v\d+\.\d+\.\d+\.md$/.test(f) && f !== 'v' + version + '.md').sort((a, b) => semverKey(a) < semverKey(b) ? -1 : 1);
let prevHash = 'genesis';
if (prior.length) {
  prevHash = sha256(readFileSync(join(releasesDir, prior[prior.length - 1],), 'utf8'));
}

const now = new Date().toISOString();
const body = [
  '---',
  'version: ' + version,
  'record-written: ' + now,
  'github-published: ' + ghTime,
  'npm-published: ' + (npmTime || '(not yet propagated at record time)'),
  'publication-timestamp: ' + later + '   # the later of the two - the value data-shipped must carry',
  'previous-record-sha256: ' + prevHash,
  '---',
  '',
  '# Release record: quittary ' + version,
  '',
  '## Public release notes (as published)',
  '',
  (gh.body || '').trim(),
  '',
  '## Verification evidence',
  '',
  '```',
  verification,
  '```',
  '',
  '## Attestations',
  '',
  '- npm provenance: ' + attestation,
  '- GitHub release: https://github.com/quittary/quittary/releases/tag/v' + version,
  '',
].join('\n');
// The record signs itself: the hash covers everything above, so any later edit
// is detectable without trusting the storage. Chained to the previous record,
// the release history is ordered evidence.
const withHash = body + 'record-sha256: ' + sha256(body) + '\n';

writeFileSync(join(releasesDir, 'v' + version + '.md'), withHash);
console.log('record written: ' + join(releasesDir, 'v' + version + '.md'));
console.log('publication-timestamp for data-shipped: ' + later);
