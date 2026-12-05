import { Inspection, MAX160, uint } from './risk.js';

class Abi {
  constructor(readonly body: string) {}
  word(index: number) {
    const s = this.body.slice(index*64,(index+1)*64);
    if (!Number.isSafeInteger(index) || index < 0 || s.length !== 64) throw Error('Truncated ABI word.');
    return s;
  }
  num(i: number, bits = 256) { return uint('0x'+this.word(i), bits); }
  addr(i: number) {
    const s = this.word(i);
    if (!s.startsWith('0'.repeat(24))) throw Error('Invalid address padding.');
    return '0x'+s.slice(24);
  }
  offset(i: number, expected: number) {
    if (this.num(i) !== BigInt(expected * 32)) throw Error('Unexpected ABI offset.');
  }
  length(words: number) {
    if (this.body.length !== words*64) throw Error('Unexpected ABI length or trailing data.');
  }
  bytes(start: number) {
    const length = Number(this.num(start, 32));
    this.length(start+1+Math.ceil(length/32));
    if (/[^0]/.test(this.body.slice((start+1)*64+length*2))) throw Error('Invalid byte padding.');
    return '0x'+this.body.slice((start+1)*64,(start+1)*64+length*2);
  }
}
export function decodeEvm(data: string, r: Inspection) {
  r.format = 'EVM';
  if (!/^0x(?:[a-f\d]{2}){4,}$/i.test(data)) throw Error('Expected a four-byte selector followed by hex bytes.');
  const selector = data.slice(0,10).toLowerCase();
  r.decoded.selector = selector;
  const abi = new Abi(data.slice(10).toLowerCase());
  const d = r.decoded;
  function permitDetail(i: number, spender: string, prefix = '') {
    const token = abi.addr(i);
    const amount = abi.num(i+1,160);
    r.allowance(spender,amount,MAX160);
    d[prefix+'token'] = token;
    d[prefix+'amount'] = String(amount);
    d[prefix+'nonce'] = String(abi.num(i+3,48));
    r.deadline(abi.num(i+2,48),prefix+'expiration');
  }
  switch (selector) {
    case '0xa9059cbb':
      r.action = 'ERC-20 transfer'; abi.length(2);
      d.recipient = abi.addr(0); d.amount = String(abi.num(1)); r.addressRisk(d.recipient);
      r.summary = 'Transfers the stated raw token amount to one recipient.'; break;
    case '0x095ea7b3': case '0x39509351': case '0xd505accf': {
      const permit = selector === '0xd505accf';
      r.action = permit ? 'EIP-2612 permit' : selector === '0x39509351' ? 'Increase allowance' : 'Approve';
      abi.length(permit ? 7 : 2);
      const amount = abi.num(permit ? 2 : 1);
      r.allowance(abi.addr(permit ? 1 : 0), amount);
      if (selector === '0x095ea7b3' && amount === 0n && BigInt(r.decoded.spender) !== 0n)
        r.flag('NFT.TOKEN_ZERO',45,'On an ERC-721 contract this grants access to token ID zero.', 'Confirm the contract standard before treating this as an allowance reset.');
      if (permit) {
        d.owner = abi.addr(0); r.deadline(abi.num(3)); d.v = String(abi.num(4,8));
      }
      r.summary = selector === '0x095ea7b3' ? 'Approves a token allowance or a single NFT ID, depending on the contract.' :
        permit ? 'Submits a signed token allowance.' : 'Adds the stated raw units to the current allowance.';
      break;
    }
    case '0xa22cb465': {
      r.action = 'Set approval for all'; abi.length(2); d.operator = abi.addr(0); r.addressRisk(d.operator);
      const approved = abi.num(1,1) === 1n; d.approved = String(approved);
      r.summary = approved ? 'Grants collection-wide NFT operator access.' : 'Revokes collection-wide operator access.';
      if (approved) r.flag('NFT.ALL',98,'The operator can transfer every NFT you hold in this collection.', 'Verify the operator and consider a single-item approval.');
      break;
    }
    case '0x87517c45':
      r.action = 'Permit2 approve'; abi.length(4); d.token = abi.addr(0);
      r.allowance(abi.addr(1),abi.num(2,160),MAX160); r.deadline(abi.num(3,48),'expiration');
      r.summary = 'Sets a Permit2 token allowance.'; break;
    case '0x2b67b570': {
      r.action = 'Permit2 permit single'; d.owner = abi.addr(0);
      permitDetail(1,abi.addr(5)); r.deadline(abi.num(6)); abi.offset(7,8); abi.bytes(8);
      r.summary = 'Submits one signed Permit2 allowance.'; break;
    }
    case '0x2a2d80d1': {
      r.action = 'Permit2 permit batch'; d.owner = abi.addr(0); abi.offset(1,3); abi.offset(3,3);
      const spender = abi.addr(4); r.deadline(abi.num(5)); const count = Number(abi.num(6,32));
      if (count === 0 || count > 256) throw Error('Unsupported Permit2 batch length.');
      d.entries = String(count);
      for (let i=0;i<count;i++) permitDetail(7+i*4,spender,'item '+(i+1)+' ');
      const end = 7+count*4; abi.offset(2,end); abi.bytes(end);
      delete d.amount;
      r.summary = 'Submits signed allowances for '+count+' Permit2 entries.'; break;
    }
    case '0x3659cfe6': case '0x4f1ef286':
      r.action = selector === '0x3659cfe6' ? 'Upgrade proxy' : 'Upgrade proxy and call';
      d.implementation = abi.addr(0); r.addressRisk(d.implementation);
      r.flag('PROXY.UPGRADE',95,'This changes the code controlling the proxy and its assets.', 'Verify the new implementation and any initialization call.');
      if (selector === '0x3659cfe6') abi.length(1);
      else { abi.offset(1,2); d.callData = abi.bytes(2); }
      break;
    case '0x42842e0e': case '0x23b872dd':
      r.action = selector === '0x42842e0e' ? 'Safe transfer from' : 'Transfer from'; abi.length(3);
      d.from = abi.addr(0); d.recipient = abi.addr(1); d.amountOrTokenId = String(abi.num(2));
      r.addressRisk(d.recipient);
      r.flag('TRANSFER.FROM',65,'Moves a token balance or NFT from the specified owner.', 'Check the owner, recipient, contract standard and token ID or amount.');
      break;
    default: r.incomplete('This selector has no local decoding rule.');
  }
}
