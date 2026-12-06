// Run from the project root after packaging, with a locally installed Playwright Chromium.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {unzipSync} = require('fflate');
const {version} = require('../packages/chrome-extension/manifest.json');
const merchant = require('../packages/chrome-extension/merchant.json');
const artifacts = path.resolve('output/playwright/v' + version);

function unpack(version, dir) {
  const zip = fs.readFileSync('dist/web3-tx-shield-chrome-v' + version + '.zip');
  const entries = unzipSync(zip);
  const allowed = ['manifest.json', 'popup.html', 'popup.css', 'popup.js', 'PRIVACY.md',
    ...[16, 32, 48, 128].map(size => 'icons/' + size + '.png')];
  assert.deepEqual(Object.keys(entries).sort(), allowed.sort());
  for (const file of allowed) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), {recursive: true});
    fs.writeFileSync(path.join(dir, file), entries[file]);
  }
}

async function smoke(work) {
  for (const key of ['TMPDIR', 'TEMP', 'TMP']) process.env[key] = work;
  const {chromium} = require(process.env.WTS_PLAYWRIGHT || 'playwright');
  const root = path.join(work, 'release'), previous = path.join(work, 'previous');
  unpack(version, root);
  unpack('1.0.0', previous);
  const ctx = await chromium.launchPersistentContext(path.join(work, 'profile'), {
    executablePath: process.env.WTS_BROWSER || chromium.executablePath(),
    headless: true, offline: true, ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND',
      '--disable-extensions-except=' + [root, previous].join(','), '--load-extension=' + [root, previous].join(',')],
    viewport: {width: 456, height: 675},
    downloadsPath: path.join(work, 'downloads')
  });
  try {
    let externalRequests = 0, unexpectedRequests = 0, pageErrors = 0, checkoutClick = false;
    ctx.on('request', req => {
      if (!/^https?:/.test(req.url())) return;
      externalRequests++;
      if (!checkoutClick || req.url() !== merchant.checkoutUrl || !req.isNavigationRequest() ||
          req.resourceType() !== 'document') unexpectedRequests++;
    });
    await ctx.route(/^https?:\/\//, route => route.abort('internetdisconnected'));
    const observe = page => page.on('pageerror', () => pageErrors++);
    ctx.on('page', observe);
    const p = ctx.pages()[0];
    observe(p);
    p.setDefaultTimeout(8000);
    await p.goto('chrome://extensions');
    const card = p.locator('extensions-item').filter({hasText: 'Web3 TX & Approval Shield'});
    const id = await card.filter({hasText: version}).getAttribute('id');
    const oldId = await card.filter({hasText: '1.0.0'}).getAttribute('id');
    const popup = 'chrome-extension://' + id + '/popup.html';
    const oldPopup = 'chrome-extension://' + oldId + '/popup.html';
    const tier = value => p.waitForFunction(v => document.getElementById('tier').textContent === v, value);
    const goSettings = () => p.getByRole('button', {name: 'Pro settings', exact: true}).click();
    await p.goto(popup);
    await tier('Free');
    assert.equal(await p.locator('#badge').textContent(), 'SAFE');
    await p.locator('body').screenshot({path: path.join(artifacts, 'safe-transfer.png')});
    await p.locator('#copy').click();
    await p.waitForFunction(() => document.getElementById('status').textContent.includes('copied'));
    for (const sample of ['Unlimited Permit2', 'Zero-price Seaport', 'Solana authority']) {
      await p.getByRole('button', {name: sample, exact: true}).click();
      assert.equal(await p.locator('#badge').textContent(), 'CRITICAL');
      if (sample === 'Unlimited Permit2') {
        await p.locator('body').screenshot({path: path.join(artifacts, 'permit2.png')});
      }
    }
    await p.locator('#save').click();
    await p.locator('#settings:visible').waitFor();
    assert.equal(await p.locator('#run-batch').isDisabled(), true);
    await p.locator('#purchase > summary').click();
    assert.equal(await p.locator('#paddle').isHidden(), true);
    assert((await p.locator('#fulfillment').innerText()).includes(merchant.fulfillmentContact));
    assert.equal(await p.locator('#paypal-info').isHidden(), !merchant.paypalEnabled);
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    for (const [i, route] of merchant.usdc.entries()) {
      const details = p.locator('#usdc-routes details').nth(i);
      await details.locator('summary').click();
      await details.locator('button').click();
      const copied = await p.evaluate(() => navigator.clipboard.readText());
      for (const value of ['39 USDC', route.network, route.token, route.recipient]) assert(copied.includes(value));
    }
    await p.locator('#support').click();
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), merchant.fulfillmentContact);
    assert.equal(externalRequests, 0);
    assert.equal(ctx.pages().length, 1);
    checkoutClick = true;
    const [tab] = await Promise.all([ctx.waitForEvent('page'), p.locator('#checkout').click()]);
    await tab.waitForLoadState('domcontentloaded');
    const session = await ctx.newCDPSession(tab);
    const {frameTree} = await session.send('Page.getFrameTree');
    assert.equal(frameTree.frame.unreachableUrl, merchant.checkoutUrl, 'Offline tab must target the fixed seller URL.');
    await session.detach();
    const observedNavigations = externalRequests;
    // Chromium can report multiple request events for the same offline navigation.
    assert.equal(ctx.pages().length, 2, 'Exactly one checkout tab must open.');
    assert.equal(unexpectedRequests, 0);
    assert.equal(p.url(), popup);
    checkoutClick = false;
    await tab.close();

    // Keep short-lived test credentials inside this disposable directory and out of logs.
    function issue(channel) {
      const file = path.join(work, channel + '.txt');
      execFileSync(process.execPath, ['tools/license-keygen.mjs', 'issue', '--private', '.operator/signer.dpapi',
        '--channel', channel, '--expires', new Date(Date.now() + 600000).toISOString(), '--out', file], {stdio: 'pipe'});
      try { return fs.readFileSync(file, 'utf8').trim(); } finally { fs.unlinkSync(file); }
    }
    // Check the same v1 claims against both shipped verifiers. Model an upgrade by
    // restoring the existing storage value before the new popup initializes.
    for (const channel of ['paddle', 'usdc']) {
      const token = issue(channel);
      await p.goto(oldPopup);
      await tier('Free');
      await goSettings();
      await p.locator('#license').fill(token);
      await p.locator('#activate').click();
      await tier('Pro active');
      await p.locator('#deactivate').click();
      await tier('Free');
      await p.goto(popup);
      await p.evaluate(license => chrome.storage.local.set({license}), token);
      await p.reload();
      await tier('Pro active');
      await goSettings();
      await p.locator('#deactivate').click();
      await tier('Free');
    }
    await p.locator('#license').fill(issue('paypal'));
    await p.locator('#activate').click();
    await tier('Pro active');
    await p.locator('#days').fill('14');
    await p.locator('#apply').click();
    await p.waitForFunction(async () => (await chrome.storage.local.get('policy')).policy?.deadlineDays === 14);
    await p.locator('#batch').fill(JSON.stringify(['0xa9059cbb' + '1'.padStart(64, '0') + '5'.padStart(64, '0'), '0x01020304']));
    await p.locator('#run-batch').click();
    await p.locator('#save-batch').click();
    await p.getByRole('button', {name: 'Audit history', exact: true}).click();
    await p.locator('#entries details').nth(1).waitFor();
    for (const format of ['csv', 'json']) {
      const [file] = await Promise.all([p.waitForEvent('download'), p.locator('#' + format).click()]);
      assert.equal(file.suggestedFilename(), 'tx-shield-audit.' + format);
      assert(fs.readFileSync(await file.path(), 'utf8').includes('ERC-20 transfer'));
    }
    await p.reload();
    await tier('Pro active');
    await p.getByRole('button', {name: 'Audit history', exact: true}).click();
    await p.locator('#entries details').nth(1).waitFor();
    assert.equal(await p.locator('#entries details').count(), 2);
    p.once('dialog', d => d.accept());
    await p.locator('#clear-history').click();
    await p.waitForFunction(async () => !(await chrome.storage.local.get('history')).history);
    await goSettings();
    await p.locator('#deactivate').click();
    await tier('Free');
    assert.equal(externalRequests, observedNavigations);
    assert.equal(unexpectedRequests, 0);
    assert.equal(pageErrors, 0);
    console.log('Passed offline ZIP smoke in Chromium ' + ctx.browser().version() +
      '. Four samples, Markdown, free gate, both USDC routes, support, checkout tab, 1.0.0 license compatibility,' +
      ' PayPal activation, policy, batch, history, CSV/JSON, reload and removal. Zero page errors.' +
      ' One external tab opened by user click while offline. Observed checkout HTTP(S) requests: ' +
      observedNavigations + '. Zero other HTTP(S) requests.');
  } finally { await ctx.close(); }
}

async function main() {
  fs.mkdirSync(artifacts, {recursive: true});
  const work = fs.mkdtempSync(path.join(artifacts, 'run-'));
  try { await smoke(work); } finally {
    assert.equal(path.dirname(path.resolve(work)), artifacts);
    fs.rmSync(work, {recursive: true, force: true, maxRetries: 5, retryDelay: 300});
  }
}
main().catch(error => {
  console.error(String(error.message).replace(/WTS-PRO-[\w.-]+/g, '[redacted]'));
  process.exitCode = 1;
});
