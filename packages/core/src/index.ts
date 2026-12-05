import { decodeEvm } from './evm.js';
import { decodeTyped } from './typed.js';
import { decodeSolana } from './solana.js';
import { Inspection, record, type Options, type Report } from './risk.js';
export * from './risk.js';
export * from './audit.js';
export * from './license.js';

export const INPUT_LIMIT = 131072;
export function analyze(input: string, options: Options = {}): Report {
  const r = new Inspection(options);
  try {
    if (input.length > INPUT_LIMIT) throw Error('Payload exceeds the 128 KiB character limit.');
    const s = input.trim();
    if (/^0x/i.test(s)) decodeEvm(s,r);
    else {
      let value: unknown;
      try {value = JSON.parse(s);} catch {throw Error('Enter EVM hex or a complete JSON payload.');}
      const obj = Array.isArray(value) ? {instructions:value} : record(value);
      if ('primaryType' in obj || 'domain' in obj || obj.method === 'eth_signTypedData_v4') decodeTyped(obj,r);
      else if ('result' in obj && obj.result && typeof obj.result === 'object' && 'transaction' in obj.result) decodeSolana(obj,r);
      else if (['transaction','instructions','message','program','programId','compiledInstructions'].some(k=>k in obj)) decodeSolana(obj,r);
      else r.incomplete('This JSON format has no local decoding rule.');
    }
  } catch (err) {
    r.incomplete(err instanceof Error ? err.message : 'Could not decode the input.');
  }
  return r.finish();
}
export function analyzeBatch(input: string, options: Options = {}): Report[] {
  if (input.length > INPUT_LIMIT * 4) throw Error('Batch exceeds 512 KiB.');
  let items: unknown;
  try {items = JSON.parse(input);} catch {throw Error('Enter a JSON array of hex strings or payload objects.');}
  if (!Array.isArray(items) || !items.length || items.length>50) throw Error('Enter 1–50 payloads in a JSON array.');
  const now = options.now ?? Math.floor(Date.now()/1000);
  return items.map(item=>analyze(typeof item === 'string' ? item : JSON.stringify(item),{...options,now}));
}
