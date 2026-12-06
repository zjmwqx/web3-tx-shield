import {it,expect} from 'vitest';
import {generateKeyPairSync,sign} from 'node:crypto';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {verifyLicense} from '../packages/core/src/license.js';
const pair=generateKeyPairSync('ed25519');
const spki=pair.publicKey.export({format:'der',type:'spki'}).toString('base64url');
const base={v:1,aud:'web3-tx-shield',tier:'pro',id:'test-01',iat:1000,channel:'paddle'};
function issue(claims:object) {
  const payload=Buffer.from(JSON.stringify(claims)).toString('base64url');
  return 'WTS-PRO-'+payload+'.'+sign(null,Buffer.from(payload),pair.privateKey).toString('base64url');
}
const key=issue(base);
it.each(['usdc','paddle','paypal'])('accepts a lifetime %s license',async channel=>
  expect(await verifyLicense(issue({...base,channel}),spki,2000)).toEqual({id:base.id,channel}));
it('rejects tampered payload',async()=>{
  const other=issue({...base,id:'another'}).split('.')[0]+'.'+key.split('.')[1];expect(await verifyLicense(other,spki,2000)).toBeNull();
});
it('rejects tampered signature',async()=>{
  const [payload,sig]=key.split('.');expect(await verifyLicense(payload+'.'+(sig[0]==='A'?'B':'A')+sig.slice(1),spki,2000)).toBeNull();
});
it('rejects alternate encoding of the same signature',async()=>{
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const alias=key.slice(0,-1)+alphabet[alphabet.indexOf(key.slice(-1))+1];expect(await verifyLicense(alias,spki,2000)).toBeNull();
});
it.each([{tier:'free'},{aud:'another-product'},{iat:2001},{exp:1999},{exp:2000},{exp:'2100'},{channel:'card'},{v:2},{id:null}])('rejects invalid signed claims %j',async overrides=>expect(await verifyLicense(issue({...base,...overrides}),spki,2000)).toBeNull());
it('accepts unexpired license',async()=>expect(await verifyLicense(issue({...base,exp:2001}),spki,2000)).toMatchObject({exp:2001}));
it('rejects keys signed by another operator',async()=>expect(await verifyLicense(key)).toBeNull());
it('rejects malformed token',async()=>expect(await verifyLicense('WTS-PRO-_.?',spki,2000)).toBeNull());
it.each(['usdc','paypal','paddle'])('verifies private file delivery by the CLI for %s',async(channel)=>{
  const dir=mkdtempSync(join(process.cwd(),'wts-license-test-'));
  try {
    const path=join(dir,'test.pem');writeFileSync(path,pair.privateKey.export({type:'pkcs8',format:'pem'}));
    const delivery=join(dir,'delivery.txt');
    const args=['tools/license-keygen.mjs','issue','--private',path,'--channel',channel,'--out',delivery];
    const output=execFileSync(process.execPath,args,{encoding:'utf8'});
    expect(output.includes('WTS-PRO-')).toBe(false);
    const token=readFileSync(delivery,'utf8').trim();
    expect(await verifyLicense(token,spki)).toMatchObject({channel});
    expect(()=>execFileSync(process.execPath,args,{stdio:'ignore'})).toThrow();
    expect(readFileSync(delivery,'utf8').trim()===token).toBe(true);
    expect(()=>execFileSync(process.execPath,['tools/license-keygen.mjs','check','--private',path],{stdio:'ignore'})).toThrow();
  } finally {rmSync(dir,{recursive:true,force:true});}
});
