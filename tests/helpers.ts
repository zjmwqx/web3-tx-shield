export const NOW = 1800000000;
export const options = {now:NOW};
export const acct = (d:string)=>'0x'+d.repeat(40);
export const a = acct('1'), b=acct('2'), c=acct('3');
export const word = (v:bigint|number|string)=>BigInt(v).toString(16).padStart(64,'0');
export const call = (selector:string,...args:(bigint|number|string)[])=>'0x'+selector+args.map(word).join('');
export const types = (s:string)=>s.split(' ').map(f=>{const [name,type]=f.split(':');return {name,type};});
export const permit = ()=>({primaryType:'Permit',domain:{name:'Token',chainId:1,verifyingContract:a},
  types:{EIP712Domain:types('name:string chainId:uint256 verifyingContract:address'),Permit:types('owner:address spender:address value:uint256 nonce:uint256 deadline:uint256')},
  message:{owner:a,spender:b,value:'123',nonce:0,deadline:NOW+3600}});
