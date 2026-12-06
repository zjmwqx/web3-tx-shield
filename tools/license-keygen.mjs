import {createPrivateKey, createPublicKey, generateKeyPairSync, randomUUID, sign} from 'node:crypto';
import {publicKey as releaseTrust} from '../packages/core/src/trust.ts';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {spawnSync} from 'node:child_process';

function protect(operation, bytes) {
  const script = '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; '+
    '$data=[Convert]::FromBase64String([Console]::In.ReadToEnd()); '+
    '$r=[Security.Cryptography.ProtectedData]::'+operation+'($data,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); '+
    '[Console]::Write([Convert]::ToBase64String($r))';
  const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{
    input:bytes.toString('base64'),encoding:'utf8',windowsHide:true});
  if (p.status!==0) throw Error('Windows CurrentUser DPAPI operation failed.');
  return Buffer.from(p.stdout,'base64');
}
try {
  const {positionals:[command],values:o}=parseArgs({allowPositionals:true, options:{
    dir:{type:'string'},private:{type:'string'},channel:{type:'string'},expires:{type:'string'},out:{type:'string'}}});
  if (command==='init' && o.dir) {
    const {privateKey,publicKey}=generateKeyPairSync('ed25519');
    const encrypted=protect('Protect',privateKey.export({type:'pkcs8',format:'der'}));
    mkdirSync(o.dir,{recursive:true});
    writeFileSync(join(o.dir,'signer.dpapi'),encrypted,{flag:'wx',mode:0o600});
    const spki=publicKey.export({type:'spki',format:'der'}).toString('base64url');
    writeFileSync(join(o.dir,'trust.ts'),'export const publicKey = '+JSON.stringify(spki)+';\n',{flag:'wx'});
    console.log('Created protected signer and public trust.ts.');
  } else if (['check','issue','backup'].includes(command) && o.private) {
    const key=o.private.endsWith('.dpapi') ?
      createPrivateKey({key:protect('Unprotect',readFileSync(o.private)),format:'der',type:'pkcs8'}) :
      createPrivateKey({key:readFileSync(o.private),passphrase:process.env.WTS_BACKUP_PASSPHRASE});
    if (key.asymmetricKeyType!=='ed25519') throw Error('Expected Ed25519 signing key.');
    if(command==='check') {
      const spki=createPublicKey(key).export({type:'spki',format:'der'}).toString('base64url');
      if (spki !== releaseTrust) throw Error('Signer does not match the release trust key.');
      console.log('Signer matches release trust (Ed25519).');
    } else if(command==='backup') {
      const passphrase=process.env.WTS_BACKUP_PASSPHRASE;
      if(!o.out || !passphrase || passphrase.length<16) throw Error('Set WTS_BACKUP_PASSPHRASE (16+ characters) and --out.');
      writeFileSync(o.out,key.export({type:'pkcs8',format:'pem',cipher:'aes-256-cbc',passphrase}),{flag:'wx',mode:0o600});
    } else {
      if (!['paddle','usdc','paypal'].includes(o.channel)) throw Error('Use --channel paypal, usdc or paddle.');
      if (!o.out) throw Error('Use --out FILE to deliver a license privately.');
      const iat=Math.floor(Date.now()/1000);
      const claims={v:1,aud:'web3-tx-shield',tier:'pro',id:randomUUID(),channel:o.channel,iat};
      if (o.expires) {
        claims.exp=Math.floor(Date.parse(o.expires)/1000);
        if(!Number.isSafeInteger(claims.exp) || claims.exp<=iat) throw Error('Choose a future expiry.');
      }
      const segment=Buffer.from(JSON.stringify(claims)).toString('base64url');
      const license='WTS-PRO-'+segment+'.'+sign(null,Buffer.from(segment,'ascii'),key).toString('base64url');
      writeFileSync(o.out,license+'\n',{flag:'wx',mode:0o600});
      console.log('Wrote one license to the requested file.');
    }
  } else throw Error('Use check --private FILE | issue --private FILE --channel paypal|usdc|paddle --out FILE [--expires ISO] | backup --private FILE --out PEM | init --dir DIR');
} catch (e) {console.error(e.message);process.exitCode=1;}
