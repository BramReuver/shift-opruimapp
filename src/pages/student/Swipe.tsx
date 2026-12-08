import { useEffect } from 'react';
import { Shell } from '../../components/Shell';
import { SwipeDeck } from '../../components/SwipeDeck';
import { useStudent } from '../../state/student';
import { navigate } from '../../router';
import { remaining, tally } from '../../domain/deck';
import { formatBytes } from '../../domain/format';

/** Scherm 2 — de kaartstapel. */
export function Swipe() {
  const { files, state, dispatch, loading } = useStudent();
  const open = remaining(files, state.deck.decisions);
  const t = tally(files, state.deck.decisions);
  const pos = Math.min(t.reviewed + 1, files.length);

  useEffect(() => {
    if (!loading && files.length && open.length === 0) {
      dispatch({ type: 'swipeDone' });
      navigate('/samenvatting', { replace: true });
    }
  }, [loading, files.length, open.length, dispatch]);

  return (
    <Shell>
      <div className="swipe">
        <div className="status">
          <p className="status__pos">
            <span className="num"><strong>{pos}</strong> van {files.length}</span>
          </p>
          <p className="status__weg" aria-live="polite">
            <span className="sr-only">Gekozen om weg te doen: </span>
            <span className="num">{formatBytes(t.wegBytes || 0)}</span> weg
          </p>
          <div className="status__bar" role="progressbar" aria-label="Voortgang" aria-valuemin={0} aria-valuemax={files.length} aria-valuenow={t.reviewed} aria-valuetext={`${t.reviewed} van ${files.length} bekeken`}>
            <span style={{ transform: `scaleX(${files.length ? t.reviewed / files.length : 0})` }} />
          </div>
        </div>
        <h1 className="sr-only">Bestanden beoordelen</h1>
        {loading ? (
          <p>Even laden…</p>
        ) : (
          <SwipeDeck
            files={open}
            onDecide={(f, d) => dispatch({ type: 'decide', ids: [f.id], decision: d })}
            onUndo={() => dispatch({ type: 'undo' })}
            canUndo={state.deck.history.length > 0}
          />
        )}
      </div>
    </Shell>
  );
}
