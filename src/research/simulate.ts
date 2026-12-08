import type { Session, VariantId } from './types';
import { NOTICE_IDS } from './config';
import { noticeOrderFor } from './assign';

/**
 * GESIMULEERDE dataset om het dashboard te demonstreren. Waarden zijn willekeurig
 * gegenereerd en zeggen NIETS over echte studenten. Alle sessies krijgen origin 'simulated'.
 */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export function simulateSessions(n = 40, seed = 7): Session[] {
  const r = rng(seed);
  const likert = (bias = 0) => Math.max(1, Math.min(7, Math.round(4 + bias + (r() - 0.5) * 4)));
  const variants: VariantId[] = ['A1', 'A2', 'A3', 'VERS'];
  const out: Session[] = [];
  const t0 = Date.now() - 6 * 86_400_000;
  for (let i = 0; i < n; i++) {
    const variant = variants[i % 4];
    const created = t0 + i * 3_600_000 * 3;
    const drop = r() < 0.12;
    const start = created + 60_000;
    const ttfa = 2000 + r() * (variant === 'A3' ? 6000 : 12000);
    const opr = Math.round(4 + r() * 6);
    const bew = Math.round(3 + r() * 6);
    const opr2 = Math.min(opr, 9);
    const lat = Math.max(0, 15 - opr2 - Math.min(bew, 5));
    out.push({
      id: `sim-${i}`,
      participant: `S${String(i + 1).padStart(3, '0')}`,
      origin: 'simulated',
      createdAt: new Date(created).toISOString(),
      variant,
      noticeOrder: noticeOrderFor(i),
      parts: { notices: true, task: true, survey: true },
      status: drop ? 'afgebroken' : 'afgerond',
      step: drop ? (r() < 0.5 ? 'taak' : 'meldingen') : 'klaar',
      device: r() < 0.6 ? 'mobiel' : 'desktop',
      consentAt: new Date(created).toISOString(),
      taskStartedAt: drop ? undefined : start,
      firstActionAt: drop ? undefined : start + ttfa,
      taskEndedAt: drop ? undefined : start + 60_000 + r() * 90_000,
      guess: variant === 'A2' && !drop ? Math.round(200 + r() * 900) : undefined,
      actual: variant === 'A2' && !drop ? 1270 : undefined,
      a3: variant === 'A3' && !drop ? { suggested: 6, changed: Math.floor(r() * 3), choseSelf: r() < 0.15 } : undefined,
      stacksAll: variant === 'VERS' && !drop ? Math.floor(r() * 3) : undefined,
      counts: drop ? undefined : { opruimen: opr2, bewaren: Math.min(bew, 5), later: lat, verwijderd: Math.round(opr2 * (0.7 + r() * 0.3)), bekeken: opr2 + Math.min(bew, 5) + lat, totaal: 15 },
      ratings: drop
        ? []
        : noticeOrderFor(i).map((id, pos) => ({
            notice: id,
            position: pos + 1,
            opvallend: likert(id === 'getal' ? 1 : 0),
            geloofwaardig: likert(id === 'samen' ? -0.5 : 0.3),
            klikintentie: likert(id === 'eenklik' ? 1 : 0),
            ms: Math.round(4000 + r() * 9000),
          })),
      favorite: drop ? undefined : NOTICE_IDS[Math.floor(r() * 4)],
      survey: drop ? undefined : { vrijwilligheid: likert(variant === 'A3' ? -0.5 : 1), bereidheid: likert(0.5) },
      endedAt: new Date(created + 400_000).toISOString(),
    });
  }
  return out;
}
