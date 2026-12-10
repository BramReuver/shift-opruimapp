import { useEffect } from 'react';
import { CAMPAIGN, CHANNELS, type ChannelId } from '../../config/campaign';
import { Shell } from '../../components/Shell';
import { navigate, type Route } from '../../router';
import { useStudent } from '../../state/student';
import { remaining } from '../../domain/deck';
import { useLive } from '../../state/live';

/** Scherm 1 — één zin uitleg, één knop. Ook de landing voor alle campagnekanalen (?bron=…). */
export function Start({ route }: { route: Route }) {
  const { state, dispatch, files } = useStudent();
  const live = useLive();
  const graph = live.mode === 'graph';
  const isLocal = live.mode === 'local';
  const bron = route.query.get('bron');

  useEffect(() => {
    if (bron) dispatch({ type: 'arrive', channel: (bron in CHANNELS ? bron : 'direct') as ChannelId });
  }, [bron, dispatch]);

  const open = remaining(files, state.deck.decisions).length;
  const busy = state.deck.history.length > 0 && open > 0;
  const go = () => {
    dispatch({ type: 'start' });
    navigate('/swipen');
  };

  return (
    <Shell>
      <section className="start">
        <div className="start__art" aria-hidden="true">
          <span className="start__ghost start__ghost--1" />
          <span className="start__ghost start__ghost--2" />
          <span className="start__ghost start__ghost--3">
            <span className="start__chip start__chip--weg">← Weg</span>
            <span className="start__chip start__chip--bewaar">Bewaar →</span>
          </span>
        </div>
        <div className="start__text">
          <p className="eyebrow rise">Even terugschakelen</p>
          <h1 className="start__h rise rise-1">Ruim je oude bestanden op.</h1>
          <p className="start__lead rise rise-1">
            {isLocal
              ? <>Je ziet {files.length} bestanden uit je map <strong>{live.localName || 'met gekozen bestanden'}</strong>{live.truncated ? ' (de oudste)' : ''}: swipe naar links om ze weg te doen, naar rechts om ze te bewaren.</>
              : graph
              ? <>Je ziet {files.length} bestanden uit {live.scope?.kind === 'folder' ? <>je testmap <strong>{live.scope.name}</strong></> : 'je OneDrive'}: swipe naar links om ze weg te doen, naar rechts om ze te bewaren.</>
              : <>Je ziet {files.length || 15} bestanden die je lang niet hebt geopend: swipe naar links om ze weg te doen, naar rechts om ze te bewaren.</>}
          </p>
          <p className="start__time rise rise-2">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5.5l3.5 2" /></svg>
            Duurt ongeveer {CAMPAIGN.minutes} minuten
          </p>
          <button className="btn btn--primary btn--big rise rise-3" onClick={go} disabled={graph && files.length === 0}>
            {busy ? `Verder (${files.length - open} van ${files.length})` : 'Start'}
          </button>
          {graph && files.length === 0 && live.phase === 'ready' && <p className="small">Er staan geen bestanden in deze map. <a href="#/eigen-onedrive">Kies een andere map</a>.</p>}
          {graph && live.phase === 'restoring' && <p className="small muted" role="status">Je OneDrive opnieuw laden…</p>}
          <p className="start__note small muted rise rise-3">Jij kiest zelf. Er verdwijnt niets zonder dat jij het doet.</p>
          <div className="start__alt rise rise-3">
            {isLocal ? (
              <>
                <a className="linkbtn" href="#/eigen-map">Andere map kiezen</a>
                <button className="linkbtn" onClick={() => live.useDemo()}>Terug naar de demo</button>
              </>
            ) : graph ? (
              <>
                <a className="linkbtn" href="#/eigen-onedrive">Andere map kiezen</a>
                <button className="linkbtn" onClick={() => live.useDemo()}>Terug naar de demo</button>
              </>
            ) : (
              <>
                <button className="btn btn--ghost" onClick={() => navigate('/eigen-map')}>Kies een map op je computer</button>
                {live.configured ? (
                  <button className="btn btn--ghost" onClick={() => navigate('/eigen-onedrive')}>Gebruik mijn eigen OneDrive</button>
                ) : (
                  <>
                    <button className="btn btn--ghost" disabled aria-describedby="no-live">Gebruik mijn eigen OneDrive</button>
                    <p id="no-live" className="small muted">Eigen OneDrive is in deze versie niet ingesteld (geen client-id). De demo en je eigen map werken gewoon.</p>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </Shell>
  );
}
