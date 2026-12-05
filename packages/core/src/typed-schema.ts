import { record } from './risk.js';

// These signatures include field names, order and widths because EIP-712 signs all three.
const item = 'itemType:uint8 token:address identifierOrCriteria:uint256 startAmount:uint256 endAmount:uint256';
const schemas: Record<string,string> = {
  Permit:'owner:address spender:address value:uint256 nonce:uint256 deadline:uint256',
  PermitSingle:'details:PermitDetails spender:address sigDeadline:uint256',
  PermitBatch:'details:PermitDetails[] spender:address sigDeadline:uint256',
  PermitDetails:'token:address amount:uint160 expiration:uint48 nonce:uint48',
  OrderComponents:'offerer:address zone:address offer:OfferItem[] consideration:ConsiderationItem[] orderType:uint8 startTime:uint256 endTime:uint256 zoneHash:bytes32 salt:uint256 conduitKey:bytes32 counter:uint256',
  OfferItem:item, ConsiderationItem:item+' recipient:address'
};
export function matchesSchema(types:unknown, primary:string, domain:Record<string,unknown>) {
  if(!types || typeof types !== 'object') return false;
  const t=record(types);
  const signature=(v:unknown)=>Array.isArray(v) ? v.map(f=>String(f?.name)+':'+String(f?.type)).join(' ') : '';
  const domainTypes: Record<string,string> = {name:'string',version:'string',chainId:'uint256',verifyingContract:'address',salt:'bytes32'};
  if (!Array.isArray(t.EIP712Domain) || !Object.keys(domain).every(k=>Object.hasOwn(domainTypes,k)) ||
    signature(t.EIP712Domain)!==Object.entries(domainTypes).filter(([k])=>Object.hasOwn(domain,k)).map(([k,v])=>k+':'+v).join(' ')) return false;
  if(!Object.hasOwn(schemas,primary)) return Array.isArray(t[primary]);
  const required = primary === 'OrderComponents' ? [primary,'OfferItem','ConsiderationItem'] :
    primary==='PermitSingle' || primary==='PermitBatch' ? [primary,'PermitDetails'] : [primary];
  return required.every(k=>signature(t[k])===schemas[k]);
}
