import {it,expect} from 'vitest';
import {analyze} from '../packages/core/src/index.js';
const sys='11111111111111111111111111111111', owner='SysvarRent111111111111111111111111111111111';
const token='TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const run=(obj:unknown)=>analyze(JSON.stringify(obj));
const parsed=(type:string,info:object,program='spl-token')=>({program,parsed:{type,info}});
const transfer=parsed('transfer',{destination:owner,lamports:200},'system');
function base58(bytes:number[]) {
  let n=BigInt('0x'+Buffer.from(bytes).toString('hex')), tail='';
  const abc='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  while(n) {tail=abc[Number(n%58n)]+tail;n/=58n;}
  return '1'.repeat(bytes.findIndex(v=>v!==0))+tail;
}
it.each(['Approve','approveChecked'])('inspects parsed %s',type=>{
  const info=type==='Approve'?{delegate:owner,amount:42}:{delegate:owner,tokenAmount:{amount:'42'}};
  expect(run(parsed(type,info))).toMatchObject({coverage:'recognized',ruleIds:['SOL.DELEGATE'],decoded:{delegate:owner,amount:'42'}});
});
it.each(['AccountOwner','CloseAccount'])('flags SetAuthority %s as critical',authorityType=>expect(run(parsed('SetAuthority',{authorityType,newAuthority:owner})).riskLevel).toBe('CRITICAL'));
it('identifies mint authority transfers',()=>expect(run(parsed('setAuthority',{authorityType:'mintTokens',newAuthority:owner})).ruleIds).toContain('SOL.AUTHORITY'));
it('distinguishes permanent authority removal',()=>expect(run(parsed('setAuthority',{authorityType:'closeAccount',newAuthority:null})).ruleIds).toContain('SOL.REVOKE'));
it('flags system Assign',()=>expect(run(parsed('Assign',{owner},'system')).ruleIds).toContain('SOL.ASSIGN'));
it('recognizes explicit instruction specs',()=>expect(run({program:'system',type:'assign',info:{owner}}).riskLevel).toBe('CRITICAL'));
it('reviews a multi-transfer bundle',()=>expect(run([transfer,transfer]).ruleIds).toContain('SOL.BUNDLE'));
it('evaluates inner instructions',()=>expect(run({transaction:{message:{instructions:[transfer]}},meta:{innerInstructions:[{index:0,instructions:[transfer]}]}}).ruleIds).toContain('SOL.BUNDLE'));
it('handles one transfer',()=>expect(run({instructions:[transfer]})).toMatchObject({riskLevel:'LOW',decoded:{amount:'200'}}));
it('retains findings beside malformed instructions',()=>expect(run({instructions:[null,parsed('Assign',{owner},'system')]})).toMatchObject({riskLevel:'CRITICAL',coverage:'partial'}));
it('does not trust a program name over a different program id',()=>expect(run({...transfer,programId:owner}).coverage).toBe('partial'));
it('rejects invalid Solana keys',()=>expect(run(parsed('assign',{owner:'not-a-key'},'system')).coverage).toBe('partial'));
it('marks unsupported instruction partial',()=>expect(run(parsed('initializeMint',{})).coverage).toBe('partial'));
it('decodes base58 SPL approve',()=>{
  const data=base58([4,42,0,0,0,0,0,0,0]);
  expect(run({programId:token,accounts:[sys,owner],data})).toMatchObject({decoded:{delegate:owner,amount:'42'},ruleIds:['SOL.DELEGATE']});
});
it('resolves a compiled instruction and loaded address',()=>{
  const data=base58([13,2,0,0,0,0,0,0,0,6]);
  const v={transaction:{message:{accountKeys:[token,sys],instructions:[{programIdIndex:0,accounts:[1,1,2],data}]}},meta:{loadedAddresses:{writable:[owner],readonly:[]}}};
  expect(run(v)).toMatchObject({coverage:'recognized',decoded:{delegate:owner,amount:'2'}});
});
it('reads binary SetAuthority',()=>expect(run({programId:token,accounts:[owner],data:base58([6,2,1,...Array(32).fill(0)])})).toMatchObject({riskLevel:'CRITICAL',decoded:{newAuthority:sys}}));
it('reads binary System assign',()=>expect(run({programId:sys,accounts:[owner],data:base58([1,0,0,0,...Array(32).fill(0)])})).toMatchObject({riskLevel:'CRITICAL',decoded:{owner:sys}}));
it('marks unresolved indexed accounts partial',()=>expect(run({message:{accountKeys:[],instructions:[{programIdIndex:9,accounts:[],data:'1'}]}}).coverage).toBe('partial'));
it('marks invalid base58 partial',()=>expect(run({programId:token,accounts:[],data:'O0'}).coverage).toBe('partial'));
it('marks empty instruction sets partial',()=>expect(run({instructions:[]}).coverage).toBe('partial'));

it('reads a getTransaction RPC result',()=>expect(run({result:{transaction:{message:{instructions:[transfer]}}}}).ruleIds).toContain('SOL.TRANSFER'));
it('reports missing authority type',()=>expect(run(parsed('SetAuthority',{newAuthority:owner})).coverage).toBe('partial'));

