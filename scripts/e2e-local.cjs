/* E2e voor de modus "Kies een map op je computer".
   - Chrome/Edge-pad: showDirectoryPicker wordt nagespeeld met een echte map in de browseropslag (OPFS),
     zodat removeEntry echt iets verwijdert en de test kan controleren wat er nog staat.
   - Andere browsers: showDirectoryPicker bestaat niet; de map komt via <input webkitdirectory>.
   Wordt aangeroepen vanuit scripts/e2e.cjs. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };
const FILES = ['Kopie van verslag.docx', 'verslag.docx', 'setup.exe', 'foto.jpg'];

function track(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

async function swipeAll(page, wegCount) {
  await page.waitForURL(/swipen/);
  await page.locator('.deck__card--top').waitFor();
  const total = Number((await page.locator('.status__pos').innerText()).match(/van (\d+)/)[1]);
  for (let i = 0; i < total; i++) {
    await page.locator('.deck__actions').getByRole('button', { name: i < wegCount ? 'Weg' : 'Bewaar' }).click();
    await page.waitForTimeout(330);
  }
  await page.waitForURL(/samenvatting/);
  return total;
}

/** Chrome/Edge: kiezen, swipen, bevestigen, echt verwijderen en controleren. */
async function localDeleteJourney(browser, name, ctxOpts, BASE, OUT) {
  const ctx = await browser.newContext({ ...ctxOpts, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
  await ctx.addInitScript((names) => {
    window.showDirectoryPicker = async () => {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('SHIFT-test', { create: true });
      for (const n of [...names, '.DS_Store']) {
        const w = await (await dir.getFileHandle(n, { create: true })).createWritable();
        await w.write('x'.repeat(1000 + n.length));
        await w.close();
      }
      return dir;
    };
  }, FILES);
  const page = await ctx.newPage();
  const errors = track(page);
  const shot = (n, full = false) => page.screenshot({ path: path.join(OUT, `${name}-map-${n}.png`), fullPage: full });

  await page.goto(BASE + '#/');
  await page.getByRole('button', { name: 'Kies een map op je computer' }).click();
  await page.waitForURL(/eigen-map/);
  await page.getByText('Aan het eind kun je de app bestanden laten verwijderen', { exact: false }).waitFor();
  await shot('01-kiezen', true);
  await page.getByRole('button', { name: 'Kies een map', exact: true }).click();

  const total = await swipeAll(page, 2);
  assert(total === 4, 'vier bestanden, .DS_Store overgeslagen: ' + total);
  assert(await page.getByText('Eigen map: SHIFT-test').isVisible(), 'bron-label eigen map');
  await page.getByRole('button', { name: 'Verwijder nu van je computer' }).click();

  await page.waitForURL(/bevestigen/);
  await page.getByRole('heading', { name: 'Deze bestanden worden verwijderd.' }).waitFor();
  const btn = page.getByRole('button', { name: 'Verwijder definitief (2)' });
  assert(await btn.isDisabled(), 'knop uit tot "ik begrijp het" is aangevinkt');
  await page.getByText('Ik begrijp dat deze bestanden echt weg zijn.').click();
  await shot('02-bevestigen', true);
  await btn.click();
  await page.getByRole('heading', { name: '2 bestanden verwijderd.' }).waitFor();
  await shot('03-resultaat', true);

  const left = await page.evaluate(async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('SHIFT-test');
    const out = [];
    for await (const k of dir.keys()) out.push(k);
    return out.sort();
  });
  assert(left.length === 3 && left.includes('.DS_Store'), 'twee echt verwijderd, rest staat er nog: ' + left.join(', '));

  await page.getByRole('button', { name: 'Verder' }).click();
  await page.waitForURL(/plannen/);
  await page.getByRole('button', { name: 'Klaar' }).click().catch(() => {});
  await page.waitForURL(/klaar/).catch(() => {});
  await page.goto(BASE + '#/');
  await page.reload();
  await page.getByText('Voorbeeldgegevens').first().waitFor();
  await ctx.close();
  return errors;
}

/** Andere browsers: map kiezen via webkitdirectory, swipen, en aan het eind een lijst om zelf te verwijderen. */
async function localListJourney(browser, name, ctxOpts, BASE, OUT) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shift-'));
  const dir = path.join(tmp, 'Downloads');
  fs.mkdirSync(path.join(dir, 'oud'), { recursive: true });
  for (const n of FILES) fs.writeFileSync(path.join(dir, n), 'x'.repeat(2000));
  fs.writeFileSync(path.join(dir, 'oud', 'scriptie_v1.pdf'), 'x'.repeat(5000));

  const ctx = await browser.newContext({ ...ctxOpts, acceptDownloads: true, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
  await ctx.addInitScript(() => {
    Object.defineProperty(window, 'showDirectoryPicker', { value: undefined, configurable: true });
  });
  const page = await ctx.newPage();
  const errors = track(page);
  const shot = (n, full = false) => page.screenshot({ path: path.join(OUT, `${name}-lijst-${n}.png`), fullPage: full });

  await page.goto(BASE + '#/eigen-map');
  await page.getByText('In deze browser kan de app zelf niets verwijderen', { exact: false }).waitFor();
  await shot('01-kiezen', true);
  await page.locator('[data-testid=kies-map]').setInputFiles(dir);

  const total = await swipeAll(page, 3);
  assert(total === 5, 'vijf bestanden uit map en submap: ' + total);
  await shot('02-samenvatting', true);
  await page.getByRole('button', { name: 'Bekijk je opruimlijst' }).click();
  await page.waitForURL(/opruimen/);
  await page.getByRole('heading', { name: 'Verwijder ze nu van je computer.' }).waitFor();
  assert(await page.getByText('Echt opgeruimd: 0 van 3').isVisible(), 'drie op de lijst');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download de lijst' }).click();
  const txt = fs.readFileSync(await (await dl).path(), 'utf8');
  assert(txt.trim().split(/\r?\n/).length === 3 && txt.includes('Downloads/'), 'lijst met paden: ' + txt);
  await page.locator('.checklist input[type=checkbox]').nth(0).check();
  await page.getByText('Echt opgeruimd: 1 van 3').waitFor();
  await shot('03-lijst', true);
  // De bevestig-route verwijdert in deze browser niets
  await page.goto(BASE + '#/bevestigen');
  await page.getByRole('heading', { name: 'In deze browser verwijdert de app niets.' }).waitFor();
  await ctx.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  return errors;
}

module.exports = { localDeleteJourney, localListJourney };
