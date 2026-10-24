// Optional integration check: npm install --no-save playwright
// Then: npx playwright install chromium && npm run test:browser
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const server = spawn(process.env.ATLANTICADOR_PYTHON || 'python', ['serve.py', '--port', '18787'], { cwd: root });
let browser;
const errors = [];
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Servidor não iniciou em 10 segundos')), 10000);
    server.stdout.once('data', () => { clearTimeout(timer); resolve(); });
    server.once('error', error => { clearTimeout(timer); reject(error); });
    server.once('exit', code => { clearTimeout(timer); reject(new Error(`Servidor encerrou: ${code}`)); });
  });
  browser = await chromium.launch({ headless: true, ...(process.env.ATLANTICADOR_BROWSER_PATH ? { executablePath: process.env.ATLANTICADOR_BROWSER_PATH } : {}) });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', error => errors.push(error.message));
  // Test behavior independently of external tile providers.
  await page.route(/https:\/\/.*(?:opentopomap|openstreetmap)\.org\/.*\.png/, route => route.fulfill({
    contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64'),
  }));
  await page.goto('http://127.0.0.1:18787');
  await page.waitForSelector('.military-marker');
  assert.equal(await page.locator('.military-marker').count(), 8);
  assert.match(await page.locator('#visible-count').innerText(), /^13 \/ 13/);
  await page.getByRole('checkbox', { name: 'Exibir Partido Azul', exact: true }).uncheck();
  assert.match(await page.locator('#visible-count').innerText(), /^8 \/ 13/);
  let rootFolder = page.locator('details.root-folder').filter({ hasText: 'Partido Azul' }).first();
  await rootFolder.getByText('Movimento e Manobra', { exact: true }).click();
  await rootFolder.getByText('Elementos terrestres', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Exibir Grupo Aurora', exact: true }).check();
  assert.equal(await page.getByRole('checkbox', { name: 'Exibir Partido Azul', exact: true }).evaluate(element => element.indeterminate), true);
  await page.locator('#layer-tree').getByRole('button', { name: 'Grupo Aurora', exact: true }).click();
  assert.equal(await page.locator('#inspector').isVisible(), true);
  assert.equal(await page.locator('#inspector-title').innerText(), 'Grupo Aurora');
  await page.selectOption('#perspective', 'vermelho');
  assert.equal(await page.locator('#inspector').isVisible(), false);
  assert.match(await page.locator('#visible-count').innerText(), /^7 \/ 7/);
  assert.equal(await page.locator('.military-marker').count(), 4);
  await page.locator('#search').fill('logistica');
  assert.match(await page.locator('#visible-count').innerText(), /^1 \/ 7/);
  await page.locator('#search').fill('zzzz');
  assert.equal(await page.locator('.military-marker').count(), 0);
  await page.locator('#search').fill('');
  await page.selectOption('#basemap', 'none');
  assert.equal(await page.locator('#map-warning').isVisible(), false);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForSelector('.military-marker');
  assert.equal(await page.locator('#layers-panel').isVisible(), false);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.locator('#toggle-layers').click();
  assert.equal(await page.locator('#layers-panel').isVisible(), true);
  await page.locator('#search').fill('aurora');
  rootFolder = page.locator('details.root-folder').filter({ hasText: 'Partido Azul' }).first();
  await rootFolder.getByText('Movimento e Manobra', { exact: true }).click();
  await rootFolder.getByText('Elementos terrestres', { exact: true }).click();
  await page.locator('#layer-tree').getByRole('button', { name: 'Grupo Aurora', exact: true }).click();
  assert.equal(await page.locator('#layers-panel').isVisible(), false);
  assert.equal(await page.locator('#inspector').isVisible(), true);
  await page.locator('#close-inspector').click();
  await page.locator('#toggle-legend').click();
  await page.selectOption('#basemap-mobile', 'none');
  assert.equal(await page.locator('#basemap').inputValue(), 'none');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(errors, []);
  console.log('PASS: desktop/celular; árvore, seleção parcial, foco, perspectivas, busca e detalhes. Sem erros JS.');
} finally {
  if (browser) await browser.close();
  server.kill();
}
