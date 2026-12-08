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
  /** Aantal personen met wie het bestand gedeeld is (0 = privé). */
  sharedWith: number;
  sharedNames?: string[];
  /** Map-type hint die de classificatie gebruikt. */
  origin: 'downloads' | 'screenshots' | 'documents' | 'pictures' | 'shared-project' | 'desktop';
  /** Optioneel: hash van de inhoud (Graph levert quickXorHash). Gelijke hash = exact duplicaat. */
  contentHash?: string;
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
  | 'confirmed'; // technisch bevestigd via Microsoft Graph (vereist koppeling)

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
