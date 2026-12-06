import { publicKey } from './trust.js';

function unpack(segment: string) {
  const binary = atob(segment.replace(/-/g,'+').replace(/_/g,'/'));
  const canonical = btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  if (canonical !== segment) throw Error('Invalid encoding.');
  return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
export interface License { id: string; channel: 'paddle'|'usdc'|'paypal'; exp?: number }
export async function verifyLicense(token: string, spki = publicKey, now = Math.floor(Date.now()/1000)): Promise<License|null> {
  try {
    if (typeof token !== 'string' || token.length>4096) return null;
    const match = /^WTS-PRO-([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{86})$/.exec(token.trim());
    if (!match) return null;
    const key = await crypto.subtle.importKey('spki',unpack(spki),'Ed25519',false,['verify']);
    if (!await crypto.subtle.verify('Ed25519',key,unpack(match[2]),new TextEncoder().encode(match[1]))) return null;
    const c = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(unpack(match[1])));
    if (c.v !== 1 || c.aud !== 'web3-tx-shield' || c.tier !== 'pro' || !['paddle','usdc','paypal'].includes(c.channel) ||
      typeof c.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(c.id) || !Number.isSafeInteger(c.iat) || c.iat<0 || c.iat>now ||
      (c.exp !== undefined && (!Number.isSafeInteger(c.exp) || c.exp<=now))) return null;
    return {id:c.id,channel:c.channel,...(c.exp === undefined ? {} : {exp:c.exp})};
  } catch {return null;}
}
