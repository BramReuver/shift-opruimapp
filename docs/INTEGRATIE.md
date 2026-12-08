# Wat vereist een echte Saxion- of Microsoft-koppeling?

| Onderdeel | Nu (demo) | Nodig voor echt gebruik | Wie |
|---|---|---|---|
| Melding in Brightspace | Gesimuleerde weergave (`#/melding`) | Een aankondiging of intelligent agent in Brightspace (D2L) die na de laatste deadline van een blok een bericht met een link naar `…/#/?bron=brightspace` stuurt | Brightspace-beheer / onderwijsondersteuning |
| Teams- of pushmelding | Gesimuleerd | Een Teams-activiteitsmelding via Graph (`TeamsActivity.Send`) of de Saxion-app | Saxion IT |
| Intranetpagina | Link naar het startscherm (`#/?bron=intranet`; `#/campagne` werkt ook) | Hosting op het intranet, of een link of iframe vanuit de intranetpagina | Communicatie |
| Narrowcasting | Eindbeeld met QR (`#/kanalen`) | De echte URL in de QR-code (wordt automatisch gegenereerd na publicatie) | Robbie / facilitair |
| Inloggen met Saxion-account | Niet aanwezig | App-registratie in Entra ID, MSAL (`@azure/msal-browser`) met PKCE | Saxion IT |
| Bestanden op de kaarten | 15 voorbeeldbestanden (`src/data/sampleFiles.ts`) | Graph `Files.Read`: `GET /me/drive` (quota), zoeken of doorlopen van items met `lastModifiedDateTime`, `shared`, `quickXorHash` | Saxion IT + privacy officer |
| Indeling in versnellingen (variant Versnellen) | Werkt al op metadata (`src/domain/classify.ts`) | Niets: dezelfde functie werkt op Graph-data via `mapDriveItem()` | — |
| Daadwerkelijk verwijderen | **Uit.** De student verwijdert zelf in OneDrive en vinkt af ("Echt opgeruimd"); `CAMPAIGN.graphDeleteEnabled` staat op `false` | Graph `Files.ReadWrite`: `DELETE /me/drive/items/{id}` verplaatst naar de prullenbak. Alleen bij HTTP 204 krijgt een bestand de status `confirmed` | Saxion IT |
| Herinnering | Werkend (.ics / Outlook / Google) | Optioneel: rechtstreeks in de agenda via Graph `Calendars.ReadWrite` | — |
| Onderzoeksdata | Lokaal, met JSON-export en -import | Bij grootschalig gebruik: een opslag binnen Saxion (bijv. SharePoint-lijst) plus een verwerkersovereenkomst | Onderzoeksteam |

## Technische voorbereiding in de code
- `src/services/fileSource.ts`: de interface `FileSource`. De app praat alleen hiermee. `DemoFileSource` is nu actief.
- `src/services/graphSource.ts`: `GraphFileSource` met endpoints, scopes, mapping en verwijderlogica. Activeren:
  1. Zet `VITE_GRAPH_CLIENT_ID` en `VITE_GRAPH_TENANT_ID` in `.env`.
  2. Voeg MSAL toe en geef een `getToken()` mee aan `new GraphFileSource(getToken)`.
  3. Vervang in `fileSource.ts` `activeSource` door de Graph-bron (na inloggen).
- De statussen `simulated`, `self-reported` en `confirmed` zijn gescheiden in het datamodel (`DeletionStatus`). Een zwakkere status overschrijft nooit een sterkere.

## Randvoorwaarden
- **Nooit automatisch verwijderen.** `remove()` wordt alleen aangeroepen na een expliciete bevestigingsdialoog.
- Een **DPIA of privacytoets** vóór het uitlezen van echte OneDrive-metadata. Alles wordt in de browser verwerkt; er worden geen bestandsnamen naar een server gestuurd.
- De onderzoeksomgeving moet bij echte inzet achter authenticatie. De huidige toegangscode is alleen een scheiding.
