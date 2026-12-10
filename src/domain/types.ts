/** Kernmodellen. Bewust los van React en van de databron, zodat dezelfde typen
 *  straks gevuld kunnen worden vanuit Microsoft Graph (zie services/graphSource.ts). */

export type GearId = 1 | 2 | 3 | 4;

/** De drie keuzes die een student per bestand heeft. */
export type Decision = 'opruimen' | 'later' | 'bewaren';

/** Wat de app per bestand voorstelt. 'nadenken' = geen voorstel, student beslist zelf. */
export type Suggestion = 'opruimen' | 'bewaren' | 'nadenken';

export interface CandidateFile {
  id: string;
  name: string;
  /** Extensie zonder punt, lowercase. */
  ext: string;
  sizeBytes: number;
  /** Pad zoals de student het in OneDrive ziet, bijv. "OneDrive › Downloads". */
  location: string;
  /** Laatst geopend/gewijzigd; null = onbekend. */
  lastUsed: string | null;
  /** Wat lastUsed betekent. Graph levert 'laatst geopend' niet voor elk account: dan valt de app terug op 'gewijzigd'. */
  lastUsedKind?: 'opened' | 'modified';
  /** Aantal personen met wie het bestand gedeeld is (0 = privé). */
  sharedWith: number;
  sharedNames?: string[];
  /** false = gedeeld, maar met hoeveel mensen is onbekend (Graph-'shared'-facet zonder aantallen). */
  sharedCountKnown?: boolean;
  /** Map-type hint die de classificatie gebruikt. */
  origin: 'downloads' | 'screenshots' | 'documents' | 'pictures' | 'shared-project' | 'desktop';
  /** Optioneel: hash van de inhoud (Graph levert quickXorHash). Gelijke hash = exact duplicaat. */
  contentHash?: string;
  /** Alleen bij een echte OneDrive: eTag om te zien of het bestand sinds het laden is gewijzigd (If-Match → 412). */
  etag?: string;
  webUrl?: string;
  /** Laatst gewijzigd (los van lastUsed), voor het bevestigingsscherm. */
  lastModified?: string | null;
}

export interface ClassifiedFile extends CandidateFile {
  gear: GearId;
  suggestion: Suggestion;
  /** Korte, menselijke reden ("Al 14 maanden niet geopend"). */
  reason: string;
  /** Voor versies/duplicaten: naam van de versie die blijft staan. */
  keeps?: string;
}

/** Drie soorten "verwijderd", strikt gescheiden in opslag en weergave. */
export type DeletionStatus =
  | 'simulated' // demo: er is niets echt verwijderd
  | 'self-reported' // student zegt het zelf in OneDrive gedaan te hebben
  | 'confirmed'; // technisch bevestigd: DELETE gaf 204 én een vervolg-GET gaf 404

/** Waarom een echte verwijdering niet is gelukt. Mislukt telt nooit mee als opgeruimd. */
export type DeleteFailReason =
  | 'not-found' // bestond al niet meer (404)
  | 'changed' // gewijzigd sinds het laden (412)
  | 'shared-not-allowed' // gedeeld en niet apart aangevinkt
  | 'not-in-scope' // niet in de geladen lijst / buiten de testmap
  | 'unverified' // DELETE leek te lukken, maar het item bestaat nog
  | 'forbidden' // geen schrijfrechten (403)
  | 'throttled' // te veel verzoeken (429), ook na wachten
  | 'offline'
  | 'aborted'
  | 'error';

export type DeleteOutcome =
  | { id: string; status: 'confirmed' | 'simulated'; bytes: number }
  | { id: string; status: 'failed'; reason: DeleteFailReason; bytes: number };

export interface DeletionRecord {
  fileId: string;
  status: DeletionStatus;
  at: string;
}

export interface GearInfo {
  id: GearId;
  name: string;
  short: string;
  lead: string;
}
