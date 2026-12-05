import { Inspection, list, record, uint } from './risk.js';

const SYSTEM = '11111111111111111111111111111111';
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN22 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function bytes58(s: string): Uint8Array {
  if (!s.length || s.length>1800) throw Error('Invalid base58 length.');
  let value = 0n;
  for (const c of s) {
    const n = alphabet.indexOf(c);
    if (n < 0) throw Error('Invalid base58 digit.');
    value = value*58n+BigInt(n);
  }
  const bytes: number[] = [];
  while (value) { bytes.push(Number(value & 255n)); value >>= 8n; }
  for (const c of s) { if(c!=='1') break; bytes.push(0); }
  return Uint8Array.from(bytes.reverse());
}
function key58(bytes: Uint8Array) {
  let n = 0n, leading = '', out = '';
  for (const b of bytes) n = n*256n+BigInt(b);
  for (const b of bytes) { if (b) break; leading+='1'; }
  while (n) { out=alphabet[Number(n%58n)]+out; n/=58n; }
  return leading+out;
}
function account(v: unknown): string {
  const s = typeof v === 'string' ? v : record(v).pubkey;
  if (typeof s !== 'string' || s.length>44 || bytes58(s).length!==32) throw Error('Expected a Solana public key.');
  return s;
}
function programFamily(id: unknown, name: unknown) {
  if (id !== undefined) return id === SYSTEM ? 'system' : id === TOKEN || id === TOKEN22 ? 'token' : '';
  return name === 'system' ? 'system' : ['spl-token','spl-token-2022'].includes(String(name)) ? 'token' : '';
}
type Parsed = {type: string; info: Record<string, unknown>};
function wire(ix: Record<string,unknown>, family: string, keys: string[]): Parsed {
  const raw = ix.data;
  if (typeof raw !== 'string') throw Error('Expected base58 instruction data.');
  const b = bytes58(raw), view = new DataView(b.buffer);
  const accounts = list(ix.accounts).map(a=>typeof a === 'number' ? account(keys[a]) : account(a));
  const op = family==='system' ? view.getUint32(0,true) : b[0];
  if (family==='system') {
    if (op===1 && b.length===36) return {type:'assign',info:{account:accounts[0],owner:key58(b.slice(4))}};
    if (op===2 && b.length===12) return {type:'transfer',info:{destination:accounts[1],amount:String(view.getBigUint64(4,true))}};
  } else {
    if ((op===4 && b.length===9) || (op===13 && b.length===10))
      return {type:op===4?'approve':'approveChecked',info:{source:accounts[0],delegate:accounts[op===4 ? 1 : 2],amount:String(view.getBigUint64(1,true))}};
    if (op===6 && ((b[2]===1 && b.length===35) || (b[2]===0 && b.length===3)))
      return {type:'setAuthority',info:{account:accounts[0],authorityType:['mintTokens','freezeAccount','accountOwner','closeAccount'][b[1]] ?? String(b[1]),newAuthority:b[2] ? key58(b.slice(3)) : null}};
    if ((op===3 && b.length===9) || (op===12 && b.length===10))
      return {type:'transfer',info:{destination:accounts[op===3 ? 1 : 2],amount:String(view.getBigUint64(1,true))}};
  }
  return {type:'unknown',info:{}};
}
export function decodeSolana(root: Record<string,unknown>, r: Inspection) {
  r.format = 'Solana'; r.action='Solana instructions';
  const body=record(root.result ?? root);
  const tx=record(body.transaction ?? body), message=record(tx.message ?? tx);
  let keys = list(message.accountKeys ?? message.staticAccountKeys ?? []).map(account);
  const meta = record(body.meta ?? {});
  if (meta.loadedAddresses && !(Array.isArray(message.accountKeys) && message.accountKeys.some(k=>k?.source === 'lookupTable'))) {
    const loaded = record(meta.loadedAddresses);
    keys = keys.concat(list(loaded.writable).map(account),list(loaded.readonly).map(account));
  }
  const instructions = [...list(message.instructions ?? message.compiledInstructions ?? [message])];
  for (const group of list(meta.innerInstructions ?? [])) instructions.push(...list(record(group).instructions));
  if (!instructions.length || instructions.length>256) throw Error('Expected 1–256 instructions.');
  let transfers = 0;
  r.decoded.instructions = String(instructions.length);
  for (const [index,raw] of instructions.entries()) {
    try {
      const ix = record(raw);
      const id = ix.programIdIndex !== undefined ? account(keys[Number(uint(ix.programIdIndex,8))]) : ix.programId;
      const family = programFamily(id,ix.program);
      if (!family) {r.incomplete('At least one program is unknown.'); continue;}
      const parsed = ix.parsed ? record(ix.parsed) : ix.type ? ix : wire(ix,family,keys);
      const type=String(parsed.type).toLowerCase(), info=record(parsed.info ?? {});
      const prefix = instructions.length===1 ? '' : 'ix '+(index+1)+' ';
      const put=(field:string,value:string)=>{r.decoded[prefix+field]=value;};
      put('instruction',String(parsed.type));
      put('program',String(id ?? ix.program));
      for (const key of ['source','account','mint','authority']) {
        if (info[key] !== undefined) put(key,account(info[key]));
      }
      if (family==='token' && ['approve','approvechecked'].includes(type)) {
        put('delegate',account(info.delegate));
        put('amount',String(uint(info.amount ?? record(info.tokenAmount).amount,64)));
        r.flag('SOL.DELEGATE',78,'Assigns a delegate that can spend from the token account.', 'Confirm the delegate, source token account and raw allowance.');
      } else if (family==='token' && type==='setauthority') {
        if (typeof info.authorityType !== 'string' || !info.authorityType) throw Error('Missing authority type.');
        const authority=info.authorityType;
        put('authorityType',authority);
        if (info.newAuthority === null) {
          put('newAuthority','None');
          r.flag('SOL.REVOKE',70,'Permanently removes an authority from the account.', 'Confirm which authority you intend to remove.');
        } else {
          put('newAuthority',account(info.newAuthority));
          const ownership=['accountowner','closeaccount'].includes(authority.toLowerCase());
          r.flag(ownership ? 'SOL.OWNER' : 'SOL.AUTHORITY',ownership ? 98 : 78,
            'Transfers the '+authority+' authority to another key.', 'Compare the new authority with the intended controller.');
        }
      } else if (family==='system' && type==='assign') {
        put('owner',account(info.owner));
        r.flag('SOL.ASSIGN',96,'Reassigns the account to a new owner program.', 'Verify the program ID that will control the account.');
      } else if (type==='transfer' || (family==='token' && type==='transferchecked')) {
        transfers++; put('destination',account(info.destination));
        put('amount',String(uint(info.lamports ?? info.amount ?? record(info.tokenAmount).amount,64)));
        r.flag('SOL.TRANSFER',20,'Moves funds to the listed destination.', 'Verify the destination, units and total debited.');
      } else r.incomplete('At least one instruction has no local decoding rule.');
    } catch (err) {r.incomplete(err instanceof Error ? err.message : 'Incomplete instruction.');}
  }
  if (transfers>1) r.flag('SOL.BUNDLE',88,'This bundle contains '+transfers+' transfers. A single signature can move multiple balances.', 'Review each debit and destination together.');
  r.summary = 'Inspected '+instructions.length+' Solana instruction'+(instructions.length===1 ? '.' : 's.');
}
