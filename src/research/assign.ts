import type { NoticeId, Session, VariantId } from './types';
import { NOTICE_IDS } from './config';

/**
 * Gebalanceerd Latijns vierkant (Williams-design) voor 4 condities:
 * elke melding komt even vaak op elke positie én na elke andere melding.
 */
const WILLIAMS_4 = [
  [0, 1, 3, 2],
  [1, 2, 0, 3],
  [2, 3, 1, 0],
  [3, 0, 2, 1],
];

export function noticeOrderFor(index: number, ids: NoticeId[] = NOTICE_IDS): NoticeId[] {
  return WILLIAMS_4[index % 4].map((i) => ids[i]);
}

/** Wijs de variant toe met de minste deelnemers; bij gelijkspel willekeurig. */
export function balancedVariant(sessions: Session[], variants: VariantId[], rnd = Math.random): VariantId {
  const counts = variants.map((v) => sessions.filter((s) => s.variant === v).length);
  const min = Math.min(...counts);
  const options = variants.filter((_, i) => counts[i] === min);
  return options[Math.floor(rnd() * options.length)];
}

export function nextParticipantCode(sessions: Session[]): string {
  const nums = sessions.map((s) => parseInt(s.participant.replace(/\D/g, ''), 10)).filter((n) => !isNaN(n));
  const n = (nums.length ? Math.max(...nums) : 0) + 1;
  return `P${String(n).padStart(3, '0')}`;
}

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
