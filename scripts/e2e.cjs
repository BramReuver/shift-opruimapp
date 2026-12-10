/* End-to-end test van de studentflow (swipen), de onderzoeksomgeving, de modus "Eigen map" en de modus "Eigen OneDrive".
   Gebruik: npm run build && npm run e2e:build-live && (npx vite preview --port 4173 &) && node scripts/e2e.cjs
   - De gewone build heeft geen client-id: de demo moet dan ongewijzigd werken.
   - dist-e2e/ is gebouwd met nep-inloggen en een nep-Graph op localhost (scripts/fake-graph.cjs).
   Screenshots komen in test-results/ (SHOTS=docs/screenshots om de docs bij te werken). */
const { chromium, devices } = require('playwright');
const fs = require('node:fs');
const { liveJourney, withLive } = require('./e2e-live.cjs');
const { localDeleteJourney, localListJourney } = require('./e2e-local.cjs');
const path = require('node:path');

const BASE = process.env.BASE || 'http://localhost:4173/';
const OUT = path.resolve(process.env.SHOTS || path.join(__dirname, '../test-results'));
fs.mkdirSync(OUT, { recursive: true });

const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };

function track(page) {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

const pos = async (page) => (await page.locator('.status__pos').innerText()).replace(/\s+/g, ' ').trim();

async function drag(page, dx, dy) {
  const card = page.locator('.deck__card--top');
  const b = await card.boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx * 0.6, y + dy * 0.6, { steps: 6 });
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  return async () => { await page.mouse.up(); await page.waitForTimeout(380); };
}

async function act(page, name) {
  await page.locator('.deck__actions').getByRole('button', { name }).click();
  await page.waitForTimeout(330);
}

async function journey(browser, name, ctxOpts) {
  const ctx = await browser.newContext({ ...ctxOpts, acceptDownloads: true, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
  const page = await ctx.newPage();
  const errors = track(page);
  const shot = (n, full = false) => page.screenshot({ path: path.join(OUT, `${name}-${n}.png`), fullPage: full });

  // 1 — Start (via een campagnekanaal)
  await page.goto(BASE + '#/?bron=narrowcasting');
  await page.getByText('Duurt ongeveer 3 minuten').waitFor();
  // Zonder client-id: eigen OneDrive uitgeschakeld, met uitleg; de demo werkt gewoon.
  assert(await page.getByRole('button', { name: 'Gebruik mijn eigen OneDrive' }).isDisabled(), 'eigen OneDrive uit zonder client-id');
  assert(await page.getByText(/niet ingesteld \(geen client-id\)/).isVisible(), 'uitleg zonder client-id');
  await page.waitForTimeout(700);
  await shot('01-start');
  assert(await page.getByText('Studentenprototype SHIFT, geen officiële Saxion-app.').isVisible(), 'disclaimer op start');
  await page.getByRole('button', { name: 'Start', exact: true }).click();

  // 2 — Swipen
  await page.waitForURL(/swipen/);
  await page.locator('.deck__card--top').waitFor();
  assert((await pos(page)) === '1 van 15', 'positie 1 van 15: ' + (await pos(page)));
  assert((await page.locator('.status__weg').innerText()).includes('0 MB'), 'nog 0 MB weg');
  await page.waitForTimeout(400);
  await shot('02-swipen');

  // Slepen naar links: label WEG verschijnt tijdens het slepen
  let release = await drag(page, -150, 6);
  assert(await page.locator('.stamp--opruimen').isVisible(), 'WEG-label tijdens slepen');
  await shot('03-slepen-weg');
  await release();
  assert((await pos(page)) === '2 van 15', 'na swipe links: ' + (await pos(page)));
  const weg1 = await page.locator('.status__weg').innerText();
  assert(!weg1.includes('0 MB'), 'MB-teller loopt op: ' + weg1);

  // Kort slepen = terugveren, geen keuze
  release = await drag(page, 40, 0);
  await release();
  assert((await pos(page)) === '2 van 15', 'kleine sleep telt niet');

  // Slepen omhoog = Later, naar rechts = Bewaar
  release = await drag(page, 0, -160);
  assert(await page.locator('.stamp--later').isVisible(), 'LATER-label');
  await release();
  release = await drag(page, 170, 0);
  assert(await page.locator('.stamp--bewaren').isVisible(), 'BEWAAR-label');
  await release();
  assert((await pos(page)) === '4 van 15', 'drie keuzes: ' + (await pos(page)));

  // Ongedaan maken
  await page.getByRole('button', { name: /Ongedaan maken/ }).click();
  await page.waitForTimeout(300);
  assert((await pos(page)) === '3 van 15', 'undo: ' + (await pos(page)));

  // Toetsenbord (zonder slepen)
  await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(330);
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(330);
  await page.keyboard.press('z'); await page.waitForTimeout(330);
  assert((await pos(page)) === '4 van 15', 'toetsen + z: ' + (await pos(page)));

  // Rest met knoppen
  const seq = ['Weg', 'Bewaar', 'Weg', 'Later', 'Bewaar', 'Weg', 'Bewaar', 'Weg', 'Bewaar', 'Bewaar', 'Weg', 'Bewaar'];
  for (const s of seq) {
    if (page.url().includes('samenvatting')) break;
    await act(page, s);
  }

  // Herladen halverwege zou al bewaard zijn; nu samenvatting
  await page.waitForURL(/samenvatting/);
  await page.waitForTimeout(1200);
  await shot('04-samenvatting', true);
  const tally = (await page.locator('.tally3').innerText()).replace(/\s+/g, ' ');
  // slepen: weg+later (bewaar ongedaan), toetsen: bewaar (weg ongedaan), knoppen: 5 weg, 6 bewaar, 1 later
  assert(/6 weg 7 bewaard 2 later/.test(tally), 'tellingen: ' + tally);
  assert(await page.getByText('[x] kWh').isVisible(), 'kWh als placeholder');

  // Later-stapel opnieuw bekijken → terug naar swipen met 2 kaarten
  await page.getByRole('button', { name: /Later-stapel nu bekijken \(2\)/ }).click();
  await page.waitForURL(/swipen/);
  await act(page, 'Weg');
  await act(page, 'Bewaar');
  await page.waitForURL(/samenvatting/);
  await page.waitForTimeout(1100);
  const tally2 = (await page.locator('.tally3').innerText()).replace(/\s+/g, ' ');
  assert(/7 weg 8 bewaard 0 later/.test(tally2), 'na later-stapel: ' + tally2);
  await page.getByRole('button', { name: 'Verwijder nu in OneDrive' }).click();

  // 4 — OneDrive-checklist
  await page.waitForURL(/opruimen/);
  await page.getByText('Echt opgeruimd: 0 van 7').waitFor();
  const od = page.getByRole('link', { name: /Open OneDrive/ });
  assert((await od.getAttribute('target')) === '_blank', 'OneDrive in nieuw venster');
  await page.locator('.checklist input[type=checkbox]').nth(0).check();
  await page.locator('.checklist input[type=checkbox]').nth(2).check();
  await page.getByText('Echt opgeruimd: 2 van 7').waitFor();
  await shot('05-onedrive', true);
  await page.getByRole('button', { name: /Verder, de rest doe ik later/ }).click();

  // 5 — Plannen
  await page.waitForURL(/plannen/);
  assert(await page.getByRole('button', { name: 'Klaar' }).isDisabled(), 'Klaar uit zonder moment');
  await page.getByText('Vrijdag 16:00', { exact: false }).first().click();
  await page.getByText(/Als .*, dan ruim ik 3 minuten op\./).waitFor();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Zet in mijn agenda' }).click();
  const ics = fs.readFileSync(await (await dl).path(), 'utf8');
  assert(ics.includes('BEGIN:VEVENT') && ics.includes('3 minuten opruimen'), 'ics-inhoud');
  assert(/DTSTART[^\n]*T1[45]0000/.test(ics), 'vrijdag 16:00 lokale tijd in ics: ' + (ics.match(/DTSTART[^\n]*/) || [''])[0]);
  await page.getByRole('status').getByText(/Herinnering gezet/).waitFor();
  await shot('06-plannen', true);
  await page.getByRole('button', { name: 'Klaar' }).click();

  // 6 — Bedankt
  await page.waitForURL(/klaar/);
  await page.getByRole('heading', { name: 'Dank je wel!' }).waitFor();
  const list = await page.locator('.thanks__list').innerText();
  assert(/Bekeken: 15 van 15/.test(list) && /Echt opgeruimd: 2 van 7/.test(list), 'bedankt-lijst: ' + list);
  await shot('07-klaar');

  // Persistentie na herladen
  await page.reload();
  await page.getByRole('heading', { name: 'Dank je wel!' }).waitFor();
  assert(/Echt opgeruimd: 2 van 7/.test(await page.locator('.thanks__list').innerText()), 'na herladen');

  // Kanalen + melding leiden naar het startscherm
  await page.getByRole('button', { name: /Opnieuw beginnen/ }).click();
  await page.goto(BASE + '#/melding');
  await page.getByRole('alertdialog').waitFor();
  await page.waitForTimeout(700);
  await shot('08-melding');
  await page.getByRole('alertdialog').getByRole('button', { name: /Start/ }).first().click();
  await page.waitForURL(/#\/\?bron=/);
  await page.getByText('Duurt ongeveer 3 minuten').waitFor();
  await page.goto(BASE + '#/kanalen');
  await page.waitForTimeout(500);
  await shot('09-kanalen', true);

  await ctx.close();
  return errors;
}

/** Reduced motion: de flow moet zonder animaties en zonder slepen werken. */
async function reducedMotion(browser, name, ctxOpts) {
  const ctx = await browser.newContext({ ...ctxOpts, reducedMotion: 'reduce', timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
  const page = await ctx.newPage();
  const errors = track(page);
  await page.goto(BASE + '#/');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.locator('.deck__card--top').waitFor();
  // Alleen met Tab + Enter
  for (let i = 0; i < 15; i++) {
    const btn = page.locator('.deck__actions').getByRole('button', { name: i % 2 ? 'Bewaar' : 'Weg' });
    await btn.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(320);
  }
  await page.waitForURL(/samenvatting/);
  const tally = (await page.locator('.tally3').innerText()).replace(/\s+/g, ' ');
  assert(/8 weg 7 bewaard 0 later/.test(tally), 'reduced motion tellingen: ' + tally);
  await ctx.close();
  return errors;
}

async function runVariant(page, variant, shot) {
  await page.goto(BASE + '#/onderzoek');
  await page.getByLabel('Variant prototype A').selectOption(variant);
  await page.getByRole('button', { name: 'Maak aan en start' }).click();
  await page.getByRole('button', { name: 'Start sessie' }).click();
  await page.getByLabel(/doe vrijwillig mee/).check();
  await page.getByRole('button', { name: 'Beginnen' }).click();

  if (variant === 'A1') {
    await page.locator('.bignum__n').waitFor();
    await shot('r-a1-getal');
    await page.getByRole('button', { name: /Bekijk ze één voor één/ }).click();
    for (const s of ['Weg', 'Bewaar', 'Weg', 'Later']) await act(page, s);
    await page.getByRole('button', { name: 'Ik ben klaar' }).click();
  }
  if (variant === 'A2') {
    await page.getByLabel('Jouw schatting').fill('500');
    await shot('r-a2-raden');
    await page.getByRole('button', { name: 'Laat zien' }).click();
    await page.getByText(/Jij gokte/).waitFor();
    await page.getByText(/meer dan je dacht/).waitFor();
    await shot('r-a2-onthulling');
    await page.getByRole('button', { name: /Bekijk ze één voor één/ }).click();
    for (const s of ['Weg', 'Weg', 'Bewaar']) await act(page, s);
    await page.getByRole('button', { name: 'Ik ben klaar' }).click();
  }
  if (variant === 'A3') {
    await page.getByText(/Wij stellen deze 6 voor/).waitFor();
    await page.getByRole('button', { name: /Bevestig \(6 weg\)/ }).waitFor();
    // Eén voorstel corrigeren naar Bewaar
    await page.locator('.seg3').first().getByRole('radio', { name: 'Bewaar' }).check();
    await page.getByRole('button', { name: /Bevestig \(5 weg\)/ }).waitFor();
    await shot('r-a3-voorstel', true);
    await page.getByRole('button', { name: /Bevestig \(5 weg\)/ }).click();
    // Daarna de overige 9 swipen of meteen klaar
    await page.getByRole('button', { name: 'Ik ben klaar' }).click();
  }
  if (variant === 'VERS') {
    await page.getByText('Versnelling 1 van 4').waitFor();
    await shot('r-vers-1');
    await page.getByRole('button', { name: 'Hele stapel weg' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Ja, alle \d+ weg/ }).click();
    await page.getByRole('button', { name: 'Schakel naar 2' }).click();
    await page.getByRole('button', { name: 'Swipe deze stapel' }).click();
    for (let i = 0; i < 20; i++) {
      if (await page.getByRole('button', { name: 'Schakel naar 3' }).isVisible().catch(() => false)) break;
      await act(page, i % 2 ? 'Bewaar' : 'Weg');
    }
    await page.getByRole('button', { name: 'Schakel naar 3' }).click();
    await shot('r-vers-3');
    await page.getByRole('button', { name: 'Ik ben klaar' }).click();
  }

  // Bevestigen
  await page.getByRole('heading', { name: 'Je opruimlijst' }).waitFor();
  const confirm = page.getByRole('button', { name: /Ruim \d+ bestanden op/ });
  const label = await confirm.innerText();
  await confirm.click();

  // Vragen + vier meldingen + favoriet
  for (const g of ['vrijwilligheid', 'bereidheid']) await page.locator(`input[name=${g}][value="6"]`).check({ force: true });
  await page.getByRole('button', { name: 'Verder' }).click();
  for (let i = 0; i < 4; i++) {
    await page.getByText(`Melding ${i + 1} van 4`).waitFor();
    if (i === 0 && variant === 'A2') await shot('r-melding', true);
    for (const k of ['opvallend', 'geloofwaardig', 'klikintentie']) await page.locator(`input[name$="-${k}"][value="${5 + (i % 3)}"]`).check({ force: true });
    await page.getByRole('button', { name: i < 3 ? 'Volgende melding' : 'Verder' }).click();
  }
  await page.locator('.fav').nth(1).click();
  await page.getByRole('button', { name: 'Afronden' }).click();
  await page.getByText('Dank je wel!').waitFor();
  return label;
}

async function research(browser, name, ctxOpts) {
  const ctx = await browser.newContext({ ...ctxOpts, acceptDownloads: true, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
  const page = await ctx.newPage();
  const errors = track(page);
  const shot = (n, full = false) => page.screenshot({ path: path.join(OUT, `${name}-${n}.png`), fullPage: full });

  await page.goto(BASE + '#/onderzoek');
  await page.getByLabel('Toegangscode').fill('fout');
  await page.getByRole('button', { name: 'Openen' }).click();
  await page.getByText('Onjuiste code.').waitFor();
  await page.getByLabel('Toegangscode').fill(process.env.CODE || 'shift2026');
  await page.getByRole('button', { name: 'Openen' }).click();

  await page.goto(BASE + '#/onderzoek/dashboard');
  await page.getByText('Nog geen echte testdata.').waitFor();

  const labels = {};
  for (const v of ['A1', 'A2', 'A3', 'VERS']) labels[v] = await runVariant(page, v, shot);
  assert(labels.A3.includes('Ruim 5'), 'A3 bevestigt 5: ' + labels.A3);

  await page.goto(BASE + '#/onderzoek/dashboard');
  await page.locator('.kpis').waitFor();
  await shot('r-dashboard', true);
  const kpi = await page.locator('.kpis').innerText();
  assert(/Deelnemers\s+4/.test(kpi), 'vier deelnemers: ' + kpi);
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV: sessies' }).click();
  const csv = fs.readFileSync(await (await dl).path(), 'utf8');
  const head = csv.split('\n')[0];
  for (const col of ['a2_schatting', 'a2_kloof', 'a3_vinkjes_weggehaald', 'vers_hele_stapels_weg']) assert(head.includes(col), 'csv-kolom ' + col);
  assert(csv.includes(';500;1270;770;'), 'A2-schatting en kloof in csv');

  // Gesimuleerd blijft gescheiden
  await page.goto(BASE + '#/onderzoek');
  await page.getByRole('button', { name: /Genereer 40 gesimuleerde sessies/ }).click();
  await page.getByText('Gesimuleerde data.', { exact: false }).first().waitFor();
  await page.getByRole('tab', { name: 'Echte testdata' }).click();
  await page.waitForFunction(() => !document.querySelector('.simbanner'));
  const kpi2 = await page.locator('.kpis').innerText();
  assert(/Deelnemers\s+4/.test(kpi2), 'echt blijft 4 na simulatie: ' + kpi2);
  await ctx.close();
  return errors;
}

(async () => {
  const browser = await chromium.launch();
  const scale = Number(process.env.SCALE || 1);
  const runs = [
    ['desktop', { viewport: { width: 1280, height: 860 }, deviceScaleFactor: scale }],
    ['mobiel', { ...devices['iPhone 13'] }],
  ];
  let fail = false;
  for (const [n, o] of runs) {
    for (const [label, fn] of [['flow', journey], ['reduced-motion', reducedMotion], ['onderzoek', research]]) {
      try {
        const errs = await fn(browser, n, o);
        console.log(`✓ ${n} ${label}${errs.length ? `  (console: ${errs.join(' | ')})` : ''}`);
        if (errs.length) fail = true;
      } catch (e) {
        fail = true;
        for (const c of browser.contexts()) for (const pg of c.pages()) await pg.screenshot({ path: path.join(OUT, `FAIL-${n}-${label}.png`) }).catch(() => {});
        console.log(`✗ ${n} ${label}: ${e.message.split('\n').slice(0, 6).join(' ⏎ ')}`);
      }
    }
  }
  // Eigen map op de computer: verwijderen (Chrome/Edge, alleen desktop) en de lijst (andere browsers)
  for (const [n, o] of runs) {
    const tests = n === 'desktop' ? [['eigen-map verwijderen', localDeleteJourney], ['eigen-map lijst', localListJourney]] : [['eigen-map lijst', localListJourney]];
    for (const [label, fn] of tests) {
      try {
        const errs = await fn(browser, n, o, BASE, OUT);
        console.log(`✓ ${n} ${label}${errs.length ? `  (console: ${errs.join(' | ')})` : ''}`);
        if (errs.length) fail = true;
      } catch (e) {
        fail = true;
        for (const c of browser.contexts()) for (const pg of c.pages()) await pg.screenshot({ path: path.join(OUT, `FAIL-${n}-${label.replace(/ /g, '-')}.png`) }).catch(() => {});
        console.log(`✗ ${n} ${label}: ${e.message.split('\n').slice(0, 6).join(' ⏎ ')}`);
      }
    }
  }
  // Eigen OneDrive tegen de nep-Graph
  try {
    await withLive(async () => {
      for (const [n, o] of runs) {
        try {
          const errs = await liveJourney(browser, n, o, OUT);
          console.log(`✓ ${n} eigen-onedrive${errs.length ? `  (console: ${errs.join(' | ')})` : ''}`);
          if (errs.length) fail = true;
        } catch (e) {
          fail = true;
          for (const c of browser.contexts()) for (const pg of c.pages()) await pg.screenshot({ path: path.join(OUT, `FAIL-${n}-eigen-onedrive.png`) }).catch(() => {});
          console.log(`✗ ${n} eigen-onedrive: ${e.message.split('\n').slice(0, 6).join(' ⏎ ')}`);
        }
      }
    });
  } catch (e) {
    fail = true;
    console.log(`✗ eigen-onedrive: ${e.message}`);
  }
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
