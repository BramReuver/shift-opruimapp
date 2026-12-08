/* End-to-end test van de volledige gebruikersreis + onderzoeksomgeving.
   Gebruik: npm run build && npx vite preview --port 4173 &  node scripts/e2e.cjs
   Screenshots komen in test-results/. */
const { chromium, devices } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.BASE || 'http://localhost:4173/';
const OUT = path.join(__dirname, '../test-results');
fs.mkdirSync(OUT, { recursive: true });

const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };

async function journey(browser, name, ctxOpts) {
  const ctx = await browser.newContext({ ...ctxOpts, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const shot = (n, full = false) => page.screenshot({ path: path.join(OUT, `${name}-${n}.png`), fullPage: full });

  // Fase 1 — melding
  await page.goto(BASE + '#/');
  await page.getByRole('alertdialog').waitFor();
  await page.waitForTimeout(700);
  await shot('01-melding');
  // Niet nu → snooze
  await page.getByRole('button', { name: 'Niet nu' }).click();
  await page.getByText('Prima, geen probleem.').waitFor();
  await shot('01b-niet-nu');
  await page.getByRole('button', { name: 'Melding opnieuw tonen' }).click();
  await page.getByRole('tab', { name: 'Telefoon' }).click();
  await page.getByRole('alertdialog').waitFor();
  await page.waitForTimeout(700);
  await shot('01c-telefoon');
  await page.getByRole('tab', { name: 'Brightspace' }).click();
  await page.getByRole('button', { name: 'Start met opruimen' }).first().waitFor();
  await page.waitForTimeout(1000);
  await page.getByRole('alertdialog').getByRole('button', { name: /Start met opruimen/ }).click();

  // Fase 2 — campagne
  await page.waitForURL(/campagne\?bron=brightspace/);
  await page.waitForTimeout(600);
  await shot('02-campagne', true);
  await page.getByRole('button', { name: /Start met opruimen/ }).first().click();

  // Fase 3 — inzicht
  await page.waitForURL(/inzicht/);
  await page.waitForTimeout(1000);
  await shot('03-inzicht', true);
  await page.getByLabel(/2-minutenklok/).check();
  await page.getByRole('button', { name: /Schakel naar de 1/ }).click();

  // Fase 4/5 — versnelling 1 via voorstel
  await page.waitForURL(/schakelen/);
  await page.getByRole('heading', { name: 'Losse rommel' }).waitFor();
  await shot('04-gear1-intro');
  await page.getByRole('button', { name: /Bekijk ons voorstel/ }).click();
  await shot('05-gear1-voorstel', true);
  await page.getByRole('button', { name: 'Bevestig keuzes' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ja, klopt' }).click();
  await page.getByRole('button', { name: /Schakel naar de 2/ }).waitFor();
  await shot('06-gear1-klaar');
  await page.getByRole('button', { name: /Schakel naar de 2/ }).click();

  // Versnelling 2 — één voor één, eerst vegen
  await page.getByRole('heading', { name: /Oude versies/ }).waitFor();
  await page.getByRole('button', { name: /Eén voor één/ }).click();
  const top = page.locator('.deck__top');
  await top.waitFor();
  const box = await top.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 70, box.y + 64, { steps: 5 });
  await shot('07-swipe-bezig');
  await page.mouse.move(box.x + box.width / 2 - 180, box.y + 70, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  // Terugdraaien en opnieuw
  await page.getByRole('button', { name: 'Vorige keuze terugdraaien' }).click();
  await page.waitForTimeout(300);
  for (let i = 0; i < 12; i++) {
    const done = await page.getByRole('button', { name: /Schakel naar de 3/ }).isVisible().catch(() => false);
    if (done) break;
    if (ctxOpts.isMobile) await page.locator('.deck__actions').getByRole('button', { name: i % 3 === 2 ? 'Bewaren' : 'Opruimen' }).click({ force: true });
    else await page.keyboard.press(i % 3 === 2 ? 'ArrowRight' : 'ArrowLeft');
    await page.waitForTimeout(350);
  }
  await page.getByRole('button', { name: /Schakel naar de 3/ }).click();

  // Versnelling 3 — voorstel, één aanpassing
  await page.getByRole('heading', { name: 'Gedeeld met anderen' }).waitFor();
  await page.getByRole('button', { name: /Bekijk ons voorstel/ }).click();
  await page.locator('.plist__row').first().getByRole('radio', { name: 'Bewaren' }).check();
  await page.getByRole('button', { name: 'Bevestig keuzes' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ja, klopt' }).click();
  await page.getByRole('button', { name: /Schakel naar de 4/ }).click();

  // Versnelling 4 — geen voorstel
  await page.getByRole('heading', { name: 'Even over nadenken' }).waitFor();
  assert(!(await page.getByRole('button', { name: /Bekijk ons voorstel/ }).isVisible()), 'gear 4 should not offer proposal');
  await page.getByRole('button', { name: /Eén voor één/ }).click();
  await shot('08-gear4-vel');
  const seq = ['Later', 'Bewaren', 'Opruimen', 'Bewaren', 'Opruimen'];
  for (const s of seq) {
    if (await page.getByRole('button', { name: /Naar je overzicht/ }).isVisible().catch(() => false)) break;
    await page.locator('.deck__actions').getByRole('button', { name: s }).click({ force: true });
    await page.waitForTimeout(350);
  }
  await page.getByRole('button', { name: /Naar je overzicht/ }).click();

  // Fase 6 — overzicht
  await page.waitForURL(/overzicht/);
  await shot('09-overzicht', true);
  await page.getByRole('button', { name: 'Simuleer opruimen' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Simuleer' }).click();
  await page.getByRole('button', { name: 'Gedaan' }).waitFor();
  // Zelf-gerapporteerd: één bestand afvinken
  await page.getByRole('button', { name: 'Ik heb OneDrive al open' }).click();
  await page.locator('.manual input[type=checkbox]').first().check();
  await shot('10-overzicht-na', true);
  await page.getByRole('button', { name: /Bekijk je resultaat/ }).click();

  // Fase 7 — resultaat
  await page.waitForURL(/resultaat/);
  await page.waitForTimeout(1100);
  await shot('11-resultaat', true);
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Zet in mijn agenda/ }).click();
  const d = await dl;
  const ics = fs.readFileSync(await d.path(), 'utf8');
  assert(ics.includes('BEGIN:VEVENT') && ics.includes('SUMMARY:Even terugschakelen'), 'ics content');
  await page.getByText('Gepland.').waitFor();
  const ledger = await page.locator('.ledger').innerText();
  assert(/Zelf verwijderd in OneDrive\s+1/.test(ledger), 'self-reported count 1: ' + ledger);

  // Persistentie na herladen
  await page.reload();
  await page.getByText('Gepland.').waitFor();
  const tally = await page.locator('.tally').innerText();
  assert(tally.includes('25'), 'reviewed all 25 after reload: ' + tally);

  await ctx.close();
  return errors;
}

async function research(browser, name, ctxOpts) {
  const ctx = await browser.newContext({ ...ctxOpts, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (n, full = false) => page.screenshot({ path: path.join(OUT, `${name}-${n}.png`), fullPage: full });

  await page.goto(BASE + '#/onderzoek');
  await page.getByLabel('Toegangscode').fill('fout');
  await page.getByRole('button', { name: 'Openen' }).click();
  await page.getByText('Onjuiste code.').waitFor();
  await page.getByLabel('Toegangscode').fill('shift2026');
  await page.getByRole('button', { name: 'Openen' }).click();

  // Dashboard zonder data mag geen cijfers tonen
  await page.goto(BASE + '#/onderzoek/dashboard');
  await page.getByText('Nog geen echte testdata.').waitFor();
  await page.goto(BASE + '#/onderzoek');

  await page.getByLabel('Variant prototype A').selectOption('A2');
  await page.getByRole('button', { name: 'Maak aan en start' }).click();
  await page.getByRole('button', { name: 'Start sessie' }).click();
  await page.getByLabel(/doe vrijwillig mee/).check();
  await page.getByRole('button', { name: 'Beginnen' }).click();
  // A2: raad eerst
  await page.getByLabel('Jouw schatting in procenten').fill('25');
  await shot('r01-raad');
  await page.getByRole('button', { name: 'Laat zien' }).click();
  await page.getByText(/Jij gokte/).waitFor();
  await page.getByRole('button', { name: /Bekijk de bestanden/ }).click();
  for (let i = 0; i < 6; i++) { await page.locator('.deck__actions').getByRole('button', { name: i % 2 ? 'Bewaren' : 'Opruimen' }).click({ force: true }); await page.waitForTimeout(300); }
  await page.getByRole('button', { name: 'Ik ben klaar' }).click();
  await page.getByRole('button', { name: /Ruim 3 bestanden op/ }).click();
  // Vragen
  for (const g of ['vrijwilligheid', 'bereidheid']) await page.locator(`input[name=${g}][value="6"]`).check({ force: true });
  await page.getByRole('button', { name: 'Verder' }).click();
  // Vier meldingen
  for (let i = 0; i < 4; i++) {
    await page.getByText(`Melding ${i + 1} van 4`).waitFor();
    if (i === 0) await shot('r02-melding', true);
    for (const k of ['opvallend', 'geloofwaardig', 'klikintentie']) await page.locator(`input[name$="-${k}"][value="${5 + (i % 3)}"]`).check({ force: true });
    await page.getByRole('button', { name: i < 3 ? 'Volgende melding' : 'Verder' }).click();
  }
  await page.locator('.fav').nth(2).click();
  await shot('r03-favoriet', true);
  await page.getByRole('button', { name: 'Afronden' }).click();
  await page.getByText('Dank je wel!').waitFor();

  await page.goto(BASE + '#/onderzoek/dashboard');
  await page.locator('.kpis').waitFor();
  await shot('r04-dashboard-echt', true);
  const kpi = await page.locator('.kpis').innerText();
  assert(/Deelnemers\s+1/.test(kpi), 'one participant: ' + kpi);
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV: sessies' }).click();
  const csv = fs.readFileSync(await (await dl).path(), 'utf8');
  assert(csv.includes('herkomst;') && csv.includes('echt;'), 'csv real');

  // Gesimuleerd blijft gescheiden
  await page.goto(BASE + '#/onderzoek');
  await page.getByRole('button', { name: /Genereer 40 gesimuleerde sessies/ }).click();
  await page.getByText('Gesimuleerde data.', { exact: false }).first().waitFor();
  await shot('r05-dashboard-sim', true);
  await page.getByRole('tab', { name: 'Echte testdata' }).click();
  await page.waitForFunction(() => !document.querySelector('.simbanner'));
  const kpi2 = await page.locator('.kpis').innerText();
  assert(/Deelnemers\s+1/.test(kpi2), 'real still 1 after sim: ' + kpi2);
  await ctx.close();
  return errors;
}

(async () => {
  const browser = await chromium.launch();
  const runs = [
    ['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }],
    ['mobiel', { ...devices['iPhone 13'] }],
  ];
  let fail = false;
  for (const [n, o] of runs) {
    for (const [label, fn] of [['reis', journey], ['onderzoek', research]]) {
      try {
        const errs = await fn(browser, `${n}`, o);
        console.log(`✓ ${n} ${label}${errs.length ? `  (console: ${errs.join(' | ')})` : ''}`);
        if (errs.length) fail = true;
      } catch (e) {
        fail = true;
        for (const c of browser.contexts()) for (const pg of c.pages()) await pg.screenshot({ path: path.join(OUT, `FAIL-${n}-${label}.png`) }).catch(() => {});
        console.log(`✗ ${n} ${label}: ${e.message.split('\n').slice(0,6).join(' ⏎ ')}`);
      }
    }
  }
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
