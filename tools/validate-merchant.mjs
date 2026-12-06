import {readFile} from 'node:fs/promises';

const baseUsdc = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const solanaUsdc = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const base58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const paddleHosts = new Set(['checkout.paddle.com', 'buy.paddle.com', 'pay.paddle.io']);

function fields(object, allowed) {
  if (!object || typeof object !== 'object' || Array.isArray(object) ||
      Object.keys(object).some(key => !allowed.includes(key))) {
    throw Error('merchant.json contains an unexpected field or object shape.');
  }
}

function checkout(value, field) {
  if (value === '' || value === undefined) return;
  let url;
  if (typeof value === 'string' && /^https:\/\/[^/?#@]+(?:[/?#]|$)/i.test(value) && !/[\s\\\u0000-\u001f\u007f]/u.test(value)) {
    try { url = new URL(value); } catch { /* Report only the field name. */ }
  }
  if (!url || url.username || url.password || url.port ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]+$/i.test(url.hostname)) {
    throw Error(field + ' requires an absolute HTTPS checkout URL with a domain name.');
  }
  if (field === 'paddleCheckout' && (!paddleHosts.has(url.hostname) || url.pathname === '/' && !url.search)) {
    throw Error('paddleCheckout requires a live Paddle-hosted checkout link.');
  }
  if (field === 'checkoutUrl' && paddleHosts.has(url.hostname)) {
    throw Error('Use paddleCheckout for a Paddle-hosted checkout.');
  }
}

function solanaRecipient(value) {
  if (typeof value !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) return false;
  let number = 0n;
  for (const c of value) number = number * 58n + BigInt(base58.indexOf(c));
  const zeroBytes = value.match(/^1*/)[0].length;
  return number > 0n && zeroBytes + Math.ceil(number.toString(16).length / 2) === 32 && value !== solanaUsdc;
}

export function validateMerchant(merchant) {
  fields(merchant, ['checkoutUrl', 'paddleCheckout', 'paypalEnabled', 'fulfillmentContact', 'usdc']);
  checkout(merchant.checkoutUrl, 'checkoutUrl');
  checkout(merchant.paddleCheckout, 'paddleCheckout');
  if (merchant.paypalEnabled !== undefined && typeof merchant.paypalEnabled !== 'boolean') {
    throw Error('paypalEnabled must be a boolean.');
  }
  if (!Array.isArray(merchant.usdc)) throw Error('usdc must be an array of supported mainnet routes.');
  const seen = new Set();
  for (const route of merchant.usdc) {
    fields(route, ['network', 'token', 'recipient']);
    if (seen.has(route.network)) throw Error('Duplicate USDC network.');
    seen.add(route.network);
    if (route.network === 'Base mainnet') {
      if (typeof route.token !== 'string' || route.token.toLowerCase() !== baseUsdc) throw Error('Expected native Base USDC contract.');
      if (typeof route.recipient !== 'string' || !/^0x[0-9a-f]{40}$/i.test(route.recipient) ||
          /^0x0{40}$/i.test(route.recipient) || route.recipient.toLowerCase() === baseUsdc) throw Error('Invalid Base USDC recipient.');
    } else if (route.network === 'Solana mainnet') {
      if (route.token !== solanaUsdc) throw Error('Expected native Solana USDC mint.');
      if (!solanaRecipient(route.recipient)) throw Error('Invalid Solana USDC recipient.');
    } else throw Error('Unsupported USDC network.');
  }
  const contact = merchant.fulfillmentContact;
  if (contact === '' && !merchant.checkoutUrl && !merchant.paddleCheckout && !seen.size) return;
  if (typeof contact !== 'string' || contact.length > 254 ||
      !/^[A-Z0-9_%+'-]+(?:\.[A-Z0-9_%+'-]+)*@(?:[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?\.)+[A-Z]{2,63}$/i.test(contact)) {
    throw Error('fulfillmentContact requires a support email address.');
  }
}

export async function validateMerchantFile() {
  validateMerchant(JSON.parse(await readFile(new URL('../packages/chrome-extension/merchant.json', import.meta.url), 'utf8')));
}
