import type { NoticeId, VariantId } from './types';

export const VARIANTS: { id: VariantId; name: string; desc: string }[] = [
  { id: 'A1', name: 'A1 · Het getal', desc: 'Start met één groot getal: hoeveel bestanden al een jaar niet geopend zijn.' },
  { id: 'A2', name: 'A2 · Raad eerst', desc: 'Deelnemer schat eerst zelf, daarna volgt het echte getal.' },
  { id: 'A3', name: 'A3 · Wij stellen voor', desc: 'Een kant-en-klare selectie die de deelnemer aanpast en bevestigt.' },
  { id: 'VERS', name: 'SHIFT Versnellen', desc: 'Vier versnellingen met de versnellingspook als voortgang.' },
];

/**
 * De vier meldingen uit prototype B. CONTROLEER de teksten tegen het verslag
 * (prototype ontwikkelen.docx) — het verslag was niet beschikbaar tijdens de bouw.
 * Alle varianten delen titelstructuur en knoppen, zodat alleen de boodschap verschilt.
 */
export const NOTICES: Record<NoticeId, { name: string; title: string; body: string }> = {
  getal: {
    name: 'Het getal',
    title: 'Blok klaar? 1.270 bestanden wachten.',
    body: 'Zoveel bestanden heb je al een jaar niet geopend. Ruim er in 2 minuten een paar van op.',
  },
  samen: {
    name: 'Samen',
    title: 'Blok klaar? Je groep schakelt ook terug.',
    body: 'Aan het eind van het blok ruimen we samen op. Doe je mee? Het kost 2 minuten.',
  },
  eenklik: {
    name: 'Eén klik',
    title: 'Blok klaar? Eén klik.',
    body: 'Eén klik en je ziet wat weg kan. Jij beslist wat er blijft.',
  },
  voorjezelf: {
    name: 'Voor jezelf',
    title: 'Blok klaar? Doe het voor jezelf.',
    body: 'Ruim op wat je niet meer nodig hebt. Volgend blok vind je alles sneller terug.',
  },
};

export const NOTICE_IDS = Object.keys(NOTICES) as NoticeId[];

export const DEFAULT_WEIGHTS = { opvallend: 25, geloofwaardig: 25, klikintentie: 50 };
export type Weights = typeof DEFAULT_WEIGHTS;

export const LIKERT = 7;
export const RATING_ITEMS = [
  { key: 'opvallend', q: 'Deze melding valt mij op.' },
  { key: 'geloofwaardig', q: 'Ik vind deze melding geloofwaardig.' },
  { key: 'klikintentie', q: 'Ik zou op ‘Start met opruimen’ klikken.' },
] as const;

export const SURVEY_ITEMS = [
  { key: 'vrijwilligheid', q: 'Ik had het gevoel dat ik zelf kon kiezen wat ik deed.' },
  { key: 'bereidheid', q: 'Ik ben van plan om mijn eigen OneDrive binnenkort op te ruimen.' },
] as const;

/** Toegangscode voor de onderzoeksomgeving (geen beveiliging, wel scheiding). */
export const RESEARCH_CODE = (import.meta.env.VITE_RESEARCH_CODE as string | undefined) ?? 'shift2026';
