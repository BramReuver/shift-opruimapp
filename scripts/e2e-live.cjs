/* E2e voor de modus "Gebruik mijn eigen OneDrive", zonder echt account:
   - de app is gebouwd met VITE_AUTH_MODE=fake en Graph op localhost (npm run e2e:build-live → dist-e2e/);
   - scripts/fake-graph.cjs speelt Microsoft Graph na en logt elk verzoek.
   Wordt aangeroepen vanuit scripts/e2e.cjs. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const fakeGraph = require('./fake-graph.cjs');

const DIST = path.join(__dirname, '../dist-e2e');
const APP_PORT = 4175;
const GRAPH_PORT = 4174;
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); };

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
function staticServer(dir, port) {
  const s = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(dir, p);
    if (!file.startsWith(dir) || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => s.listen(port, () => r(s)));
}

const NAMES = ['Download (1).pdf', 'Verslag_v1', 'Verslag_v2', 'Schermafbeelding', 'Groepsopdracht', 'gewijzigd.xlsx', 'al-weg.txt', 'Notulen', 'Kopie van notities', 'SHIFT-test', 'Projectgroep', 'Belangrijk', 'Paspoort'];

async function graphLog() {
  return new Promise((resolve, reject) => {
    http.get(`http://localhost:${GRAPH_PORT}/__log`, (res) => {
      let b = '';
      res.on('data', (c) => (b += c));
      res.on('end', () => resolve(JSON.parse(b)));
    }).on('error', reject);
  });
}
async function graphReset() {
  await new Promise((resolve) => http.request(`http://localhost:${GRAPH_PORT}/__reset`, { method: 'POST' }, (r) => { r.resume(); r.on('end', resolve); }).end());
}

async function liveJourney(browser, name, ctxOpts, OUT) {
  await graphReset();
  const BASE = `http://localhost:${APP_PORT}/`;
  const ctx = await browser.newContext({ ...ctxOpts, timezoneId: 'Europe/Amsterdam', locale: 'nl-NL' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  const shot = (n, full = false) => page.screenshot({ path: path.join(OUT, `${name}-live-${n}.png`), fullPage: full });
  const pos = async () => (await page.locator('.status__pos').innerText()).replace(/\s+/g, ' ').trim();

  // Start: demo is de standaard, eigen OneDrive is een tweede keuze
  await page.goto(BASE + '#/');
  await page.getByText('Voorbeeldgegevens').first().waitFor();
  await page.getByRole('button', { name: 'Gebruik mijn eigen OneDrive' }).click();
  await page.waitForURL(/eigen-onedrive/);
  await page.getByText('Wat de app vraagt, en waarom').waitFor();
  await shot('01-rechten', true);

  // Organisatie vereist beheerderstoestemming (AADSTS65001)
  await page.evaluate(() => sessionStorage.setItem('fake-auth:deny-login', 'admin'));
  await page.getByRole('button', { name: 'Inloggen bij Microsoft' }).click();
  await page.getByText(/beheerder moet eerst toestemming geven/).waitFor();
  await page.getByRole('button', { name: 'Verder met de demo' }).waitFor();
  await page.evaluate(() => sessionStorage.removeItem('fake-auth:deny-login'));
  await page.getByRole('button', { name: 'Probeer een persoonlijk Microsoft-account' }).click();

  // Map kiezen: testmap staat aan en SHIFT-test is voorgeselecteerd
  await page.getByText('Ingelogd als').waitFor();
  const tm = page.getByLabel(/Alleen in één testmap werken/);
  assert(await tm.isChecked(), 'testmap standaard aan');
  await page.getByRole('radio', { name: /SHIFT-test/ }).waitFor();
  assert(await page.getByRole('radio', { name: /SHIFT-test/ }).isChecked(), 'SHIFT-test voorgeselecteerd');
  assert(!(await page.getByRole('radio', { name: /Gedeeld met mij/ }).count()), 'remoteItem-map niet kiesbaar');
  // Hele OneDrive vraagt een bewuste bevestiging
  await tm.uncheck();
  await page.getByText('Let op: hele OneDrive.').waitFor();
  assert(await page.getByRole('button', { name: 'Bestanden laden' }).isDisabled(), 'laden uit zonder bevestiging hele OneDrive');
  await tm.check();
  await shot('02-map', true);
  await page.getByRole('button', { name: 'Bestanden laden' }).click();

  // Swipen op echte bestanden
  await page.waitForURL(/swipen/);
  await page.locator('.deck__card--top').waitFor();
  const badge = await page.locator('.tag--live').innerText();
  assert(/Echte OneDrive, testmap SHIFT-test/.test(badge), 'badge: ' + badge);
  assert((await page.getByText('Voorbeeldgegevens').count()) === 0, 'geen voorbeeldgegevens-label bij echte bestanden');
  assert((await pos()) === '1 van 10', 'tien bestanden (remoteItem overgeslagen, Documenten niet gelezen): ' + (await pos()));
  await page.waitForTimeout(300);
  await shot('03-swipen');
  let sawModified = false;
  let sawOpened = false;
  for (let i = 0; i < 10; i++) {
    const meta = await page.locator('.deck__card--top .fcard__meta').innerText();
    sawModified ||= meta.includes('Laatst gewijzigd');
    sawOpened ||= meta.includes('Laatst geopend');
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(320);
  }
  assert(sawModified && sawOpened, 'eerlijk label: geopend (lastAccessed) en gewijzigd (terugval)');

  // Samenvatting → bevestigingsscherm
  await page.waitForURL(/samenvatting/);
  await page.getByText('Nog niets verwijderd').waitFor();
  let log = await graphLog();
  assert(!log.log.some((l) => l.method === 'DELETE'), 'swipen verwijdert niets');
  await page.getByRole('button', { name: 'Verwijder nu in OneDrive' }).click();
  await page.waitForURL(/bevestigen/);
  const rows = page.locator('.ctable tbody tr');
  assert((await rows.count()) === 10, 'volledige lijst');
  assert(await page.getByRole('button', { name: /Verplaats naar prullenbak \(8\)/ }).isVisible(), 'twee gedeelde bestanden standaard uit');
  const focused = await page.evaluate(() => { const a = document.activeElement; return a && a.tagName === 'BUTTON' ? a.textContent : ''; });
  assert(!/Verplaats/.test(focused || ''), 'geen standaardfocus op de verwijderknop');
  await page.locator('tr', { hasText: 'Groepsopdracht.docx' }).getByRole('checkbox').check();
  await page.getByText('Anderen verliezen mogelijk toegang').first().waitFor();
  await page.getByRole('button', { name: /Verplaats naar prullenbak \(9\)/ }).waitFor();
  await shot('04-bevestigen', true);

  // Eerst schrijftoestemming weigeren → niets verwijderd, terugval naar de checklist
  await page.evaluate(() => sessionStorage.setItem('fake-auth:deny-write', '1'));
  await page.getByRole('button', { name: /Verplaats naar prullenbak/ }).click();
  await page.getByRole('heading', { name: 'Geen toestemming om te verwijderen.' }).waitFor();
  await page.getByRole('button', { name: 'Zelf verwijderen in OneDrive' }).waitFor();
  log = await graphLog();
  assert(!log.log.some((l) => l.method === 'DELETE'), 'zonder toestemming geen DELETE');
  await page.evaluate(() => sessionStorage.removeItem('fake-auth:deny-write'));
  await page.getByRole('button', { name: 'Opnieuw proberen' }).click();
  await page.locator('tr', { hasText: 'Groepsopdracht.docx' }).getByRole('checkbox').check();
  await page.getByRole('button', { name: /Verplaats naar prullenbak \(9\)/ }).click();

  // Resultaat
  await page.getByRole('heading', { name: /7 bestanden in de prullenbak/ }).waitFor();
  const res = await page.locator('.reslist').innerText();
  assert(/gewijzigd sinds het laden/.test(res) && /bestond al niet meer/.test(res), 'fouten gemeld: ' + res);
  assert((res.match(/technisch bevestigd/g) || []).length === 7, 'zeven bevestigd');
  assert(await page.getByText('prullenbak van OneDrive').first().isVisible(), 'verwijzing naar prullenbak');
  assert(!/30 dagen|93 dagen/.test(await page.locator('main').innerText()), 'geen verzonnen bewaartermijn');
  await shot('05-resultaat', true);

  log = await graphLog();
  const dels = log.log.filter((l) => l.method === 'DELETE');
  const delIds = dels.map((l) => l.path.split('/').pop()).sort();
  assert(JSON.stringify(log.deleted.sort()) === JSON.stringify(['s1', 's2', 't1', 't2', 't3', 't4', 't5']), 'precies deze verwijderd: ' + log.deleted);
  assert(!delIds.some((id) => ['g1', 'never1', 'never2', 't8', 'T', 'SUB', 'G', 'DOCS'].includes(id)), 'niets buiten de lijst, geen mappen, geen ongevinkt gedeeld bestand: ' + delIds);
  assert(dels.every((l) => l.auth === 'Bearer fake-write-token' && l.ifMatch), 'DELETE met schrijf-token en If-Match');
  assert(!log.log.some((l) => /DOCS|permanentDelete|recycle/i.test(l.path)), 'map Documenten nooit gelezen, nooit permanent verwijderd');
  assert(log.log.filter((l) => l.method === 'GET' && /\/items\/(t1|t2)$/.test(l.path)).length === 2, 'vervolg-GET na DELETE');

  // De rest zelf doen: checklist = zelf gemeld
  await page.getByRole('button', { name: 'De rest zelf in OneDrive doen' }).click();
  await page.waitForURL(/opruimen/);
  await page.getByText('Echt opgeruimd: 0 van 3').waitFor();
  assert(await page.getByText('zelf gemeld').first().isVisible(), 'soort: zelf gemeld');
  await page.locator('.checklist li', { hasText: 'Notulen.docx' }).getByRole('checkbox').check();
  await page.getByText('Echt opgeruimd: 1 van 3').waitFor();
  await page.getByRole('button', { name: /Verder/ }).click();
  await page.waitForURL(/plannen/);
  await page.getByText('Geen vast moment', { exact: true }).click();
  await page.getByRole('button', { name: 'Klaar' }).click();
  await page.waitForURL(/klaar/);
  const list = await page.locator('.thanks__list').innerText();
  assert(/Technisch bevestigd in de prullenbak: 7/.test(list) && /Zelf gemeld \(checklist\): 1/.test(list) && /Niet gelukt, telt niet mee: 2/.test(list), 'drie soorten gescheiden: ' + list);
  await shot('06-klaar', true);

  // Privacy: geen bestandsnamen in localStorage; in sessionStorage alleen id's; onderzoekslog alleen getallen
  const stores = await page.evaluate(() => ({ local: JSON.stringify({ ...localStorage }), session: JSON.stringify({ ...sessionStorage }) }));
  for (const n of NAMES) {
    assert(!stores.local.includes(n), 'naam in localStorage: ' + n);
    // De gekozen mapnaam staat bewust in sessionStorage (voor de bovenbalk na herladen); bestandsnamen nooit.
    if (n !== 'SHIFT-test') assert(!stores.session.includes(n), 'naam in sessionStorage: ' + n);
  }
  const runs = await page.evaluate(() => JSON.parse(localStorage.getItem('saxion-shift:research-live:v1') || '{"runs":[]}').runs);
  assert(runs.length === 1 && runs[0].confirmedN === 7 && runs[0].selfReportedN === 1 && runs[0].scope === 'testmap', 'onderzoekslog: ' + JSON.stringify(runs));
  assert(!stores.local.includes('"t1"') && !stores.local.includes('s1'), "geen id's in localStorage");

  // Herladen: tokens in sessionStorage, lijst opnieuw geladen, telling klopt nog
  await page.reload();
  await page.locator('.tag--live').waitFor();
  await page.getByText(/Technisch bevestigd in de prullenbak: 7/).waitFor();

  // Verbinding verbreken via de bovenbalk → terug naar de demo
  await page.locator('.tag--live').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Verbinding verbreken' }).click();
  await page.getByText('Voorbeeldgegevens').first().waitFor();
  const after = await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('saxion-shift:flow-live') || k.startsWith('fake-auth:account')));
  assert(after.length === 0, 'sessie gewist na verbreken: ' + after);

  // Wis mijn gegevens (opnieuw verbinden, dan wissen vanaf het bedankscherm)
  await page.getByRole('button', { name: 'Gebruik mijn eigen OneDrive' }).click();
  await page.getByRole('button', { name: 'Inloggen bij Microsoft' }).click();
  await page.getByRole('radio', { name: /SHIFT-test/ }).waitFor();
  await page.getByRole('button', { name: 'Bestanden laden' }).click();
  await page.waitForURL(/swipen/);
  assert((await pos()) === '1 van 3', 'na verwijderen staan er nog 3 in de testmap: ' + (await pos()));
  await page.locator('.tag--live').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Wis mijn gegevens' }).click();
  await page.getByText('Voorbeeldgegevens').first().waitFor();
  const wiped = await page.evaluate(() => ({
    keys: [...Object.keys(sessionStorage), ...Object.keys(localStorage)].filter((k) => /flow-live|:live:|fake-auth:account|msal/.test(k)),
    demo: JSON.parse(localStorage.getItem('saxion-shift:flow:v1') || '{"deck":{"history":[]}}'),
  }));
  assert(wiped.keys.length === 0, 'gegevens gewist: ' + wiped.keys);
  assert(wiped.demo.deck.history.length === 0, 'ook de demovoortgang is leeg');

  await ctx.close();
  return errors;
}

async function withLive(fn) {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('dist-e2e ontbreekt: draai eerst npm run e2e:build-live');
  const graph = await fakeGraph.start(GRAPH_PORT);
  const app = await staticServer(DIST, APP_PORT);
  try {
    return await fn();
  } finally {
    await graph.close();
    await new Promise((r) => app.close(r));
  }
}

module.exports = { liveJourney, withLive };
