# Ontwerpkeuzes

## Uitgangspunt
De studentkant is een **"Tinder voor bestanden"**: één bestand per kaart, swipen om te kiezen. De app is de vervolgroute achter prototype B (de melding). De melding zet een vast moment neer (het einde van een blok); de app maakt de stap van "goed idee" naar "gedaan" zo klein mogelijk.

Alle bestanden en getallen in de app zijn **voorbeeldgegevens** (zie het label rechtsboven in elk scherm). Er worden geen echte bestanden gelezen of verwijderd.

## De flow: vijf schermen plus een bedankje
| # | Scherm | Route | Wat de student doet |
|---|---|---|---|
| 1 | Start | `#/` | Eén zin, "Duurt ongeveer 3 minuten", één knop **Start**. Geen inzichtscherm of keuzes vooraf. |
| 2 | Swipen | `#/swipen` | 15 kaarten. Links = **Weg**, rechts = **Bewaar**, omhoog = **Later**. |
| 3 | Samenvatting | `#/samenvatting` | Weg/bewaard/later, het aantal MB en één volgende stap: **Verwijder nu in OneDrive**. De Later-stapel kan direct opnieuw. |
| 4 | OneDrive-checklist | `#/opruimen` | Namen kopiëren, OneDrive openen, afvinken: "Echt opgeruimd: X van Y". |
| 5 | Plannen | `#/plannen` | Kies einde volgend blok, vrijdag 16:00, zondagavond of geen vast moment; optioneel in de agenda. |
| – | Bedankt | `#/klaar` | Kort overzicht. |

Waarom zo: de vorige versie had een inzichtscherm, vier versnellingen met tussenschermen, een overzicht en een resultaatscherm. Elk extra scherm is een moment om af te haken (Fogg: vermogen omlaag). De drempel is nu één tik.

## De kaartstapel
- **Elke kaart toont alleen**: naam, type-icoon, map, laatst geopend ("14 maanden geleden"), grootte, gedeeld met. Meer informatie maakt de keuze trager, niet beter.
- **Drie invoermanieren die hetzelfde doen**: slepen (aanwijzer of vinger), drie knoppen en de pijltjestoetsen. Slepen is nooit nodig.
- **Tijdens het slepen** kleurt de kaart naar de richting, verschijnt een stempel (WEG, BEWAAR, LATER) en draait de kaart licht mee (max. 14°). Onder een drempel (100 px horizontaal, 90 px omhoog) veert de kaart terug; er is een dode zone zodat een schuine beweging niet per ongeluk "Later" wordt. De logica staat los van React in `src/domain/deck.ts` en is getest.
- **Haptiek** (`navigator.vibrate`) een korte tik als een richting "vastklikt" en bij de keuze. Waar de browser het niet ondersteunt (o.a. iOS Safari) gebeurt er niets.
- **Ongedaan maken** als knop en met Z of Backspace.
- **Eerlijke teller** bovenaan: "7 van 15" en het aantal MB dat op Weg staat. Het MB-getal is de optelsom van de voorbeeldbestanden, niet afgerond naar boven. Een energie-equivalent staat er alleen als placeholder **[x] kWh (bron volgt)**, zolang er geen onderbouwde bron is.
- **Swipen is niet verwijderen.** Weg betekent "op je opruimlijst". In de demo verwijdert de student zelf in OneDrive en vinkt af ("Echt opgeruimd", gesimuleerd). Met een eigen OneDrive kan de app verplaatsen naar de prullenbak, maar alleen na een apart bevestigingsscherm. De app noemt geen bewaartermijn van de prullenbak: die verschilt per account en organisatie.

## Eigen OneDrive: veiligheid als ontwerpkeuze
- **Demo blijft de standaard.** "Gebruik mijn eigen OneDrive" is een tweede, rustigere knop op het startscherm.
- **Testmap standaard aan.** De hele OneDrive vraagt een bewuste keuze met een waarschuwing in magenta.
- **Rechten uitleggen vóór het inloggen**, in gewone taal, en schrijfrechten pas vragen bij het verwijderen.
- **Bovenbalk zegt altijd waar je bent**: "Voorbeeldgegevens" of "Echte OneDrive, testmap SHIFT-test". Nooit door elkaar.
- **Bevestigingsscherm** met de volledige lijst (naam, map, grootte, laatst gewijzigd, gedeeld). De knop "Verplaats naar prullenbak" is magenta (de Weg-kleur) en heeft geen standaardfocus. Gedeelde bestanden staan uit tot je ze apart aanvinkt.
- **Resultaat per bestand**, en alleen technisch bevestigde MB tellen als vrijgemaakt.
- **Eerlijke labels**: "Laatst gewijzigd" als Graph geen openingsdatum geeft.

## Gedragsprincipes
| Principe | Waar |
|---|---|
| **Fogg: prompt × motivatie × vermogen** | Prompt = melding na het blok. Vermogen: één knop, 3 minuten, één bestand per keer. |
| **Kleine stappen / voortgang** | Teller en voortgangsbalk; de Later-stapel maakt twijfel goedkoop. |
| **Autonomie, geen reactantie** | Drie gelijkwaardige keuzes, alles terug te draaien, "Verder, de rest doe ik later" en "Geen vast moment" zijn gewone opties. Geen schuldtaal. |
| **Positieve framing** | "Vrijmaken", "Mooi! Dit is je opruimlijst." Geen CO₂- of energiecijfers zonder bron. |
| **Implementation intentions** | Het planscherm vormt een als-dan-zin ("Als het vrijdag 16:00 is, dan ruim ik 3 minuten op.") en kan die in de agenda zetten (.ics of Outlook). |

## Huisstijl: afgeleid van saxion.edu
Bronnen (geraadpleegd december 2026): de publieke marketingkit op saxion.edu en het openbare stylesheet van saxion.edu.

- **Saxion-groen `#009c82`** is de hoofdkleur (uit de marketingkit, RGB 0 156 130). Op wit haalt het 3,5:1, genoeg voor grote tekst en vlakken maar niet voor gewone tekst. Daarom gebruiken knoppen en links het donkerdere **`#006958`**, dat ook in het saxion.edu-stylesheet staat (wit erop: 6,6:1).
- **Neutrale kleuren** komen uit hetzelfde stylesheet: `#1f2b2c` (tekst), `#485455`, `#d2d8d8`, `#e2e7e7`, `#f0f4f4` (achtergrond).
- **Keuzekleuren**, ook uit dat stylesheet: magenta `#ce154f` voor **Weg**, donkergroen `#006958` voor **Bewaar**, blauw `#007899` (tekst op lichte vlakken `#005066`) voor **Later**. Drie duidelijk verschillende tinten, en elke keuze heeft ook een icoon en een woord, zodat kleur nooit de enige drager is.
- **Focusring** in Saxion's eigen focuskleur `#c96500`.
- **Bewuste afwijking**: op saxion.edu is de primaire knop magenta. Hier is groen primair (de opdracht), en magenta is gereserveerd voor Weg, zodat "Start" niet als een waarschuwing oogt.
- **Lettertype**: saxion.edu gebruikt *Avenir Next* (en op enkele plekken *Neue Frutiger*). Dat zijn licentielettertypen die we niet mogen meeleveren. We gebruiken **Nunito Sans** (open licentie, zelf gehost via `@fontsource-variable/nunito-sans`, geen externe fontserver) als zichtbaar alternatief met een vergelijkbare geometrische, ronde vorm. Avenir Next staat als tweede in de stack, voor apparaten die het al hebben.
- **Vormen**: 3 px hoekradius voor velden en kleine knoppen (zoals saxion.edu), ronde knoppen voor de drie keuzes en de grote actieknoppen, 12 px voor kaarten.
- **Geen logo.** Volgens de marketingkit is het logo alleen voor pers beschikbaar en is ander gebruik zonder schriftelijke toestemming niet toegestaan. Overal staat "Saxion" als gewone tekst; er is geen nabootsing van het beeldmerk. Het app-icoon is een groen vlak met een witte kaart.
- **Naamgeving**: "Saxion" of "Saxion University of Applied Sciences".
- **Disclaimer** onderaan elk scherm: *Studentenprototype SHIFT, geen officiële Saxion-app.*
- Alle stijlwaarden staan in `src/styles/tokens.css` en `src/config/brand.ts`. De contrasten worden in `src/styles/contrast.test.ts` getest tegen WCAG AA.

## Onderzoeksvarianten (prototype A) op de swipe-ervaring
Alle varianten gebruiken dezelfde 15 voorbeeldbestanden en dezelfde kaartstapel; alleen de opening verschilt.

| Variant | Opening | Extra gelogd |
|---|---|---|
| **A1 · Het getal** | Eerst één groot getal (bestanden die je een jaar niet hebt geopend), dan swipen. | – |
| **A2 · Raad eerst** | Deelnemer schat met een schuifje, ziet het echte getal en het verschil, dan swipen. | schatting, echt getal, kloof |
| **A3 · Wij stellen voor** | Zes bestanden staan alvast op Weg; de deelnemer kan per bestand corrigeren of "liever zelf kiezen". | aantal gecorrigeerd, zelf gekozen |
| **SHIFT Versnellen** | Swipen per stapel in 4 versnellingen; bij versnelling 1 en 2 kan "Hele stapel weg" (met bevestiging). | aantal hele stapels |

De vier meldingen van prototype B, de vragen, het dashboard met gemiddelden per variant en de CSV-export zijn gebleven. In het onderzoek komt de taak vóór de meldingen, zodat het beoordelen van de meldingen de taak niet beïnvloedt. De volgorde van de meldingen volgt een gebalanceerd Latijns vierkant (Williams-design).

## Toegankelijkheid
- Werkt volledig zonder slepen: knoppen en toetsen (← ↑ →, Z).
- Zichtbare focusring, logische focusvolgorde (kaart → Weg → Later → Bewaar → Ongedaan maken), skiplink, `aria-live` bij de teller, voortgangsbalk met `aria-valuetext`.
- `prefers-reduced-motion`: geen draai- en vliegbewegingen, geen herhalende animaties.
- Touch targets ≥ 44 px; de drie keuzeknoppen zijn 56–72 px.

## Open punten
- Het verslag `prototype ontwikkelen.docx` was niet beschikbaar. De teksten van de vier meldingen in `src/research/config.ts` moeten nog met het verslag worden vergeleken.
- Het energie-equivalent blijft `[x] kWh` tot er een onderbouwde bron is.
- Haptiek, de sleepgevoeligheid en schermlezers (VoiceOver, TalkBack, NVDA) zijn niet op echte apparaten getest; alleen in Chromium met Playwright-emulatie.
