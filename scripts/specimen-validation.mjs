// Cross-validation: the ported qtr-orchestrate classifiers vs real harness
// specimens. Interpretation notes established by reading driver logs:
//   - the harness archives prose-species AND tail-void deaths under the shared
//     '.proseN' counter (unified retry loop), so a .prose archive concords with
//     either a *-prose classification or tail-void
//   - 'void' is evidence doctrine: read-only sessions are voids; the classifier
//     needs the harness's evidence tool list to reproduce this
//   - sessions in ACCEPTED runs are never classified in production (acceptance
//     precedes classification in supervise), so claim-narration in closing
//     sessions is expected to trip detectors harmlessly - it is not a false
//     positive in the doctrinal sense
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classifySession } from '../src/qtr-orchestrate.mjs';

const LAB = process.argv[2] || process.env.CORE04_LAB_STATE;
if (!LAB) {
  console.error('usage: node scripts/specimen-validation.mjs <lab-state-dir>  (or set CORE04_LAB_STATE)');
  process.exit(2);
}
const TOOL_NAMES = ['core04verify_claim_delivery', 'core04verify_write_file', 'core04verify_read_file', 'core04verify_run_tests', 'core04verify_digest_file'];
const EVIDENCE = ['write_file', 'run_tests', 'digest_file', 'claim_delivery'];
const SERIES = ['series-package-1', 'series-actionfb-1', 'series-exactref-1', 'series-package-2'];

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const opts = { toolNames: TOOL_NAMES, evidenceTools: EVIDENCE };
const tally = { proseArchives: { concordant: 0, discordant: [] }, voidArchives: { concordant: 0, discordant: [] }, terrArchives: { concordant: 0, discordant: [] } };
const speciesCounts = {};

for (const series of SERIES) {
  for (const file of walk(join(LAB, series))) {
    const name = file.replace(/\\/g, '/');
    const short = `${series.replace('series-', '')}/${name.split('/').slice(-2).join('/')}`;
    const cls = classifySession(file, opts);
    const sp = cls ? cls.species : 'null';
    if (/\.(prose|void|terr)\d+\.jsonl$/.test(name)) speciesCounts[sp] = (speciesCounts[sp] || 0) + 1;
    if (/\.prose\d+\.jsonl$/.test(name)) {
      // unified-loop archives: prose species or tail-void both concord
      if (sp.endsWith('prose') || sp === 'tail-void') tally.proseArchives.concordant++;
      else tally.proseArchives.discordant.push({ file: short, got: sp });
    } else if (/\.void\d+\.jsonl$/.test(name)) {
      if (sp === 'void' || sp === 'tail-void') tally.voidArchives.concordant++;
      else tally.voidArchives.discordant.push({ file: short, got: sp });
    } else if (/\.terr\d+\.jsonl$/.test(name)) {
      if (sp === 'transport-death') tally.terrArchives.concordant++;
      else tally.terrArchives.discordant.push({ file: short, got: sp });
    }
  }
}

console.log('CONCORDANCE (archived specimen -> ported classifier)');
console.log(`  prose-loop archives: ${tally.proseArchives.concordant} concordant, ${tally.proseArchives.discordant.length} discordant`);
for (const d of tally.proseArchives.discordant.slice(0, 10)) console.log(`    discordant ${d.file} -> ${d.got}`);
console.log(`  void archives:       ${tally.voidArchives.concordant} concordant, ${tally.voidArchives.discordant.length} discordant`);
for (const d of tally.voidArchives.discordant.slice(0, 10)) console.log(`    discordant ${d.file} -> ${d.got}`);
console.log(`  transport archives:  ${tally.terrArchives.concordant} concordant, ${tally.terrArchives.discordant.length} discordant`);
for (const d of tally.terrArchives.discordant.slice(0, 10)) console.log(`    discordant ${d.file} -> ${d.got}`);
console.log('species distribution across all archived specimens:', JSON.stringify(speciesCounts));
