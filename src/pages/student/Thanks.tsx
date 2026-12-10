import { useEffect } from 'react';
import { ConnectionPanel, Shell } from '../../components/Shell';
import { useLive } from '../../state/live';
import { ledger } from '../../domain/deletion';
import { appendLiveLog, buildLiveLog } from '../../research/liveLog';
import { GearShifter } from '../../components/GearShifter';
import { useStudent } from '../../state/student';
import { navigate } from '../../router';
import { tally } from '../../domain/deck';
import { formatBytes } from '../../domain/format';
import { MOMENTS } from '../../config/campaign';

/** Kort bedankscherm, met de drie soorten verwijdering strikt gescheiden. */
export function Thanks() {
  const { files, state, reset } = useStudent();
  const live = useLive();
  const graph = live.mode === 'graph';
  const isLocal = live.mode === 'local';
  const real = graph || isLocal;
  const t = tally(files, state.deck.decisions);
  const L = ledger(live.mode, files, state.deck.decisions, state.cleaned, live.outcomes);
  const m = MOMENTS.find((x) => x.id === state.moment);
  const doneCount = real ? L.confirmed.n + L.selfReported.n : L.simulated.n;

  // Onderzoekslog voor echte-OneDrive-sessies: één keer per afronding, alleen getallen.
  useEffect(() => {
    if (!graph || !state.doneAt || !live.scope) return;
    const flag = `saxion-shift:live-logged:${state.doneAt}`;
    if (sessionStorage.getItem(flag)) return;
    try {
      appendLiveLog(
        buildLiveLog({ now: state.doneAt, scope: live.scope.kind, loaded: files.length, truncated: live.truncated, counts: t, ledger: L, startedAt: state.startedAt, swipeDoneAt: state.swipeDoneAt }),
        files,
      );
      sessionStorage.setItem(flag, '1');
    } catch {
      /* liever geen log dan een log met bestandsgegevens */
    }
  }, [graph, state.doneAt, state.startedAt, state.swipeDoneAt, live.scope, live.truncated, files, t, L]);

  return (
    <Shell>
      <section className="panel thanks">
        <GearShifter gear={4} done={[1, 2, 3, 4]} size={96} label="Alle versnellingen gehad" />
        <h1>Dank je wel!</h1>
        <p className="thanks__lead">
          {real && L.confirmed.n > 0
            ? <>Je hebt <strong>{formatBytes(L.confirmed.bytes)}</strong> vrijgemaakt, technisch bevestigd door {isLocal ? 'de app' : 'OneDrive'}.</>
            : doneCount > 0
              ? <>Je hebt <strong>{formatBytes(real ? L.selfReported.bytes : L.simulated.bytes)}</strong> echt opgeruimd.</>
              : t.weg > 0
                ? <>Je opruimlijst staat klaar: {t.weg} {t.weg === 1 ? 'bestand' : 'bestanden'}.</>
                : <>Je weet nu weer wat er staat.</>}
        </p>
        <ul className="thanks__list small">
          <li>Bekeken: {t.reviewed} van {t.total}</li>
          {real ? (
            <>
              <li>Technisch bevestigd {isLocal ? 'verwijderd' : 'in de prullenbak'}: {L.confirmed.n} ({formatBytes(L.confirmed.bytes)})</li>
              <li>Zelf gemeld (checklist): {L.selfReported.n}</li>
              {L.failed > 0 && <li>Niet gelukt, telt niet mee: {L.failed}</li>}
              <li>Op je opruimlijst: {L.planned}</li>
            </>
          ) : (
            <li>Echt opgeruimd: {L.simulated.n} van {t.weg} <span className="muted">(gesimuleerd, demo)</span></li>
          )}
          <li>Volgende keer: {m ? m.label.toLowerCase() : '—'}{state.reminder ? ' (in je agenda)' : ''}</li>
        </ul>
        {isLocal ? (
          <>
            {L.confirmed.n > 0 && <p className="small">Bestanden die de app verwijderde, zijn echt weg. Wat je zelf verwijderde, staat in de Prullenbak van je computer.</p>}
            <div className="panel__cta">
              <button className="btn" onClick={() => navigate('/eigen-map')}>Nog een map opruimen</button>
              <button className="btn btn--ghost" onClick={() => { live.useDemo(); navigate('/'); }}>Klaar, terug naar de demo</button>
            </div>
          </>
        ) : graph ? (
          <>
            <p className="small">Verwijderde bestanden staan in de prullenbak van OneDrive. Hoe lang ze daar blijven, hangt af van je account en je organisatie.</p>
            <ConnectionPanel />
          </>
        ) : (
          <button className="btn btn--ghost" onClick={() => { reset(); navigate('/'); }}>Opnieuw beginnen (demo)</button>
        )}
      </section>
    </Shell>
  );
}
