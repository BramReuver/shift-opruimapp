# Saxion Opruimen — studentenprototype SHIFT

Een webapp (PWA) waarmee Saxion-studenten in ongeveer 3 minuten door hun oude OneDrive-bestanden swipen: een **"Tinder voor bestanden"**. Gebouwd voor campagne **SHIFT — Making People Move**, minor Communicatie. *Studentenprototype SHIFT, geen officiële Saxion-app.*

De studentkant is vijf schermen plus een bedankje: **Start → Swipen → Samenvatting → OneDrive-checklist → Plannen → Klaar**. Links swipen = Weg, rechts = Bewaar, omhoog = Later; knoppen en pijltjestoetsen doen hetzelfde. Daarnaast is er een **aparte onderzoeksomgeving** voor de varianten A1, A2, A3, SHIFT Versnellen en de vier meldingen van prototype B.

| Start | Swipen | Samenvatting | OneDrive | Plannen |
|---|---|---|---|---|
| ![Start](docs/screenshots/mobiel-01-start.png) | ![Swipen](docs/screenshots/mobiel-02-swipen.png) | ![Samenvatting](docs/screenshots/mobiel-04-samenvatting.png) | ![OneDrive](docs/screenshots/mobiel-05-onedrive.png) | ![Plannen](docs/screenshots/mobiel-06-plannen.png) |

> **Demo is de standaard.** Zonder instellingen toont de app 15 fictieve voorbeeldbestanden en verwijdert hij niets.
>
> **Eigen map (zonder instellingen).** Met "Kies een map op je computer" swipe je door je eigen bestanden. Werkt in elke browser, zonder account of app-registratie. De app leest alleen naam, grootte, map en datum en uploadt niets. In Chrome en Edge op een laptop kan de app na een aparte bevestiging ook echt verwijderen (let op: direct, niet via de prullenbak). In andere browsers en op telefoons krijg je aan het eind een lijst (ook te downloaden) om zelf te verwijderen.
>
> **Eigen OneDrive (optioneel).** Met een Microsoft Entra-client-id kan de student kiezen voor "Gebruik mijn eigen OneDrive": inloggen, een testmap kiezen, swipen, en na een aparte bevestiging bestanden naar de OneDrive-prullenbak verplaatsen. Zie [`docs/INTEGRATIE.md`](docs/INTEGRATIE.md) voor het stappenplan en het veiligheidsoverzicht.

## Snel starten

Vereist: Node.js 20 of nieuwer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173. Handige startpunten:

| Route | Wat |
|---|---|
| `#/` | Startscherm (ook de ingang voor alle kanalen: `#/?bron=intranet`, `?bron=brightspace` …) |
| `#/swipen` → `#/samenvatting` → `#/opruimen` → `#/plannen` → `#/klaar` | De rest van de flow |
| `#/melding` | De melding in Brightspace, Teams of als push op de telefoon (presentatiestart) |
| `#/kanalen` | Alle campagnekanalen, inclusief het narrowcasting-eindbeeld met QR-code |
| `#/campagne` | Oude link, opent nu ook het startscherm |
| `#/eigen-map` | Eigen map op je computer kiezen |
| `#/eigen-onedrive` → `#/bevestigen` | Eigen OneDrive: inloggen en map kiezen, en het bevestigingsscherm voor verwijderen |
| `#/onderzoek` | Onderzoeksomgeving (toegangscode standaard `shift2026`) |
| `#/onderzoek/dashboard` | Onderzoeksdashboard |

## Online bekijken (GitHub Pages)

Bij elke push naar `main` bouwt `.github/workflows/pages.yml` de app en publiceert hem op GitHub Pages. Eenmalig instellen: **Settings → Pages → Source: GitHub Actions**. De app staat daarna op `https://<gebruiker>.github.io/<repository>/`.

## Bouwen en publiceren

```bash
npm run build
```

De map `dist/` is een statische site. Je kunt hem op elke webserver of in elke submap zetten, bijvoorbeeld het Saxion-intranet, GitHub Pages, Netlify of SharePoint met statische hosting. Dankzij hash-routing is geen serverconfiguratie nodig. Bekijk de build lokaal met:

```bash
npm run preview
```

Instellingen staan in `.env` (zie `.env.example`): de toegangscode van de onderzoeksomgeving en de Microsoft-gegevens voor "Eigen OneDrive".

## Eigen OneDrive

| Variabele | Betekenis |
|---|---|
| `VITE_MSAL_CLIENT_ID` | Application (client) ID uit Microsoft Entra. Leeg = alleen de demo. Niet geheim. |
| `VITE_MSAL_AUTHORITY` | Standaard `https://login.microsoftonline.com/common` (werk/school én persoonlijk). Beperken: `…/<tenant-id>`. |
| `VITE_MSAL_REDIRECT_URI` | Leeg = `auth-callback.html` naast `index.html`. |

Redirect-URI's om te registreren (type *Single-page application*):
- `https://bramreuver.github.io/shift-opruimapp/auth-callback.html`
- `http://localhost:5173/auth-callback.html`

Voor GitHub Pages zet je dezelfde waarden als **Actions-variabelen** (Settings → Secrets and variables → Actions → Variables); de workflow geeft ze door aan de build.

In het kort: eerst alleen leesrechten (`User.Read`, `Files.Read`). `Files.ReadWrite` wordt pas gevraagd als je op het bevestigingsscherm voor "Verplaats naar prullenbak" kiest. Er wordt alleen verplaatst naar de prullenbak, alleen binnen de gekozen map, nooit mappen, en gedeelde bestanden alleen als je ze apart aanvinkt. Tokens staan alleen in sessionStorage. Bestandsnamen verlaten de browser niet (behalve richting Microsoft Graph zelf).

## Testen

```bash
npm test
```

Unittests met een nep-Graph voor de OneDrive-koppeling (paginering, delen-regels, foutcodes, 404 na verwijderen = technisch bevestigd, de drie soorten verwijdering, geen bestandsnamen in de onderzoekslog), en voor de swipe-logica (drempels, richting, ongedaan maken, tellingen), de classificatie in versnellingen, opmaak, planmomenten, WCAG-contrast van de kleurtokens, het Latijns vierkant, de toewijzing en de gewogen score.

```bash
npm run build && npm run e2e:build-live
```

```bash
npx vite preview --port 4173
```

```bash
npm run e2e
```

De end-to-endtest doorloopt met Playwright, op desktop (1280×860) en mobiel (iPhone 13): de hele studentflow (slepen in drie richtingen, terugveren, knoppen, toetsen, ongedaan maken, Later-stapel, checklist, .ics-download, herladen), de flow met alleen toetsenbord en `prefers-reduced-motion`, een volledige onderzoekssessie voor elk van de vier varianten met dashboard en CSV, en de hele modus "Eigen OneDrive" tegen een nep-Graph (`scripts/fake-graph.cjs`): beheerderstoestemming, testmap, paginering, gedeelde bestanden, geweigerde schrijfrechten, 404/412, de drie soorten verwijdering, geen namen in de opslag, herladen, verbinding verbreken en gegevens wissen. De gewone build heeft geen client-id; de test controleert dat de demo dan ongewijzigd werkt. Screenshots komen in `test-results/`. De screenshots in `docs/screenshots/` zijn gemaakt met:

```bash
SHOTS=docs/screenshots SCALE=2 npm run e2e
```

## Projectstructuur

```
src/
  config/        campagneteksten, planmomenten, links, merk (brand.ts)  ← hier pas je teksten aan
  data/          15 voorbeeldbestanden (fictief, relatief aan vandaag)
  domain/        swipe-logica (deck.ts), classificatie, opmaak
  services/      opslag, bestandsbron (demo/Graph), kalender (.ics), CSV
  services/graph/ MSAL-inloggen, Graph-client (fouten, 429, 401), configuratie
  state/         studentstaat (demo: localStorage; eigen OneDrive: sessionStorage) en live.tsx
  components/    kaartstapel (SwipeDeck), bestandskaart, iconen, schil, dialoog …
  pages/student/ start, swipen, samenvatting, OneDrive, plannen, klaar, melding, kanalen
  styles/        tokens.css (alle kleuren en maten), base, app, research
  pages/research/ toegang, sessies, deelnemerssessie, dashboard
  research/      onderzoeksmodel, toewijzing, metrieken, simulatie
public/          manifest, service worker, iconen
docs/            ontwerpkeuzes, integratie, screenshots
```

## Privacy en opslag

- Alles staat **alleen lokaal in de browser**. Er is geen server en er gaan geen gegevens naar derden.
- **Eigen OneDrive**: bestandsnamen staan alleen in het geheugen van het tabblad; in sessionStorage alleen id's, de gekozen mapnaam en uitkomsten; tokens via MSAL in sessionStorage. "Verbinding verbreken" en "Wis mijn gegevens" zitten achter het label in de bovenbalk.
- De onderzoekslog van echte-OneDrive-sessies bevat alleen aantallen, groottes en tijden (`src/research/liveLog.ts`, met test).
- De studentstaat, echte onderzoeksdata en gesimuleerde onderzoeksdata hebben **elk een eigen opslagsleutel**. De code voegt echte en gesimuleerde data nooit samen.
- In de onderzoeksomgeving worden alleen deelnemerscodes vastgelegd, geen namen. Deelnemers geven eerst toestemming en kunnen altijd stoppen.
- De toegangscode scheidt de omgevingen, maar is **geen beveiliging**. Voor echte inzet hoort de onderzoeksomgeving achter Saxion-authenticatie.

Meer informatie: [`docs/ONTWERPKEUZES.md`](docs/ONTWERPKEUZES.md) · [`docs/INTEGRATIE.md`](docs/INTEGRATIE.md)
