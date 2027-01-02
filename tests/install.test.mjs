import test from 'node:test';
import assert from 'node:assert/strict';
import { createInstaller,validateRelease } from '../src/qtr-update.mjs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// The fixture release must sort newer than the real package or the installer
// refuses it as a downgrade before the behavior under test. Deriving from
// package.json keeps this true across releases.
const parts=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version.split('.').map(Number);
const version=[parts[0],parts[1]+1,0].join('.');
const older=[parts[0],parts[1],0].join('.'), newer=[parts[0],parts[1]+2,0].join('.');
const meta={name:'quittary',version,dist:{tarball:`https://registry.npmjs.org/quittary/-/quittary-${version}.tgz`,integrity:'sha512-'+createHash('sha512').update('ok').digest('base64'),attestations:{url:`https://registry.npmjs.org/-/npm/v1/attestations/quittary@${version}`}}};
test('only the offered stable release at the exact registry URL can install',()=>{
  assert.equal(validateRelease(meta,version,older),meta.dist);
  for(const bad of [newer,'../'+version,version+'-beta']) assert.throws(()=>validateRelease(meta,bad));
  assert.throws(()=>validateRelease(meta,version,newer));
  assert.throws(()=>validateRelease({...meta,dist:{...meta.dist,tarball:'https://example.org/other'}},version));
});
test('a mismatched download or withdrawn owner permission never reaches extraction',async()=>{
  const home=join(tmpdir(),'qtr-unused-home'),desktop=join(tmpdir(),'qtr-unused-desktop');
  for(const content of ['bad','ok']) {
    let called=false,auth=0;
    const install=createInstaller({home,desktop,get:async url=>Buffer.from(url.endsWith('/latest')?JSON.stringify(meta):content),unpack:async()=>{called=true;}});
    await assert.rejects(install({version,authorize(){if(++auth===2)throw Error('revoked');}}));
    assert.equal(called,false);assert.equal(auth,content==='ok'?2:1);
  }
});
