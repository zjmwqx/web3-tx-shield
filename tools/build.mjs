import {build} from 'esbuild';
import {cp, mkdir} from 'node:fs/promises';
import {validateMerchantFile} from './validate-merchant.mjs';
await validateMerchantFile();
const root='packages/chrome-extension/', out=root+'out/';
await mkdir(out,{recursive:true});
for (const file of ['popup.html','popup.css','manifest.json','icons']) await cp(root+file,out+file,{recursive:true});
await cp('PRIVACY.md',out+'PRIVACY.md');
await build({entryPoints:[root+'src/popup.ts'],outfile:out+'popup.js',bundle:true,format:'iife',target:'chrome137',legalComments:'none'});
