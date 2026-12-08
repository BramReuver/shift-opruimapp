export type VariantId = 'A1' | 'A2' | 'A3' | 'VERS';
export type NoticeId = 'getal' | 'samen' | 'eenklik' | 'voorjezelf';
export type Origin = 'real' | 'simulated';
export type SessionStatus = 'gepland' | 'bezig' | 'afgerond' | 'afgebroken';
export type Step = 'start' | 'toestemming' | 'meldingen' | 'favoriet' | 'taak' | 'vragen' | 'klaar';

export interface NoticeRating {
  notice: NoticeId;
  position: number;
  opvallend: number;
  geloofwaardig: number;
  klikintentie: number;
  ms: number;
}

export interface Session {
  id: string;
  participant: string;
  origin: Origin;
  createdAt: string;
  variant: VariantId;
  noticeOrder: NoticeId[];
  parts: { notices: boolean; task: boolean; survey: boolean };
  status: SessionStatus;
  step: Step;
  device?: 'mobiel' | 'desktop';
  consentAt?: string;
  taskStartedAt?: number;
  firstActionAt?: number;
  taskEndedAt?: number;
  /** A2: geschat aantal bestanden dat een jaar niet geopend is, en het echte (voorbeeld)getal. */
  guess?: number;
  actual?: number;
  /** A3: 6 voorgestelde bestanden; hoeveel vinkjes (Weg) de deelnemer weghaalde, of koos hij zelf. */
  a3?: { suggested: number; changed: number; choseSelf: boolean };
  /** Versnellen: hoe vaak een hele stapel met één tik weg ging. */
  stacksAll?: number;
  counts?: { opruimen: number; later: number; bewaren: number; verwijderd: number; bekeken: number; totaal: number };
  ratings: NoticeRating[];
  favorite?: NoticeId;
  survey?: { vrijwilligheid: number; bereidheid: number; opmerking?: string };
  endedAt?: string;
}

export interface ResearchStore {
  sessions: Session[];
}
