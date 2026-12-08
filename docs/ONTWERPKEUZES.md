# Ontwerpkeuzes

## Uitgangspunt
De app is de **vervolgroute achter prototype B (de melding)**. De melding zet een vast moment neer: het einde van een blok. De app zorgt dat de stap van "goed idee" naar "gedaan" zo klein mogelijk is. Prototype A en SHIFT Versnellen zijn samengevoegd: de vier versnellingen vormen de structuur, en binnen elke versnelling kies je tussen *ons voorstel* (A3) en *één voor één* (swipen).

## Gedragsprincipes, verwerkt in het ontwerp
| Principe | Waar in de app |
|---|---|
| **Fogg: prompt × motivatie × vermogen** | Prompt = melding na het blok. Het vermogen wordt vergroot met "2 minuten", één bestand tegelijk, een voorstel in één klik en een optionele klok. |
| **Nudging (standaardopties)** | In versnelling 1–3 staat een voorstel klaar, maar pas na bevestiging gebeurt er iets. Versnelling 4 heeft bewust *geen* standaardkeuze. |
| **Awareness** | Inzichtscherm met concrete cijfers: hoeveel bestanden je een jaar niet geopend hebt, oude downloads en dubbele bestanden. Het grote getal is het potentieel, niet een schuldgevoel. |
| **Positieve framing** | "Vrijmaken", "Sneller vinden", "Frisse start". Geen CO₂- of energiecijfers, want die zijn niet onderbouwd. Het servermotief staat er alleen kwalitatief in ("Elk bestand staat ergens op een server"). |
| **Persoonlijke feedback** | Per versnelling een korte, telkens andere bevestiging. Het resultaat toont de eigen cijfers en de tijd die het kostte. |
| **Implementation intentions** | Het resultaatscherm vormt letterlijk een wanneer-dan-zin ("Als het volgende blok klaar is, dan ruim ik 2 minuten op.") en zet die in de agenda (.ics, Outlook, Google). |
| **Autonomie / reactantie voorkomen** | Drie keuzes in plaats van twee (*later* is een volwaardige optie). Elke versnelling is over te slaan, elke keuze terug te draaien, met vrije navigatie tussen versnellingen. "Niet nu" wordt gerespecteerd: hooguit één herinnering. |
| **Risico verlagen** | Uitleg over de OneDrive-prullenbak (93 dagen herstelbaar), "Toch bewaren" op de eindlijst en een bevestigingsdialoog vóór elke actie. Bij gedeelde bestanden staat zichtbaar met wie ze gedeeld zijn. |
| **Kleine stappen** | Vier versnellingen van makkelijk naar moeilijk. De voortgangspook laat zien dat je "opschakelt". |

## Visuele identiteit
- **Geel, zwart en off-white**, met Arial. Geel wordt alleen als vlak achter zwarte tekst gebruikt, nooit als tekstkleur op licht, voor voldoende contrast.
- Een **redactionele, Zwitserse opbouw**: haarlijnen in plaats van kaarten, hoekige knoppen, grote cijfers met tabulaire getallen en kleine kapitalen als labels. Geen kleurverlopen, geen emoji, geen afgeronde blokken.
- **De versnellingspook** is een SVG-H-patroon waarin de knop echt via neutraal schakelt. Hij komt terug in het tabblad-icoon, de melding, de campagnepagina, het voortgangspaneel en het resultaatscherm.
- Het **gearceerde geel-zwart patroon** betekent altijd "simulatie of voorbeeld". Zo kan niemand demo-uitkomsten verwarren met echte.
- Subtiele beweging: opkomende elementen, oplopende getallen, de schakelbeweging en de veegfysica. Alles valt weg bij `prefers-reduced-motion`.

## Bewuste afwijkingen van eerdere prototypes
- **Versnelling 4 zonder voorstel.** Bij twijfelbestanden zou een voorstel het vertrouwen ondermijnen ("de app wilde mijn cijferlijst weg").
- **Eerst bevestigen, dan pas opruimen.** Het overzicht (fase 6) is een aparte stap, zodat swipen nooit voelt als verwijderen.
- **Eerlijke uitsplitsing** in het resultaat: gesimuleerd, zelf gerapporteerd en technisch bevestigd staan los van elkaar.
- In het onderzoek komt de **taak vóór de meldingen**, zodat het beoordelen van de meldingen de taak niet beïnvloedt. De volgorde van de meldingen volgt een gebalanceerd Latijns vierkant (Williams-design).

## Toegankelijkheid
Volledige toetsenbordbediening (← ↑ → bij het swipen, Z om terug te draaien), een zichtbare focusring (zwart met geel), native `<dialog>` met focus trap, `aria-live` bij keuzes, radio-inputs voor alle segmentkeuzes, Likert-schalen als fieldset, een skiplink en touch targets van minimaal 44 px.

## Open punten
- **Het verslag `prototype ontwikkelen.docx` en de links naar eerdere prototypes waren niet beschikbaar tijdens de bouw.** De teksten van de vier meldingen staan in `src/research/config.ts` en moeten met het verslag worden vergeleken.
- **De Saxion-marketingkit kon niet worden opgehaald.** Het woordmerk `saxion` is een plaatshouder in `src/components/Brand.tsx`. Kleuren staan als variabelen in `src/styles/tokens.css`.
