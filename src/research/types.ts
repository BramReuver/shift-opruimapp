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
  guess?: number;
  counts?: { opruimen: number; later: number; bewaren: number; verwijderd: number; bekeken: number; totaal: number };
  ratings: NoticeRating[];
  favorite?: NoticeId;
  survey?: { vrijwilligheid: number; bereidheid: number; opmerking?: string };
  endedAt?: string;
}

export interface ResearchStore {
  sessions: Session[];
}
