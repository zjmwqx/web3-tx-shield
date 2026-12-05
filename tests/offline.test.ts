import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
const root='packages/chrome-extension/';
const read=(p:string)=>readFileSync(root+p,'utf8');
const manifest=JSON.parse(read('manifest.json'));
it('uses MV3 and only storage permission',()=>expect(manifest).toMatchObject({manifest_version:3,permissions:['storage'],action:{default_popup:'popup.html'}}));
it('requests no host or optional permissions',()=>{for(const k of ['host_permissions','optional_permissions','optional_host_permissions','content_scripts','externally_connectable','background']) expect(manifest[k]).toBeUndefined();});
it('ships the strict offline CSP',()=>expect(manifest.content_security_policy.extension_pages).toBe("default-src 'self'; connect-src 'none'; script-src 'self'; style-src 'self'; object-src 'none'"));
it('bundles no network APIs, wallet provider, or dynamic code execution',async()=>{
  const b=await build({entryPoints:[root+'src/popup.ts'],bundle:true,write:false});
  expect(b.outputFiles[0].text).not.toMatch(/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|RTCPeerConnection|WebTransport|eval|Function)\s*\(|window\.(?:ethereum|solana)\b|\.storage\.sync\b/);
});
it('loads only packaged HTML and CSS resources',()=>{
  expect(read('popup.html')).not.toMatch(/(?:src|href)=["'](?:https?:|\/\/|data:)|\son\w+=/i);
  expect(read('popup.css')).not.toMatch(/@import|url\(/i);
});
it.each([16,32,48,128])('includes native %i px PNG icon',size=>{
  const icon=readFileSync(root+manifest.icons[size]);expect(icon.subarray(1,4).toString()).toBe('PNG');expect(icon.readUInt32BE(16)).toBe(size);expect(icon.readUInt32BE(20)).toBe(size);
});
