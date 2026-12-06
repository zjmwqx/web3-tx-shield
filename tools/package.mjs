import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {zipSync,unzipSync} from 'fflate';
import assert from 'node:assert/strict';

const root='packages/chrome-extension/out/';
const manifest=JSON.parse(await readFile(root+'manifest.json','utf8'));
const entries={};
for (const path of ['manifest.json','popup.html','popup.css','popup.js','PRIVACY.md',...Object.values(manifest.icons)].sort())
  entries[path]=await readFile(root+path);
const name='web3-tx-shield-chrome-v'+manifest.version+'.zip';
await mkdir('dist',{recursive:true});
await writeFile('dist/'+name,zipSync(entries,{level:9,mtime:new Date(2000,0,1)}));
const zip=await readFile('dist/'+name), actual=unzipSync(zip);
assert.deepEqual(Object.keys(actual).sort(),Object.keys(entries).sort());
for(const [key,bytes] of Object.entries(actual)) assert.deepEqual(Buffer.from(bytes),entries[key]);
const sum=createHash('sha256').update(zip).digest('hex')+'  '+name+'\n';
const sumsFile='dist/SHA256SUMS.txt';
const existing=await readFile(sumsFile,'utf8').catch(error=>{
  if (error.code==='ENOENT') return '';
  throw error;
});
const otherReleases=existing.split(/\r?\n/).filter(line=>line && !line.endsWith('  '+name));
await writeFile(sumsFile,[...otherReleases,sum.trimEnd()].join('\n')+'\n');
await writeFile('dist/'+name+'.sha256',sum);
console.log(sum.trim());
