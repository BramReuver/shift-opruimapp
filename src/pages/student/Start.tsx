import { useEffect } from 'react';
import { CAMPAIGN, CHANNELS, type ChannelId } from '../../config/campaign';
import { Shell } from '../../components/Shell';
import { navigate, type Route } from '../../router';
import { useStudent } from '../../state/student';
import { remaining } from '../../domain/deck';

/** Scherm 1 — één zin uitleg, één knop. Ook de landing voor alle campagnekanalen (?bron=…). */
export function Start({ route }: { route: Route }) {
  const { state, dispatch, files } = useStudent();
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
            Je ziet {files.length || 15} bestanden die je lang niet hebt geopend: swipe naar links om ze weg te doen, naar rechts om ze te bewaren.
          </p>
          <p className="start__time rise rise-2">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5.5l3.5 2" /></svg>
            Duurt ongeveer {CAMPAIGN.minutes} minuten
          </p>
          <button className="btn btn--primary btn--big rise rise-3" onClick={go}>
            {busy ? `Verder (${files.length - open} van ${files.length})` : 'Start'}
          </button>
          <p className="start__note small muted rise rise-3">Jij kiest zelf. Er verdwijnt niets zonder dat jij het doet.</p>
        </div>
      </section>
    </Shell>
  );
}
