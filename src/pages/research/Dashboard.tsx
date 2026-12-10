import { ResearchShell } from './ResearchShell';
import type { Route } from '../../router';
import { navigate } from '../../router';
import { useSessions, useWeights } from '../../research/store';
import { NOTICES, VARIANTS, DEFAULT_WEIGHTS, LIKERT } from '../../research/config';
import { isDropout, median, noticeStats, sessionRows, timeToFirstAction, variantStats } from '../../research/metrics';
import { downloadText, toCsv } from '../../services/download';
import type { Origin } from '../../research/types';
import { loadLiveLogs } from '../../research/liveLog';
import { formatBytes } from '../../domain/format';

const f1 = (x: number | null, suffix = '') => (x === null ? '—' : `${x.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}${suffix}`);
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');

export function Dashboard({ route }: { route: Route }) {
  const origin: Origin = route.query.get('data') === 'sim' ? 'simulated' : 'real';
  const sessions = useSessions(origin);
  const [w, setW] = useWeights();
  const started = sessions.filter((s) => s.status !== 'gepland');
  const done = started.filter((s) => s.status === 'afgerond');
  const drop = started.filter(isDropout);
  const ttfa = started.map(timeToFirstAction).filter((x): x is number => x !== null);
  const ns = noticeStats(started, w);
  const best = [...ns].filter((n) => n.score !== null).sort((a, b) => b.score! - a.score!)[0];
  const tag = origin === 'real' ? 'echt' : 'GESIMULEERD';
  const date = new Date().toISOString().slice(0, 10);
  const wSum = w.opvallend + w.geloofwaardig + w.klikintentie;

  const exportSessions = () => downloadText(toCsv(sessionRows(started)), `shift-${tag}-sessies-${date}.csv`, 'text/csv;charset=utf-8');
  const exportRatings = () =>
    downloadText(
      toCsv(started.flatMap((s) => s.ratings.map((r) => ({ herkomst: tag, deelnemer: s.participant, variant: s.variant, melding: NOTICES[r.notice].name, positie: r.position, opvallend: r.opvallend, geloofwaardig: r.geloofwaardig, klikintentie: r.klikintentie, kijktijd_s: Math.round(r.ms / 100) / 10, favoriet: s.favorite === r.notice ? 1 : 0 })))),
      `shift-${tag}-meldingen-${date}.csv`,
      'text/csv;charset=utf-8',
    );
  const exportSummary = () =>
    downloadText(
      toCsv([
        ...VARIANTS.map((v) => {
          const st = variantStats(started, v.id);
          return { herkomst: tag, soort: 'variant', naam: v.name, n: st.n, afgerond: st.completed, uitval: st.dropout, mediaan_tijd_eerste_actie_s: st.ttfaMedian ?? '', gem_gekozen: st.gekozen ?? '', gem_bewaard: st.bewaard ?? '', gem_verwijderd: st.verwijderd ?? '', gem_vrijwilligheid: st.vrijwilligheid ?? '', gem_bereidheid: st.bereidheid ?? '' };
        }),
        ...ns.map((n) => ({ herkomst: tag, soort: 'melding', naam: NOTICES[n.id].name, n: n.n, opvallend: n.opv ?? '', geloofwaardig: n.gel ?? '', klikintentie: n.kli ?? '', gewogen_score: n.score ?? '', weging: `${w.opvallend}/${w.geloofwaardig}/${w.klikintentie}`, favoriet: n.fav })),
      ]),
      `shift-${tag}-samenvatting-${date}.csv`,
      'text/csv;charset=utf-8',
    );

  return (
    <ResearchShell title="Dashboard" sim={origin === 'simulated'}>
      <div className="dtoolbar">
        <div className="seg" role="tablist" aria-label="Dataset">
          <button role="tab" aria-selected={origin === 'real'} className={origin === 'real' ? 'is-on' : ''} onClick={() => navigate('/onderzoek/dashboard')}>Echte testdata</button>
          <button role="tab" aria-selected={origin === 'simulated'} className={origin === 'simulated' ? 'is-on' : ''} onClick={() => navigate('/onderzoek/dashboard?data=sim')}>Gesimuleerd</button>
        </div>
        <div className="rrow-btns">
          <button className="btn btn--sm" onClick={exportSessions} disabled={!started.length}>CSV: sessies</button>
          <button className="btn btn--sm" onClick={exportRatings} disabled={!started.length}>CSV: meldingen</button>
          <button className="btn btn--sm" onClick={exportSummary} disabled={!started.length}>CSV: samenvatting</button>
        </div>
      </div>

      {started.length === 0 ? (
        <div className="dempty">
          <p><strong>{origin === 'real' ? 'Nog geen echte testdata.' : 'Geen gesimuleerde data.'}</strong></p>
          <p className="muted">{origin === 'real' ? 'Het dashboard toont alleen resultaten van sessies die echt zijn afgenomen. Start een sessie via ‘Sessies’.' : 'Genereer een demo-dataset op de pagina Sessies.'}</p>
          <a className="btn btn--sm" href="#/onderzoek">Naar sessies</a>
        </div>
      ) : (
        <>
          <dl className="kpis">
            <div><dt>Deelnemers</dt><dd className="num">{started.length}</dd></div>
            <div><dt>Afgerond</dt><dd className="num">{done.length}</dd><span className="small muted">{pct(done.length, started.length)}</span></div>
            <div><dt>Uitval</dt><dd className="num">{drop.length}</dd><span className="small muted">{pct(drop.length, started.length)}</span></div>
            <div><dt>Tijd tot eerste actie</dt><dd className="num">{f1(median(ttfa), ' s')}</dd><span className="small muted">mediaan</span></div>
          </dl>

          <section className="dsec" aria-labelledby="var-h">
            <h2 id="var-h">Prototype A — varianten</h2>
            <div className="tablewrap">
              <table className="rtable rtable--num">
                <thead>
                  <tr><th>Variant</th><th>n</th><th>Afgerond</th><th>Uitval</th><th>Tijd 1e actie (med.)</th><th>Gekozen</th><th>Bewaard</th><th>Later</th><th>Verwijderd</th><th>Vrijwilligheid</th><th>Bereidheid</th></tr>
                </thead>
                <tbody>
                  {VARIANTS.map((v) => {
                    const st = variantStats(started, v.id);
                    return (
                      <tr key={v.id}>
                        <th scope="row">{v.name}</th>
                        <td>{st.n}</td>
                        <td>{st.completed}</td>
                        <td>{st.dropout}{st.dropout > 0 && <span className="small muted"> ({st.dropoutSteps.join(', ')})</span>}</td>
                        <td>{f1(st.ttfaMedian, ' s')}</td>
                        <td>{f1(st.gekozen)}</td>
                        <td>{f1(st.bewaard)}</td>
                        <td>{f1(st.later)}</td>
                        <td>{f1(st.verwijderd)}</td>
                        <td>{f1(st.vrijwilligheid)}</td>
                        <td>{f1(st.bereidheid)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="small">
              A2 gemiddelde kloof (|echt − schatting|): <strong>{f1(variantStats(started, 'A2').kloof)}</strong> bestanden ·
              A3 gemiddeld weggehaalde vinkjes: <strong>{f1(variantStats(started, 'A3').a3Changed)}</strong> van 6 ·
              A3 koos zelf: <strong>{variantStats(started, 'A3').a3Self}</strong>
            </p>
            <p className="small muted">Aantallen zijn gemiddelden per deelnemer (15 voorbeeldbestanden). Schalen 1–{LIKERT}. Lage n? Lees als indicatie, niet als bewijs.</p>
          </section>

          {origin === 'real' && <LiveRuns />}

          <section className="dsec" aria-labelledby="not-h">
            <div className="dsec__h">
              <h2 id="not-h">Prototype B — de vier meldingen</h2>
              <fieldset className="weights">
                <legend className="small">Weging (%)</legend>
                {(['opvallend', 'geloofwaardig', 'klikintentie'] as const).map((k) => (
                  <label key={k} className="small">
                    {k === 'opvallend' ? 'Opvallend' : k === 'geloofwaardig' ? 'Geloofwaardig' : 'Klikintentie'}
                    <input className="input input--num" type="number" min={0} max={100} value={w[k]} onChange={(e) => setW({ ...w, [k]: Math.max(0, Math.min(100, +e.target.value || 0)) })} />
                  </label>
                ))}
                <button className="linkbtn small" onClick={() => setW(DEFAULT_WEIGHTS)}>standaard</button>
                {wSum !== 100 && <span className="small warn">Som is {wSum}%; er wordt genormaliseerd.</span>}
              </fieldset>
            </div>
            <div className="tablewrap">
              <table className="rtable rtable--num">
                <thead><tr><th>Melding</th><th>n</th><th>Opvallend</th><th>Geloofwaardig</th><th>Klikintentie</th><th>Gewogen score</th><th>Favoriet</th></tr></thead>
                <tbody>
                  {ns.map((n) => (
                    <tr key={n.id} className={best && best.id === n.id ? 'is-best' : ''}>
                      <th scope="row">{NOTICES[n.id].name}</th>
                      <td>{n.n}</td>
                      <td>{f1(n.opv)}</td>
                      <td>{f1(n.gel)}</td>
                      <td>{f1(n.kli)}</td>
                      <td><Bar v={n.score} max={LIKERT} /></td>
                      <td>{n.fav} <span className="small muted">({n.favShare === null ? '—' : `${Math.round(n.favShare * 100)}%`})</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {best && <p className="small">Hoogste gewogen score: <strong>{NOTICES[best.id].name}</strong> ({f1(best.score)} van {LIKERT}).</p>}
          </section>
        </>
      )}
    </ResearchShell>
  );
}

function Bar({ v, max }: { v: number | null; max: number }) {
  if (v === null) return <>—</>;
  return (
    <span className="dbar">
      <span className="dbar__track" aria-hidden="true"><span style={{ width: `${(v / max) * 100}%` }} /></span>
      <span className="num">{f1(v)}</span>
    </span>
  );
}

/** Echte-OneDrive-runs op dit apparaat: alleen aantallen, groottes en tijden (zie research/liveLog.ts). */
function LiveRuns() {
  const runs = loadLiveLogs();
  if (!runs.length) return null;
  const sum = (k: 'confirmedN' | 'confirmedBytes' | 'selfReportedN' | 'failedN' | 'weg') => runs.reduce((t, r) => t + r[k], 0);
  const swipe = median(runs.map((r) => r.swipeSec).filter((x): x is number => x !== null));
  return (
    <section className="dsec" aria-labelledby="live-h">
      <h2 id="live-h">Eigen OneDrive — runs op dit apparaat</h2>
      <p>
        Runs: <strong>{runs.length}</strong> ({runs.filter((r) => r.scope === 'testmap').length} testmap) · Weg gekozen: <strong>{sum('weg')}</strong> ·
        Technisch bevestigd: <strong>{sum('confirmedN')}</strong> ({formatBytes(sum('confirmedBytes'))}) · Zelf gemeld: <strong>{sum('selfReportedN')}</strong> ·
        Mislukt: <strong>{sum('failedN')}</strong> · Mediane swipetijd: <strong>{f1(swipe, ' s')}</strong>
      </p>
      <p className="small muted">Zonder bestandsnamen, mappen of id's. Alleen lokaal opgeslagen.</p>
    </section>
  );
}
