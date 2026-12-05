import {describe,it,expect} from 'vitest';
import {analyze, MAX160, MAX256, Inspection} from '../packages/core/src/index.js';
import {a,b,c,options,NOW,call,word} from './helpers.js';
const run=(s:string)=>analyze(s,options);
describe('EVM ABI rules',()=>{
  it('reports a direct transfer in raw units',()=>{
    expect(run(call('a9059cbb',a,123))).toMatchObject({riskLevel:'SAFE',decoded:{recipient:a,amount:'123'},coverage:'recognized'});
  });
  it('preserves all 256 amount bits',()=>expect(run(call('a9059cbb',a,MAX256)).decoded.amount).toBe(String(MAX256)));
  it('finds maximum approval',()=>expect(run(call('095ea7b3',a,MAX256)).ruleIds).toContain('APPROVAL.UNLIMITED'));
  it('finds a huge non-max approval',()=>expect(run(call('095ea7b3',a,1n<<140n)).riskLevel).toBe('CRITICAL'));
  it('reports a bounded grant',()=>expect(run(call('095ea7b3',a,50)).riskLevel).toBe('MEDIUM'));
  it('flags the ambiguous zero amount or NFT ID',()=>expect(run(call('095ea7b3',a,0)).ruleIds).toContain('NFT.TOKEN_ZERO'));
  it.each([0,0xdead])('flags anomalous destination %i',v=>expect(run(call('095ea7b3',v,12)).ruleIds).toContain('ADDRESS.BURN'));
  it('recognizes increaseAllowance',()=>expect(run(call('39509351',a,123)).action).toBe('Increase allowance'));
  it('flags a collection-wide grant',()=>expect(run(call('a22cb465',a,1)).riskLevel).toBe('CRITICAL'));
  it('recognizes operator revocation',()=>expect(run(call('a22cb465',a,0)).riskLevel).toBe('SAFE'));
  it('rejects bool 2',()=>expect(run(call('a22cb465',a,2)).coverage).toBe('partial'));
  it('reads EIP-2612 owner, spender and deadline',()=>expect(run(call('d505accf',a,b,50,NOW+5,27,0,0)).decoded).toMatchObject({owner:a,spender:b,deadline:String(NOW+5)}));
  it('checks far future signature time',()=>expect(run(call('d505accf',a,b,50,MAX256,28,0,0)).ruleIds).toContain('TIME.LONG'));
  it('finds Permit2 uint160 max',()=>expect(run(call('87517c45',a,b,MAX160,NOW+5))).toMatchObject({riskLevel:'CRITICAL',decoded:{spender:b,amount:String(MAX160),token:a}}));
  it('decodes Permit2 single with dynamic signature',()=>{
    const result=run(call('2b67b570',a,b,12,NOW+20,1,c,NOW+30,256,1)+'ff'+'00'.repeat(31));
    expect(result).toMatchObject({coverage:'recognized',decoded:{owner:a,token:b,spender:c,nonce:'1',amount:'12'}});
  });
  it('decodes and scans every ABI PermitBatch entry',()=>{
    const end=15*32;
    const r=run(call('2a2d80d1',a,96,end,96,b,NOW+30,2,c,1,NOW+4,0,a,MAX160,NOW+6,1,0));
    expect(r).toMatchObject({coverage:'recognized',riskLevel:'CRITICAL',decoded:{entries:'2','item 1 token':c,'item 2 amount':String(MAX160)}});
  });
  it('reports expired authorization',()=>expect(run(call('87517c45',a,b,50,NOW-1)).ruleIds).toContain('TIME.PAST'));
  it('recognizes upgradeTo',()=>expect(run(call('3659cfe6',b))).toMatchObject({riskLevel:'CRITICAL',decoded:{implementation:b}}));
  it('preserves nested upgrade calldata',()=>expect(run(call('4f1ef286',a,64,4)+'12345678'+'00'.repeat(28)).decoded.callData).toBe('0x12345678'));
  it.each(['23b872dd','42842e0e'])('reads transferFrom family %s',s=>expect(run(call(s,a,b,42))).toMatchObject({decoded:{from:a,recipient:b,amountOrTokenId:'42'},ruleIds:['TRANSFER.FROM']}));
  it.each([['unknown selector','0x12345678'],['odd hex','0x123456789'],['truncated approve','0x095ea7b3'],['invalid padding',call('a9059cbb',1n<<180n,0)],['trailing bytes',call('a9059cbb',a,1,0)],['bad offset',call('4f1ef286',a,32,0)],['truncated bytes',call('4f1ef286',a,64,33,1)],['overflow',call('87517c45',a,b,MAX160+1n,1)],['batch count',call('2a2d80d1',a,96,224,96,b,NOW,9999)]])('marks %s partial',(_,payload)=>expect(run(payload)).toMatchObject({coverage:'partial',ruleIds:expect.arrayContaining(['INPUT.INCOMPLETE'])}));
  it('matches mixed-case allowlist locally',()=>expect(analyze(call('095ea7b3',a,100),{...options,trustedSpenders:[a.toUpperCase()]})).toMatchObject({riskLevel:'LOW',ruleIds:['APPROVAL.TRUSTED']}));
  it('retains critical grant even for a trusted spender',()=>expect(analyze(call('095ea7b3',a,MAX256),{trustedSpenders:[a]}).riskScore).toBe(92));
  it('applies a custom threshold inclusively',()=>expect(analyze(call('095ea7b3',a,100),{hugeAllowance:'100'}).riskLevel).toBe('CRITICAL'));
  it('scores deterministically for identical policy and time',()=>expect(run(call('095ea7b3',a,77))).toEqual(run(call('095ea7b3',a,77))));
  it.each([[0,'SAFE'],[20,'LOW'],[35,'MEDIUM'],[65,'HIGH'],[90,'CRITICAL']])('maps score %i', (score,level)=>{
    const r=new Inspection(options);r.flag('test',Number(score),'detail','check');expect(r.finish().riskLevel).toBe(level);
  });
});
