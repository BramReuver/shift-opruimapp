# Saxion Opruimen — studentenprototype SHIFT

Een webapp (PWA) waarmee Saxion-studenten in ongeveer 3 minuten door hun oude OneDrive-bestanden swipen: een **"Tinder voor bestanden"**. Gebouwd voor campagne **SHIFT — Making People Move**, minor Communicatie. *Studentenprototype SHIFT, geen officiële Saxion-app.*

De studentkant is vijf schermen plus een bedankje: **Start → Swipen → Samenvatting → OneDrive-checklist → Plannen → Klaar**. Links swipen = Weg, rechts = Bewaar, omhoog = Later; knoppen en pijltjestoetsen doen hetzelfde. Daarnaast is er een **aparte onderzoeksomgeving** voor de varianten A1, A2, A3, SHIFT Versnellen en de vier meldingen van prototype B.

| Start | Swipen | Samenvatting | OneDrive | Plannen |
|---|---|---|---|---|
| ![Start](docs/screenshots/mobiel-01-start.png) | ![Swipen](docs/screenshots/mobiel-02-swipen.png) | ![Samenvatting](docs/screenshots/mobiel-04-samenvatting.png) | ![OneDrive](docs/screenshots/mobiel-05-onedrive.png) | ![Plannen](docs/screenshots/mobiel-06-plannen.png) |

> **Voorbeeldgegevens.** Alle bestanden en getallen zijn fictief. De app leest geen echt account uit en verwijdert niets: de student verwijdert zelf in OneDrive. Zie `docs/INTEGRATIE.md` voor wat een echte koppeling vraagt.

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

Instellingen staan in `.env` (zie `.env.example`): de toegangscode van de onderzoeksomgeving en, later, de Microsoft Graph-gegevens.

## Testen

```bash
npm test
```

Unittests voor de swipe-logica (drempels, richting, ongedaan maken, tellingen), de classificatie in versnellingen, opmaak, planmomenten, WCAG-contrast van de kleurtokens, het Latijns vierkant, de toewijzing en de gewogen score.

```bash
npm run build && npx vite preview --port 4173
```

```bash
npm run e2e
```

De end-to-endtest doorloopt met Playwright, op desktop (1280×860) en mobiel (iPhone 13): de hele studentflow (slepen in drie richtingen, terugveren, knoppen, toetsen, ongedaan maken, Later-stapel, checklist, .ics-download, herladen), de flow met alleen toetsenbord en `prefers-reduced-motion`, en een volledige onderzoekssessie voor elk van de vier varianten met dashboard en CSV. Screenshots komen in `test-results/`. De screenshots in `docs/screenshots/` zijn gemaakt met:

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
  state/         studentstaat (localStorage, blijft bewaard na herladen)
  components/    kaartstapel (SwipeDeck), bestandskaart, iconen, schil, dialoog …
  pages/student/ start, swipen, samenvatting, OneDrive, plannen, klaar, melding, kanalen
  styles/        tokens.css (alle kleuren en maten), base, app, research
  pages/research/ toegang, sessies, deelnemerssessie, dashboard
  research/      onderzoeksmodel, toewijzing, metrieken, simulatie
public/          manifest, service worker, iconen
docs/            ontwerpkeuzes, integratie, screenshots
```

## Privacy en opslag

- Alles staat **alleen lokaal in de browser** (localStorage). Er is geen server en er gaan geen gegevens naar derden.
- De studentstaat, echte onderzoeksdata en gesimuleerde onderzoeksdata hebben **elk een eigen opslagsleutel**. De code voegt echte en gesimuleerde data nooit samen.
- In de onderzoeksomgeving worden alleen deelnemerscodes vastgelegd, geen namen. Deelnemers geven eerst toestemming en kunnen altijd stoppen.
- De toegangscode scheidt de omgevingen, maar is **geen beveiliging**. Voor echte inzet hoort de onderzoeksomgeving achter Saxion-authenticatie.

Meer informatie: [`docs/ONTWERPKEUZES.md`](docs/ONTWERPKEUZES.md) · [`docs/INTEGRATIE.md`](docs/INTEGRATIE.md)
