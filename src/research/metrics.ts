import type { NoticeId, Session, VariantId } from './types';
import { NOTICE_IDS, type Weights } from './config';

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export function median(xs: number[]) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export const timeToFirstAction = (s: Session) => (s.taskStartedAt && s.firstActionAt ? (s.firstActionAt - s.taskStartedAt) / 1000 : null);

/** Uitval: gestart (toestemming gegeven) maar niet afgerond. */
export const isDropout = (s: Session) => s.status === 'afgebroken' || (s.status === 'bezig' && !!s.consentAt);

export function variantStats(sessions: Session[], variant: VariantId) {
  const all = sessions.filter((s) => s.variant === variant && s.status !== 'gepland');
  const withTask = all.filter((s) => s.parts.task);
  const done = withTask.filter((s) => s.counts);
  const ttfa = done.map(timeToFirstAction).filter((x): x is number => x !== null);
  const surveyed = all.filter((s) => s.survey);
  return {
    n: all.length,
    completed: all.filter((s) => s.status === 'afgerond').length,
    dropout: all.filter(isDropout).length,
    dropoutSteps: all.filter(isDropout).map((s) => s.step),
    ttfaMedian: median(ttfa),
    gekozen: mean(done.map((s) => s.counts!.opruimen)),
    bewaard: mean(done.map((s) => s.counts!.bewaren)),
    later: mean(done.map((s) => s.counts!.later)),
    verwijderd: mean(done.map((s) => s.counts!.verwijderd)),
    vrijwilligheid: mean(surveyed.map((s) => s.survey!.vrijwilligheid)),
    kloof: mean(all.filter((s) => s.guess !== undefined && s.actual !== undefined).map((s) => Math.abs(s.actual! - s.guess!))),
    a3Changed: mean(all.filter((s) => s.a3).map((s) => s.a3!.changed)),
    a3Self: all.filter((s) => s.a3?.choseSelf).length,
    bereidheid: mean(surveyed.map((s) => s.survey!.bereidheid)),
  };
}

export function noticeStats(sessions: Session[], w: Weights) {
  const total = w.opvallend + w.geloofwaardig + w.klikintentie || 1;
  const favCount = sessions.filter((s) => s.favorite).length;
  return NOTICE_IDS.map((id: NoticeId) => {
    const r = sessions.flatMap((s) => s.ratings.filter((x) => x.notice === id));
    const opv = mean(r.map((x) => x.opvallend));
    const gel = mean(r.map((x) => x.geloofwaardig));
    const kli = mean(r.map((x) => x.klikintentie));
    const score = opv === null || gel === null || kli === null ? null : (opv * w.opvallend + gel * w.geloofwaardig + kli * w.klikintentie) / total;
    const fav = sessions.filter((s) => s.favorite === id).length;
    return { id, n: r.length, opv, gel, kli, score, fav, favShare: favCount ? fav / favCount : null };
  });
}

/** Platte rijen voor CSV-export: één rij per sessie. */
export function sessionRows(sessions: Session[]) {
  return sessions.map((s) => {
    const row: Record<string, unknown> = {
      herkomst: s.origin === 'real' ? 'echt' : 'GESIMULEERD',
      sessie_id: s.id,
      deelnemer: s.participant,
      aangemaakt: s.createdAt,
      variant: s.variant,
      status: s.status,
      laatste_stap: s.step,
      apparaat: s.device ?? '',
      volgorde_meldingen: s.noticeOrder.join('>'),
      tijd_tot_eerste_actie_s: timeToFirstAction(s) ?? '',
      taakduur_s: s.taskStartedAt && s.taskEndedAt ? Math.round((s.taskEndedAt - s.taskStartedAt) / 100) / 10 : '',
      a2_schatting: s.guess ?? '',
      a2_echt: s.actual ?? '',
      a2_kloof: s.guess !== undefined && s.actual !== undefined ? s.actual - s.guess : '',
      a3_voorgesteld: s.a3?.suggested ?? '',
      a3_vinkjes_weggehaald: s.a3?.changed ?? '',
      a3_zelf_gekozen: s.a3 ? (s.a3.choseSelf ? 1 : 0) : '',
      vers_hele_stapels_weg: s.stacksAll ?? '',
      bekeken: s.counts?.bekeken ?? '',
      gekozen_opruimen: s.counts?.opruimen ?? '',
      later: s.counts?.later ?? '',
      bewaard: s.counts?.bewaren ?? '',
      verwijderd_gesimuleerd: s.counts?.verwijderd ?? '',
      favoriete_melding: s.favorite ?? '',
      vrijwilligheid_1_7: s.survey?.vrijwilligheid ?? '',
      bereidheid_1_7: s.survey?.bereidheid ?? '',
      opmerking: s.survey?.opmerking ?? '',
    };
    for (const id of NOTICE_IDS) {
      const r = s.ratings.find((x) => x.notice === id);
      row[`${id}_positie`] = r?.position ?? '';
      row[`${id}_opvallend`] = r?.opvallend ?? '';
      row[`${id}_geloofwaardig`] = r?.geloofwaardig ?? '';
      row[`${id}_klikintentie`] = r?.klikintentie ?? '';
    }
    return row;
  });
}
