import {describe, expect, it} from 'vitest';
import merchant from '../packages/chrome-extension/merchant.json';
import {validateMerchant} from '../tools/validate-merchant.mjs';

describe('public merchant settings', () => {
  it('accepts the two configured native USDC routes and independent product checkout', () => {
    expect(merchant.checkoutUrl).toBe('https://buy.sicbot.cn/web3-tx-shield');
    expect(merchant.paddleCheckout).toBe('');
    expect(merchant.paypalEnabled).toBe(false);
    expect(merchant.usdc.map(route => route.network)).toEqual(['Base mainnet', 'Solana mainnet']);
    expect(() => validateMerchant(merchant)).not.toThrow();
  });
  it('accepts disabled checkout and USDC with a free installation', () => {
    expect(() => validateMerchant({usdc: [], fulfillmentContact: ''})).not.toThrow();
  });
  it('allows an independent Paddle-hosted checkout when configured', () => {
    expect(() => validateMerchant({...merchant, paddleCheckout: 'https://checkout.paddle.com/checkout/product/123'})).not.toThrow();
  });
  it('allows explicitly enabling PayPal', () => {
    expect(() => validateMerchant({...merchant, paypalEnabled: true})).not.toThrow();
  });
  it.each(['false', 1, null])('rejects a non-boolean paypalEnabled value (%j)', paypalEnabled => {
    expect(() => validateMerchant({...merchant, paypalEnabled})).toThrow('paypalEnabled must be a boolean.');
  });
  it.each([
    {checkoutUrl: 'http://buy.sicbot.cn'}, {checkoutUrl: '//buy.sicbot.cn'},
    {checkoutUrl: 'https://user:pass@buy.sicbot.cn'}, {checkoutUrl: 'javascript:void(0)'},
    {checkoutUrl: ' https://buy.sicbot.cn'}, {checkoutUrl: 123},
    {checkoutUrl: 'https:////buy.sicbot.cn'}, {checkoutUrl: 'https://@buy.sicbot.cn'},
    {checkoutUrl: 'https://127.0.0.1'}, {checkoutUrl: 'https://.'},
    {paddleCheckout: merchant.checkoutUrl}, {paddleCheckout: 'https://checkout.paddle.com.invalid/buy'},
    {paddleCheckout: 'https://checkout.paddle.com/'}, {checkoutUrl: 'https://checkout.paddle.com/checkout/test'},
    {fulfillmentContact: ''}, {fulfillmentContact: 'mailto:example@domain.com'},
    {fulfillmentContact: 'support@example.com\nCc:other@example.com'}, {paypalRecipient: 'support'},
    {usdc: null}, {usdc: [merchant.usdc[0], merchant.usdc[0]]}
  ])('rejects invalid checkout, support or schema %#', patch => {
    expect(() => validateMerchant({...merchant, ...patch})).toThrow();
  });
  it.each([
    [0, {network: 'Base Sepolia'}], [0, {token: merchant.usdc[1].token}], [0, {recipient: '0x0'}],
    [0, {recipient: '0x' + '0'.repeat(40)}], [0, {recipient: merchant.usdc[0].token}],
    [1, {token: merchant.usdc[1].token.toLowerCase()}], [1, {recipient: '0'.repeat(44)}],
    [1, {recipient: 'z'.repeat(44)}], [1, {recipient: '1'.repeat(32)}],
    [1, {recipient: merchant.usdc[1].token}], [1, {recipient: merchant.usdc[0].recipient}]
  ] as const)('rejects a bad network, token or recipient %#', (index, patch) => {
    expect(() => validateMerchant({...merchant, usdc: [{...merchant.usdc[index], ...patch}]})).toThrow();
  });
});
