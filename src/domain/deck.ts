import type { CandidateFile, Decision } from './types';

/**
 * Pure logica achter de kaartstapel ("Tinder voor bestanden").
 * Geen React, zodat het los te testen is en zowel de studentflow als
 * de onderzoeksvarianten precies dezelfde regels gebruiken.
 *
 * Richting → keuze: links = Weg ('opruimen'), rechts = Bewaar ('bewaren'), omhoog = Later ('later').
 */

export interface DeckState {
  decisions: Record<string, Decision>;
  history: string[];
}

export const emptyDeck = (): DeckState => ({ decisions: {}, history: [] });

export const LABEL: Record<Decision, string> = { opruimen: 'Weg', bewaren: 'Bewaar', later: 'Later' };

export function decide(s: DeckState, ids: string | string[], d: Decision): DeckState {
  const list = Array.isArray(ids) ? ids : [ids];
  const decisions = { ...s.decisions };
  list.forEach((id) => (decisions[id] = d));
  return { decisions, history: [...s.history.filter((h) => !list.includes(h)), ...list] };
}

export function undo(s: DeckState): DeckState {
  const last = s.history[s.history.length - 1];
  if (!last) return s;
  const decisions = { ...s.decisions };
  delete decisions[last];
  return { decisions, history: s.history.slice(0, -1) };
}

export function clear(s: DeckState, ids: string[]): DeckState {
  const decisions = { ...s.decisions };
  ids.forEach((id) => delete decisions[id]);
  return { decisions, history: s.history.filter((h) => !ids.includes(h)) };
}

export const remaining = <F extends CandidateFile>(files: F[], decisions: Record<string, Decision>) => files.filter((f) => !decisions[f.id]);

export function tally(files: CandidateFile[], decisions: Record<string, Decision>) {
  const t = { weg: 0, bewaar: 0, later: 0, wegBytes: 0, reviewed: 0, total: files.length };
  for (const f of files) {
    const d = decisions[f.id];
    if (!d) continue;
    t.reviewed++;
    if (d === 'opruimen') {
      t.weg++;
      t.wegBytes += f.sizeBytes;
    } else if (d === 'bewaren') t.bewaar++;
    else t.later++;
  }
  return t;
}

export interface Thresholds {
  x: number;
  y: number;
}
export const DEFAULT_THRESHOLDS: Thresholds = { x: 100, y: 90 };

/** Welke keuze hoort bij een sleepbeweging? null = terugveren. */
export function swipeIntent(dx: number, dy: number, t: Thresholds = DEFAULT_THRESHOLDS): Decision | null {
  if (dx <= -t.x) return 'opruimen';
  if (dx >= t.x) return 'bewaren';
  if (dy <= -t.y && Math.abs(dx) < t.x) return 'later';
  return null;
}

/** Hoe sterk elke richting nu "trekt" (0–1), voor kleur en label tijdens het slepen. */
export function swipeStrength(dx: number, dy: number, t: Thresholds = DEFAULT_THRESHOLDS) {
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const weg = clamp(-dx / t.x);
  const bewaar = clamp(dx / t.x);
  const later = clamp(-dy / t.y) * (1 - Math.max(weg, bewaar));
  return { opruimen: weg, bewaren: bewaar, later };
}

/** De richting die op dit moment het sterkst trekt (voor het label), of null. */
export function leading(dx: number, dy: number, t: Thresholds = DEFAULT_THRESHOLDS): Decision | null {
  const s = swipeStrength(dx, dy, t);
  const [d, v] = (Object.entries(s) as [Decision, number][]).sort((a, b) => b[1] - a[1])[0];
  return v > 0.15 ? d : null;
}

/** Kleine rotatie zoals bij Tinder: maximaal ±14°. */
export const rotationFor = (dx: number) => Math.max(-14, Math.min(14, dx / 18));
