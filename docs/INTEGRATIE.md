# Eigen OneDrive koppelen (Microsoft Graph)

## Wat je zelf nog moet doen

- [ ] **1. Een app registreren in Microsoft Entra** (portal.azure.com → *Microsoft Entra ID* → *App registrations* → *New registration*).
- [ ] **2. Platform "Single-page application" toevoegen** met de redirect-URI's hieronder.
- [ ] **3. Het Application (client) ID in `.env` en in de GitHub Actions-variabele zetten.**
- [ ] **4. Testen met een testmap in je eigen OneDrive** (bijvoorbeeld `SHIFT-test`, met een paar bestanden die weg mogen).

Zolang er geen client-id is, toont de app alleen de demo met voorbeeldbestanden. De knop "Gebruik mijn eigen OneDrive" staat dan uit, met uitleg.

## Stappenplan

### 1. App registreren in Microsoft Entra
1. Ga naar https://portal.azure.com en open **Microsoft Entra ID → App registrations → New registration**.
   Heb je geen toegang tot de Saxion-tenant? Gebruik dan je eigen (gratis) Azure-account met je persoonlijke Microsoft-account.
2. **Name**: bijvoorbeeld `SHIFT Opruimen (studentenprototype)`.
3. **Supported account types**: kies *Accounts in any organizational directory and personal Microsoft accounts*. Dan werken zowel werk-/schoolaccounts als persoonlijke Microsoft-accounts (past bij `VITE_MSAL_AUTHORITY=https://login.microsoftonline.com/common`).
4. Laat **Redirect URI** nu leeg en klik **Register**.
5. Kopieer op de overzichtspagina het **Application (client) ID**.

### 2. Platform "Single-page application" en redirect-URI's
**Authentication → Add a platform → Single-page application**. Voeg precies deze twee URI's toe:

| Waar | Redirect-URI |
|---|---|
| GitHub Pages | `https://bramreuver.github.io/shift-opruimapp/auth-callback.html` |
| Lokaal (`npm run dev`) | `http://localhost:5173/auth-callback.html` |

- Kies het type **Single-page application**, niet *Web*: alleen dan werkt de authorization code flow met PKCE zonder client secret.
- Vink **geen** *implicit grant* (access tokens / ID tokens) aan.
- Maak **geen** client secret of certificaat aan. Dit is een publieke client.

**API permissions**: *User.Read* staat er standaard. Voeg via *Add a permission → Microsoft Graph → Delegated* ook **Files.Read** en **Files.ReadWrite** toe. Je hoeft hier geen toestemming te geven: de app vraagt die zelf, op het moment dat het nodig is.

### 3. Client-id instellen
**Lokaal** — kopieer `.env.example` naar `.env` en vul in:
```
VITE_MSAL_CLIENT_ID=<Application (client) ID>
VITE_MSAL_AUTHORITY=https://login.microsoftonline.com/common
VITE_MSAL_REDIRECT_URI=
```
Leeg laten bij `VITE_MSAL_REDIRECT_URI` = automatisch `auth-callback.html` naast `index.html`.

**GitHub Pages** — in de repository: **Settings → Secrets and variables → Actions → tab Variables → New repository variable**:
- `VITE_MSAL_CLIENT_ID` = het client-id (verplicht)
- `VITE_MSAL_AUTHORITY` (optioneel; leeg = `common`)
- `VITE_MSAL_REDIRECT_URI` (optioneel; leeg = automatisch)

Gebruik *Variables*, geen *Secrets*: het client-id is niet geheim en komt toch in de gebouwde JavaScript. Start daarna de workflow opnieuw (*Actions → Publiceer op GitHub Pages → Run workflow*), of push naar `main`.

**Beperken tot één organisatie**: zet `VITE_MSAL_AUTHORITY=https://login.microsoftonline.com/<tenant-id of domein>`, bijvoorbeeld het tenant-id van Saxion, en kies bij de app-registratie *Single tenant*. Alleen werk-/schoolaccounts: `…/organizations`. Alleen persoonlijke accounts: `…/consumers`.

### 4. Testen met een testmap
1. Maak in je OneDrive een map **SHIFT-test** en zet er een paar bestanden in die weg mogen (bijv. kopieën).
2. Open de app, kies **Gebruik mijn eigen OneDrive**, log in en laat *Alleen in één testmap werken* aan.
3. Swipe, kijk op het bevestigingsscherm of de lijst klopt, en kies **Verplaats naar prullenbak**. Microsoft vraagt dan één keer extra toestemming.
4. Controleer in OneDrive (op het web) of de bestanden in de **prullenbak** staan, en zet er eventueel één terug.

## Wat er technisch gebeurt

| Stap | Wat | Rechten |
|---|---|---|
| Inloggen | MSAL (`@azure/msal-browser`) met `loginPopup`: OAuth 2.0 authorization code flow met PKCE. De popup keert terug op `auth-callback.html`, een losse pagina buiten de hash-router, die de respons doorgeeft aan het hoofdvenster. | `User.Read`, `Files.Read` |
| Map kiezen | `GET /me/drive/root/children` (alleen eigen mappen; "gedeeld met mij" niet). | `Files.Read` |
| Bestanden laden | Breedte-eerst door de gekozen map: `GET /me/drive/items/{id}/children?$select=id,name,size,file,folder,parentReference,fileSystemInfo,lastModifiedDateTime,shared,remoteItem,webUrl,eTag&$top=200`, met `@odata.nextLink`. Limiet instelbaar (standaard 300), voortgang zichtbaar, afbreekbaar. `eTag` is extra gevraagd om "gewijzigd sinds laden" te herkennen. | `Files.Read` |
| "Laatst geopend" | `fileSystemInfo.lastAccessedDateTime` als die er is; anders `lastModifiedDateTime`, en dan zegt de kaart eerlijk **Laatst gewijzigd**. | — |
| Indeling | Dezelfde `classify()` als de demo: versnellingen, oude versies (v1, v2, def, kopie, (1)), mogelijk dubbel (zelfde naam en grootte, of dezelfde `quickXorHash`), gedeeld. | — |
| Verwijderen | Pas na het bevestigingsscherm: eerst incrementeel `Files.ReadWrite` via `acquireTokenPopup`. Dan per bestand `DELETE /me/drive/items/{id}` met `If-Match: <eTag>`, gevolgd door `GET /me/drive/items/{id}`. | `Files.ReadWrite` |

### Drie soorten "verwijderd"
| Soort | Wanneer | Waar zichtbaar |
|---|---|---|
| **Gesimuleerd** | Demo: afvinken in de checklist; er bestaat geen echt bestand. | Checklist-label "gesimuleerd", bedankscherm "(gesimuleerd, demo)". |
| **Zelf gemeld** | Eigen OneDrive: de student vinkt af dat hij het zelf in OneDrive deed. De app controleert dit niet. | Checklist-label "zelf gemeld", bedankscherm, onderzoekslog `selfReportedN`. |
| **Technisch bevestigd** | Eigen OneDrive: `DELETE` gaf **204** én de vervolg-`GET` gaf **404**. | Resultaatscherm per bestand, bedankscherm, onderzoekslog `confirmedN`. Alleen deze MB tellen als "vrijgemaakt". |

Een mislukte poging telt nergens mee. Logica: `src/domain/deletion.ts` (getest).

### Foutafhandeling
| Situatie | Wat de app doet |
|---|---|
| Toestemming geweigerd | Niets gelezen of veranderd; opnieuw proberen of demo. Bij verwijderen: terugval op de checklist (zelf verwijderen). |
| Beheerder moet toestemming geven (`AADSTS65001`, `AADSTS90094`) | Nederlandse uitleg + "Probeer een persoonlijk Microsoft-account" of "Verder met de demo". |
| Token verlopen | `401` → één keer stil vernieuwen (`acquireTokenSilent`, `forceRefresh`); lukt dat niet, dan opnieuw inloggen. |
| Throttling `429`/`503` | Wachten volgens `Retry-After` (max. 30 s, max. 3 keer), afbreekbaar. |
| Offline | Duidelijke melding; tijdens verwijderen worden de overige bestanden "niet verwijderd". |
| Bestand al weg (`404`) of gewijzigd (`412`) | "Niet verwijderd" met reden; telt niet mee. |
| `204` maar het item bestaat nog | "Niet bevestigd"; telt niet mee. |

Code: `src/services/graph/` (config, auth, client), `src/services/graphSource.ts` (lijsten, mapping, verwijderen), `src/state/live.tsx` (staat), `src/pages/student/Connect.tsx` en `ConfirmDelete.tsx` (schermen).

## Veiligheidsoverzicht

| Regel | Hoe afgedwongen | Getest in |
|---|---|---|
| Nooit verwijderen zonder aparte bevestiging | Swipen is alleen een markering. `remove()` weigert zonder `confirmed: true`; alleen het bevestigingsscherm zet dat. Geen knop heeft standaard de focus. | `graph.test.ts`, e2e |
| Alleen naar de prullenbak | Alleen `DELETE /me/drive/items/{id}`. Geen `permanentDelete`, geen prullenbak legen; de nep-Graph faalt op zulke verzoeken. | `graph.test.ts`, e2e |
| Alleen bestanden, alleen in de testmap | Alleen id's uit de laatst geladen lijst; mappen komen nooit in die lijst. Testmap standaard aan; hele OneDrive alleen na een aparte bevestiging. | `graph.test.ts`, e2e |
| Gedeeld alleen apart aangevinkt | Gedeelde bestanden (ook via een gedeelde bovenliggende map) staan standaard uit, met "Anderen verliezen mogelijk toegang". | `graph.test.ts`, e2e |
| "Gedeeld met mij" nooit aanraken | `remoteItem` wordt bij het laden overgeslagen. | `graph.test.ts`, e2e |
| Minimale rechten | Eerst `User.Read` + `Files.Read`; `Files.ReadWrite` pas bij verwijderen. | e2e (weigeren → niets verwijderd) |
| Geen client secret, PKCE | Publieke SPA-client via MSAL. | — |
| Tokens alleen in sessionStorage | MSAL `cacheLocation: 'sessionStorage'`. Verdwijnt als het tabblad sluit. | — |
| Bestandsnamen blijven in de browser | Namen staan alleen in het geheugen; in sessionStorage alleen id's, de gekozen mapnaam en uitkomsten. Niets in localStorage. Tokens gaan alleen naar `graph.microsoft.com` (of localhost in de test); een vervolgpagina naar een ander adres wordt geweigerd. | `graph.test.ts`, e2e |
| Onderzoekslog zonder namen | Alleen aantallen, groottes en tijden; `assertNoFileData()` weigert al het andere. | `liveLog.test.ts`, e2e |
| Verbinding verbreken, gegevens wissen | Knop in de bovenbalk (en op het bedankscherm). Toestemming intrekken: myapps.microsoft.com of account.live.com/consent/Manage. | e2e |
| Geen verzonnen bewaartermijn | De app verwijst naar de OneDrive-prullenbak en noemt geen aantal dagen: dat verschilt per account en organisatie. | e2e |

## Wat niet geautomatiseerd getest is
- Echt inloggen bij Microsoft en een echte OneDrive: de e2e-test gebruikt nep-inloggen (`VITE_AUTH_MODE=fake`, alleen in de testbuild) en een nep-Graph (`scripts/fake-graph.cjs`).
- Of `lastAccessedDateTime` voor jouw accounttype gevuld wordt.
- Hoe een Saxion-account reageert (waarschijnlijk is beheerderstoestemming nodig).

## Randvoorwaarden voor breder gebruik
- Bij gebruik door andere studenten: een **DPIA of privacytoets**, en de app-registratie in de Saxion-tenant via Saxion IT.
- De onderzoeksomgeving hoort bij echte inzet achter authenticatie; de toegangscode is alleen een scheiding.
- Melding in Brightspace, Teams en narrowcasting: zie de kanalen in de app (`#/kanalen`). Elke link wijst naar `…/#/?bron=<kanaal>`.
