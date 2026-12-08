# Even terugschakelen — SHIFT × Saxion opruimomgeving

Een interactieve webapplicatie (PWA) waarmee Saxion-studenten aan het einde van een blok in twee minuten hun OneDrive opruimen. Gebouwd voor campagne **SHIFT — Making People Move**, minor Communicatie.

Studenten komen via de **melding in Brightspace** (fase 1) op de **campagnepagina** (2), zien hun **inzicht** (3), ruimen op in **vier versnellingen** (4–5), **bevestigen** (6) en **plannen hun volgende moment** (7). Daarnaast is er een **aparte onderzoeksomgeving** voor het testen van de prototypes A1, A2, A3, SHIFT Versnellen en de vier meldingen uit prototype B.

> **Demo-modus.** Alle bestanden zijn fictieve voorbeeldgegevens. Er wordt niets van een echt account opgehaald of verwijderd. Zie `docs/INTEGRATIE.md` voor de stappen naar een echte koppeling.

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
| `#/` | Fase 1: de melding in Brightspace, Teams of als push op de telefoon (presentatiestart) |
| `#/kanalen` | Alle campagnekanalen, inclusief het narrowcasting-eindbeeld met QR-code |
| `#/campagne?bron=intranet` | Fase 2: de intranet-campagnepagina (de ingang voor alle kanalen) |
| `#/inzicht` → `#/schakelen` → `#/overzicht` → `#/resultaat` | Fase 3–7 |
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

Unittests voor de classificatie in versnellingen, het Latijns vierkant, de toewijzing en de gewogen score.

```bash
npm run build && npx vite preview --port 4173
```

```bash
npm run e2e
```

De end-to-endtest doorloopt met Playwright de hele gebruikersreis en een volledige onderzoekssessie, op desktop (1440×900) en op mobiel (iPhone 13). Screenshots komen in `test-results/`; een selectie staat in `docs/screenshots/`.

## Projectstructuur

```
src/
  config/        campagneteksten, links, versnellingen, merk  ← hier pas je teksten aan
  data/          voorbeeldbestanden (fictief, relatief aan vandaag)
  domain/        typen, classificatie in versnellingen, opmaak
  services/      opslag, bestandsbron (demo/Graph), kalender (.ics), CSV
  state/         studentstaat (localStorage, blijft bewaard na herladen)
  components/    versnellingspook, swipe-stapel, voorstel-lijst, dialoog, timer …
  pages/student/ fase 1–7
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
