const word = (n: bigint) => n.toString(16).padStart(64,'0');
const sampleAddress = (digit: string) => '0x'+digit.repeat(40);
const addressWord = (digit:string)=>'0'.repeat(24)+digit.repeat(40);
const zero = sampleAddress('0');
const fields = (schema: string) => schema.split(' ').map(pair=>{
  const [name,type] = pair.split(':'); return {name,type};
});
const offerFields = fields('itemType:uint8 token:address identifierOrCriteria:uint256 startAmount:uint256 endAmount:uint256');
export const samples = [
  {label:'Safe transfer',payload:'0xa9059cbb'+addressWord('1')+word(1000000n)},
  {label:'Unlimited Permit2',payload:'0x87517c45'+addressWord('2')+addressWord('3')+word((1n<<160n)-1n)+word((1n<<48n)-1n)},
  {label:'Zero-price Seaport',payload:JSON.stringify({
    primaryType:'OrderComponents',domain:{name:'Seaport',version:'1.6',chainId:1,verifyingContract:'0x0000000000000068f116a894984e2db1123eb395'},
    types:{EIP712Domain:fields('name:string version:string chainId:uint256 verifyingContract:address'),
      OrderComponents:fields('offerer:address zone:address offer:OfferItem[] consideration:ConsiderationItem[] orderType:uint8 startTime:uint256 endTime:uint256 zoneHash:bytes32 salt:uint256 conduitKey:bytes32 counter:uint256'),
      OfferItem:offerFields,ConsiderationItem:[...offerFields,{name:'recipient',type:'address'}]},
    message:{offerer:sampleAddress('4'),zone:zero,offer:[{itemType:2,token:sampleAddress('5'),identifierOrCriteria:'42',startAmount:'1',endAmount:'1'}],
      consideration:[],orderType:0,startTime:'0',endTime:'1893456000',zoneHash:'0x'+'00'.repeat(32),salt:'0',conduitKey:'0x'+'00'.repeat(32),counter:'0'}
  },null,2)},
  {label:'Solana authority',payload:JSON.stringify({program:'spl-token',programId:'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    parsed:{type:'setAuthority',info:{account:'11111111111111111111111111111111',authorityType:'accountOwner',newAuthority:'SysvarRent111111111111111111111111111111111'}}},null,2)}
] as const;
