import {it,expect} from 'vitest';
import {analyze,MAX160,PERMIT2} from '../packages/core/src/index.js';
import {samples} from '../packages/chrome-extension/src/samples.js';
import {a,b,c,options,NOW,permit,types} from './helpers.js';
const run=(value:unknown,opts={})=>analyze(JSON.stringify(value),{...options,...opts});
function p2(batch=false) {
  const detail={token:a,amount:'12',expiration:NOW+50,nonce:0};
  const primaryType=batch?'PermitBatch':'PermitSingle';
  return {primaryType,domain:{name:'Permit2',chainId:1,verifyingContract:PERMIT2},
    types:{EIP712Domain:permit().types.EIP712Domain,[primaryType]:types('details:PermitDetails'+(batch?'[]':'')+' spender:address sigDeadline:uint256'),PermitDetails:types('token:address amount:uint160 expiration:uint48 nonce:uint48')},
    message:{spender:c,sigDeadline:NOW+300,details:batch?[detail,{...detail,amount:String(MAX160)}]:detail}};
}
const order=()=>JSON.parse(samples[2].payload);
it('inspects canonical typed Permit',()=>expect(run(permit())).toMatchObject({coverage:'recognized',decoded:{verifyingContract:a,spender:b,amount:'123'}}));
it('unwraps the JSON-RPC serialized data parameter',()=>expect(run({method:'eth_signTypedData_v4',params:[a,JSON.stringify(permit())]}).decoded.signer).toBe(a));
it('unwraps object-form data parameter',()=>expect(run({method:'eth_signTypedData_v4',params:[a,permit()]}).action).toBe('Permit'));
it('flags externally expected verifier mismatch',()=>expect(run(permit(),{expectedVerifier:c}).ruleIds).toContain('DOMAIN.MISMATCH'));
it('accepts expected verifier',()=>expect(run(permit(),{expectedVerifier:a}).ruleIds).not.toContain('DOMAIN.MISMATCH'));
it('applies custom deadline window',()=>{const p=permit();p.message.deadline=NOW+86401;expect(run(p,{deadlineDays:1}).ruleIds).toContain('TIME.LONG');});
it('rejects unsafe JSON integers',()=>{const p=permit();expect(run({...p,message:{...p.message,value:1e21}}).coverage).toBe('partial');});
it('ignores unrecognized signature fields as evidence of safety',()=>{const p=permit();p.types.Permit=[];expect(run(p).coverage).toBe('partial');});
it('reports missing domain verifier',()=>expect(run({...permit(),domain:{}}).coverage).toBe('partial'));
it('reads PermitSingle token, expiry and nonce',()=>expect(run(p2())).toMatchObject({coverage:'recognized',decoded:{token:a,expiration:String(NOW+50),nonce:'0',amount:'12'}}));
it('scans batch to find later high-risk item',()=>expect(run(p2(true))).toMatchObject({coverage:'recognized',riskLevel:'CRITICAL',decoded:{'item 2 amount':String(MAX160)}}));
it('finds forged Permit2 domain',()=>{const p=p2();p.domain.verifyingContract=a;expect(run(p).ruleIds).toContain('DOMAIN.MISMATCH');});
it('rejects empty PermitBatch',()=>{const p=p2(true);p.message.details=[];expect(run(p).coverage).toBe('partial');});
it('reports Seaport zero consideration',()=>expect(run(order())).toMatchObject({coverage:'recognized',riskLevel:'CRITICAL',ruleIds:expect.arrayContaining(['ORDER.ZERO'])}));
function sale(amount:string,recipient:string) {
  const p=order();
  p.message.consideration=[{...p.message.offer[0],itemType:0,token:'0x'+'0'.repeat(40),startAmount:amount,endAmount:amount,identifierOrCriteria:'0',recipient}];
  return p;
}
it('finds zero consideration amounts even in nonempty arrays',()=>expect(run(sale('0',a)).ruleIds).toContain('ORDER.ZERO'));
it('finds misdirected payment',()=>expect(run(sale('50000',a)).ruleIds).toContain('ORDER.DIVERTED'));
it('finds nominal off-market terms',()=>expect(run(sale('1',order().message.offerer)).ruleIds).toContain('ORDER.NOMINAL'));
it('distinguishes positive seller proceeds',()=>expect(run(sale('50000',order().message.offerer)).ruleIds).not.toContain('ORDER.DIVERTED'));
it('finds spoofed Seaport verifier',()=>{const p=order();p.domain.verifyingContract=b;expect(run(p).ruleIds).toContain('DOMAIN.MISMATCH');});
it('flags zero-price Blur orders',()=>expect(run({primaryType:'Order',types:{Order:[]},domain:{name:'Blur Exchange',verifyingContract:c},message:{price:'0'}}).ruleIds).toContain('MARKET.ZERO'));
it('marks unknown typed data partial',()=>expect(run({...permit(),primaryType:'Vote'})).toMatchObject({coverage:'partial',riskLevel:'MEDIUM'}));

it('flags a verifier mismatch even if the Seaport domain name changes',()=>{
  const p=order();p.domain.name='Custom orderbook';p.domain.verifyingContract=a;
  expect(run(p).ruleIds).toContain('DOMAIN.MISMATCH');
});
it('flags a mismatch between the RPC signer and owner',()=>{
  expect(run({method:'eth_signTypedData_v4',params:[c,permit()]}).ruleIds).toContain('SIGNER.MISMATCH');
});
it('reports missing domain chain binding',()=>{
  const p=permit();expect(run({...p,domain:{name:'Token',verifyingContract:a}}).coverage).toBe('partial');
});

