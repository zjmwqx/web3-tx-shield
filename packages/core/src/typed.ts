import { matchesSchema } from './typed-schema.js';
import { address, Inspection, list, MAX160, PERMIT2, record, uint } from './risk.js';

const SEAPORT = new Set([
  '0x00000000006c3852cbef3e08e8df289169ede581', '0x00000000000001ad428e4906ae43d8f9852d0dd6',
  '0x00000000000000adc04c56bf30ac9d3c0aaf14dc', '0x0000000000000068f116a894984e2db1123eb395'
]);
function order(m: Record<string,unknown>, r: Inspection) {
  const offerer = address(m.offerer);
  const offers = list(m.offer).map(record);
  const consideration = list(m.consideration).map(record);
  r.decoded.offerer = offerer;
  r.decoded.offerItems = String(offers.length);
  r.decoded.considerationItems = String(consideration.length);
  if (!offers.length) throw Error('Empty offer.');
  let nft = false;
  function readItem(it: Record<string,unknown>, i: number, side: string) {
    const type = Number(uint(it.itemType,8));
    if (type > 5) throw Error('Unknown Seaport item type.');
    const token = address(it.token), start = uint(it.startAmount), end = uint(it.endAmount);
    const id = uint(it.identifierOrCriteria);
    const recipient = side === 'consideration' ? address(it.recipient) : '';
    r.decoded[side+' '+(i+1)] = [token, 'type '+type, 'id '+id, start+' → '+end, recipient].filter(Boolean).join(' · ');
    return {type, start, end, recipient};
  }
  offers.forEach((it,i)=>{ if (readItem(it,i,'offer').type >= 2) nft = true; });
  const payment = consideration.map((it,i)=>readItem(it,i,'consideration'));
  const hasValue = payment.some(it=>it.start>0n || it.end>0n);
  if (!hasValue)
    r.flag('ORDER.ZERO',99,'The order offers assets for zero consideration.', 'Decline unless you intend to give the offered assets away.');
  else if (nft && !payment.some(it=>it.recipient === offerer && it.start>0n && it.end>0n))
    r.flag('ORDER.DIVERTED',96,'The NFT owner has no guaranteed positive consideration across the order period.', 'Check every payment recipient and both endpoint amounts.');
  else if (nft && payment.filter(it=>it.recipient===offerer).every(it=>it.type<2 && (it.start<=1n || it.end<=1n)))
    r.flag('ORDER.NOMINAL',92,'The NFT listing can pay the seller only nominal raw units.', 'Check decimals, currency, price curve and the intended listing price.');
  r.flag('ORDER.LISTING',55,'A fulfiller can exchange the offered assets on these terms.', 'Verify currency and price independently. This offline inspection has no floor prices.');
  r.deadline(uint(m.endTime),'endTime');
}
export function decodeTyped(input: Record<string,unknown>, r: Inspection) {
  r.format = 'EIP-712';
  let data = input;
  if (input.method === 'eth_signTypedData_v4') {
    const params = list(input.params,2);
    if (params.length !== 2) throw Error('Expected wallet address and typed data.');
    r.decoded.signer = address(params[0]);
    data = record(typeof params[1] === 'string' ? JSON.parse(params[1]) : params[1]);
  }
  const m = record(data.message), domain = record(data.domain);
  const primary = data.primaryType;
  if (typeof primary !== 'string' || primary.length > 128) throw Error('Invalid primary type.');
  r.action = primary;
  const domainName = String(domain.name ?? '');
  r.decoded.domain = domainName || '(unnamed)';
  if (domain.chainId !== undefined) r.decoded.chainId = uint(domain.chainId).toString();
  const verifier = domain.verifyingContract === undefined ? '' : address(domain.verifyingContract);
  r.decoded.verifyingContract = verifier || '(missing)';
  const permit2 = primary === 'PermitSingle' || primary === 'PermitBatch';
  if (verifier) r.addressRisk(verifier);
  if (domain.chainId === undefined) r.incomplete('The domain omits the chain ID.');
  if (r.decoded.signer && (m.owner ?? m.offerer) && address(m.owner ?? m.offerer) !== r.decoded.signer)
    r.flag('SIGNER.MISMATCH',85,'The requested signer differs from the declared asset owner.', 'Confirm which wallet and account are expected to authorize these terms.');
  const mismatch = (r.options.expectedVerifier && verifier !== address(r.options.expectedVerifier)) ||
    ((permit2 || domainName.toLowerCase() === 'permit2') && verifier !== PERMIT2) ||
    ((primary === 'OrderComponents' || domainName.toLowerCase() === 'seaport') && !SEAPORT.has(verifier));
  if (mismatch) r.flag('DOMAIN.MISMATCH',94,'The verifier differs from the expected address or a bundled deployment.', 'Compare the verifying contract with a trusted deployment for this chain.');
  if (!verifier) r.incomplete('The signing domain omits its verifying contract.');
  if (!matchesSchema(data.types,primary,domain)) r.incomplete('The signed type declaration is missing or differs from the recognized schema.');
  if (primary === 'Permit') {
    r.decoded.owner = address(m.owner); r.decoded.nonce = String(uint(m.nonce));
    r.allowance(address(m.spender),uint(m.value)); r.deadline(uint(m.deadline));
    r.summary = 'This signature authorizes a token allowance.';
  } else if (permit2) {
    const spender = address(m.spender);
    const entries = primary === 'PermitBatch' ? list(m.details) : [m.details];
    if (!entries.length) throw Error('Empty batch.');
    r.decoded.entries = String(entries.length);
    entries.forEach((item,i)=>{
      const details = record(item), amount = uint(details.amount,160);
      const prefix = primary === 'PermitBatch' ? 'item '+(i+1)+' ' : '';
      r.decoded[prefix+'token'] = address(details.token);
      r.decoded[prefix+'nonce'] = String(uint(details.nonce,48));
      r.allowance(spender,amount,MAX160); r.decoded[prefix+'amount'] = String(amount);
      r.deadline(uint(details.expiration,48),prefix+'expiration');
    });
    if (primary === 'PermitBatch') delete r.decoded.amount;
    r.deadline(uint(m.sigDeadline)); r.summary = 'This signature authorizes '+entries.length+' Permit2 allowance'+(entries.length===1 ? '.' : 's.');
  } else if (primary === 'OrderComponents') {
    order(m,r);
  } else if (/blur|marketplace|exchange/i.test(domainName) || /order|listing/i.test(primary)) {
    r.flag('MARKET.LISTING',78,'This marketplace signature may authorize an executable listing.', 'Inspect the collection, side, token ID, payment token, price and expiry.');
    for (const key of ['collection','tokenId','side','price','paymentToken','trader']) {
      if (m[key] !== undefined) r.decoded[key] = String(m[key]);
    }
    if (m.price !== undefined && uint(m.price) === 0n) r.flag('MARKET.ZERO',97,'The marketplace order specifies a price of zero.', 'Decline a sale priced at zero unless you intend a gift.');
    if (m.expirationTime !== undefined) r.deadline(uint(m.expirationTime));
    r.incomplete('Marketplace signature fields may include additional terms.');
  } else r.incomplete('This signing type has no local decoding rule.');
}
