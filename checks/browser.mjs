// Optional development check. See README for the isolated dependency install.
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import process from 'node:process';

const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const page = await browser.newPage();
page.setDefaultTimeout(5000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
let data;
await page.route('**/*', (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== 'http://localhost:4173') return route.abort();
  if (url.pathname === '/config.json')
    return route.fulfill(data ? { json: data } : { status: 404 });
  if (url.pathname === '/custom.css')
    return route.fulfill({ contentType: 'text/css', body: 'body{--custom:yes}' });
  return route.fulfill({ path: 'dist' + (url.pathname === '/' ? '/index.html' : url.pathname) });
});
async function checkExample(name) {
  data = JSON.parse(readFileSync('examples/' + name + '.json', 'utf8'));
  await page.goto('http://localhost:4173/');
  const cards = page.locator('article');
  await cards.first().waitFor();
  assert.equal(await page.title(), data.dashboard.title);
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--custom')),
    'yes'
  );
  for (const width of [1366, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 920 });
    await page.reload();
    await cards.first().waitFor();
    await page.addScriptTag({ path: axe });
    assert.equal(await page.locator('aside').isVisible(), width > 800);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    if (!(await page.locator('aside').isVisible())) await page.locator('.toggle').click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const violations = await page.evaluate(async () =>
      (await window.axe.run()).violations.map((v) => [v.id, v.nodes[0].target])
    );
    assert.deepEqual(violations, []);
    assert.equal(await cards.count(), data.services.length);
    await page.locator('.config-open').click();
    const json = page.locator('dialog textarea');
    assert.equal(await json.isEditable(), false);
    assert.deepEqual(JSON.parse(await json.inputValue()), data);
    assert.equal(await page.locator('dialog h2').innerText(), 'config.json');
    assert.deepEqual(
      await page.evaluate(async () => (await window.axe.run()).violations.map((v) => v.id)),
      []
    );
    await page.keyboard.press('Escape');
    await page.locator('dialog[open]').waitFor({ state: 'hidden' });
    await page.locator('aside nav:first-child button').first().click();
    assert.equal(
      await cards.count(),
      data.services.filter((s) => s.tags.includes('essential')).length
    );
    await page.keyboard.press('Escape');
    await page.locator('.env-tabs button').last().click();
    assert.equal(
      await cards.count(),
      data.services.filter((s) => s.environment === data.environments.at(-1).id).length
    );
    await page.keyboard.press('Escape');
    await page.locator('aside nav:last-child button').last().click();
    assert.equal(
      await cards.count(),
      data.services.filter((s) => s.group === data.groups.at(-1).id).length
    );
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await page.keyboard.type('zzzzz');
    await page.locator('.empty-state').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await cards.count(), data.services.length);
  }
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: null }));
  await page.locator('input[type=search]').fill('essential');
  await page.locator('.config-open').click();
  await page.locator('dialog .copy').click();
  assert.deepEqual(
    JSON.parse(
      await page
        .locator('textarea')
        .evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd))
    ),
    data
  );
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('input[type=search]').inputValue(), 'essential');
  await page.keyboard.press('Escape');
  await page.locator('.card-copy').first().click();
  assert.equal(await page.locator('label input').inputValue(), new URL(data.services[0].url).href);
  console.log(name, 'passed');
}

try {
  for (const name of ['engineering', 'personal', 'education']) await checkExample(name);
  for (data of [null, { dashboard: {} }]) {
    await page.reload();
    await page.locator('article').first().waitFor();
    assert.equal(await page.locator('.error').count(), data ? 1 : 0);
    await page.locator('.config-open').click();
    assert.equal(await page.locator('dialog h2').innerText(), 'Built-in demo');
    assert.deepEqual(
      JSON.parse(await page.locator('textarea').inputValue()),
      JSON.parse(readFileSync('examples/engineering.json', 'utf8'))
    );
  }
  data = JSON.parse(readFileSync('examples/workspace.json', 'utf8'));
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.reload();
  await page.getByText('Online', { exact: true }).waitFor();
  await page.addScriptTag({ path: axe });
  const audit = async () =>
    assert.deepEqual(
      await page.evaluate(async () => (await window.axe.run()).violations.map((v) => v.id)),
      []
    );
  await page.keyboard.press('Control+Shift+k');
  await page.keyboard.type('study');
  await page.keyboard.press('Enter');
  await page.locator('[data-theme=dark]').waitFor();
  await audit();
  await page.locator('select').selectOption({ label: 'Engineering' });
  await page.locator('.config-open').click();
  await page.getByText('Edit config').click();
  const draft = page.locator('#draft');
  await draft.waitFor();
  await audit();
  await page.setViewportSize({ width: 320, height: 820 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await audit();
  await page.getByRole('button', { name: 'Appearance' }).click();
  await page.getByRole('button', { name: 'dark', exact: true }).click();
  await page.getByRole('button', { name: 'list', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await page.locator('[data-theme=dark][data-layout=list]').waitFor();
  await audit();
  await page.getByText('← Edit').click();
  assert.equal(JSON.parse(await draft.inputValue()).dashboards[0].dashboard.layout, 'list');
  await draft.fill('{');
  assert.ok(await page.getByText('Download JSON').isDisabled());
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  assert.equal(await page.locator('.preview h1').innerText(), 'Engineering');
  await page.getByText('← Edit').click();
  await draft.fill(
    JSON.stringify({
      ...data.dashboards[0],
      variables: data.variables,
      dashboard: { title: 'Preview' },
    })
  );
  await page.setViewportSize({ width: 1366, height: 900 });
  assert.equal(await page.locator('.preview h1').innerText(), 'Preview');
  await page.getByText('Reset', { exact: true }).click();
  assert.deepEqual(JSON.parse(await draft.inputValue()), data);
  await page.getByText('Undo replacement').click();
  assert.equal(JSON.parse(await draft.inputValue()).dashboard.title, 'Preview');
  await page.locator('input[type=file]').setInputFiles({
    name: 'links.html',
    mimeType: 'text/html',
    buffer: Buffer.from(
      '<a href="https://example.com">Example</a><a href="javascript:alert(0)">Skip</a>'
    ),
  });
  await page.getByRole('heading', { name: 'Bookmarks' }).waitFor();
  const download = page.waitForEvent('download');
  await page.getByText('Download JSON').click();
  const file = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.equal(file.services.length, 1);
  assert.equal(file.services[0].name, 'Example');
  await page.locator('input[type=file]').setInputFiles('examples/personal.json');
  await page.getByRole('heading', { name: 'Home base' }).waitFor();

  await page.getByText('Reset', { exact: true }).click();
  const seedConfig = structuredClone(data);
  seedConfig.dashboards[0].dashboard.title = 'Edited seed';
  const record = {
    mode: 'protected',
    config: data,
    seedConfig,
    drift: 'changed',
    edited: true,
    etag: '"old"',
  };
  await page.route('**/config.json', (r) =>
    r.fulfill({ json: seedConfig, headers: { 'X-Dashly-Storage': 'sqlite' } })
  );
  let request;
  await page.route('**/storage.json', (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ json: record });
    request = r.request();
    return r.fulfill({ status: 412 });
  });
  await page.reload();
  await page.addScriptTag({ path: axe });
  await page.getByRole('button', { name: 'Review changes' }).click();
  const modal = page.locator('dialog[open]');
  await modal.getByText('dashboards[0].dashboard.title').waitFor();
  await audit();
  await modal.getByText('Load seed into draft').click();
  assert.deepEqual(JSON.parse(await draft.inputValue()), seedConfig);
  await page.getByText('Save to SQLite', { exact: true }).click();
  await modal.getByLabel('Write token').fill('browser-test');
  await audit();
  await modal.getByText('Confirm save').click();
  await modal.getByText(/Download your draft/).waitFor();
  assert.equal(request.headers()['if-match'], record.etag);
  assert.equal(request.headers()['x-accept-seed'], 'reviewed');
  assert.equal(await modal.getByLabel('Write token').inputValue(), '');
  await page.keyboard.press('Escape');
  assert.deepEqual(JSON.parse(await draft.inputValue()), seedConfig);
  assert.equal(request.headers().authorization, 'Bearer browser-test');
  record.mode = 'open';
  record.drift = 'none';
  await page.getByText('Reset', { exact: true }).click();
  await page.reload();
  await page.locator('.config-open').click();
  await page.getByText('Edit config').click();
  await page.getByText('Save to SQLite', { exact: true }).click();
  assert.equal(await modal.getByLabel('Write token').count(), 0);
  await modal.getByText('Confirm save').click();
  await modal.getByText(/Download your draft/).waitFor();
  assert.equal(request.headers().authorization, undefined);
  record.mode = 'readonly';
  await page.reload();
  await page.getByRole('heading', { name: 'Edited seed' }).waitFor();
  await page.locator('.config-open').click();
  await page.getByText('Edit config').click();
  await draft.waitFor();
  assert.equal(await page.getByText('Save to SQLite', { exact: true }).count(), 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
