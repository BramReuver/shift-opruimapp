import { useMemo, useRef, useState } from 'react';
import type { Decision, GearId } from '../../domain/types';
import type { VariantId } from '../../research/types';
import { classify } from '../../domain/classify';
import { SAMPLE_FILES } from '../../data/sampleFiles';
import { InsightPanel } from '../../components/Insight';
import { SwipeDeck } from '../../components/SwipeDeck';
import { ProposalList } from '../../components/ProposalList';
import { GearFlow } from '../../components/GearFlow';
import { formatBytes, plural } from '../../domain/format';

export interface TaskResult {
  counts: { opruimen: number; later: number; bewaren: number; verwijderd: number; bekeken: number; totaal: number };
  guess?: number;
}

/** Voert één variant van prototype A uit met eigen, tijdelijke staat (niet de studentstaat). */
export function TaskRunner({ variant, onFirstAction, onDone }: { variant: VariantId; onFirstAction: () => void; onDone: (r: TaskResult) => void }) {
  const files = useMemo(() => classify(SAMPLE_FILES), []);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [history, setHistory] = useState<string[]>([]);
  const [phase, setPhase] = useState<'intro' | 'work' | 'confirm'>(variant === 'VERS' || variant === 'A3' ? 'work' : 'intro');
  const [gear, setGear] = useState<GearId>(1);
  const [done, setDone] = useState<GearId[]>([]);
  const guess = useRef<number | undefined>(undefined);
  const first = useRef(false);

  const decide = (ids: string[], d: Decision) => {
    if (!first.current) {
      first.current = true;
      onFirstAction();
    }
    setDecisions((x) => ({ ...x, ...Object.fromEntries(ids.map((id) => [id, d])) }));
    setHistory((h) => [...h, ...ids]);
  };
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setDecisions((x) => {
      const n = { ...x };
      delete n[last];
      return n;
    });
    setHistory((h) => h.slice(0, -1));
  };

  const count = (d: Decision) => Object.values(decisions).filter((x) => x === d).length;
  const cleanBytes = files.filter((f) => decisions[f.id] === 'opruimen').reduce((t, f) => t + f.sizeBytes, 0);
  const finish = (deleted: boolean) =>
    onDone({
      counts: { opruimen: count('opruimen'), later: count('later'), bewaren: count('bewaren'), verwijderd: deleted ? count('opruimen') : 0, bekeken: Object.keys(decisions).length, totaal: files.length },
      guess: guess.current,
    });

  if (phase === 'intro') {
    return (
      <div className="task">
        <InsightPanel files={files} mode={variant === 'A2' ? 'guess' : 'number'} onGuess={(g) => (guess.current = g)} />
        <div className="go">
          <button className="btn btn--primary" onClick={() => setPhase('work')}>Bekijk de bestanden <span className="arrow" aria-hidden="true">→</span></button>
        </div>
      </div>
    );
  }

  if (phase === 'confirm') {
    const n = count('opruimen');
    return (
      <div className="task task--confirm">
        <h2>Je opruimlijst</h2>
        <p>{plural(n, 'bestand', 'bestanden')} ({formatBytes(cleanBytes)}) · {count('bewaren')} bewaard · {count('later')} later.</p>
        <p className="callout small"><strong>Test.</strong> Er wordt niets echt verwijderd.</p>
        <div className="go">
          <button className="btn btn--ghost" onClick={() => finish(false)}>Toch niets opruimen</button>
          <button className="btn btn--primary" onClick={() => finish(true)} disabled={!n}>Ruim {n} bestanden op</button>
        </div>
      </div>
    );
  }

  if (variant === 'VERS') {
    return (
      <GearFlow
        files={files}
        decisions={decisions}
        gear={gear}
        done={done}
        onGear={setGear}
        onGearDone={(g) => setDone((d) => (d.includes(g) ? d : [...d, g]))}
        onDecide={decide}
        onUndo={undo}
        history={history}
        onFinish={() => setPhase('confirm')}
        finishLabel="Klaar"
      />
    );
  }

  if (variant === 'A3') {
    return (
      <div className="task">
        <header className="page__head">
          <h2 className="task__h">We hebben een selectie voor je klaargezet.</h2>
          <p className="muted">Pas aan wat je wilt. Daarna bevestig je in één keer.</p>
        </header>
        <ProposalList
          files={files}
          confirmLabel="Bevestig selectie"
          onConfirm={(choices) => {
            (['opruimen', 'later', 'bewaren'] as Decision[]).forEach((d) => {
              const ids = Object.entries(choices).filter(([, v]) => v === d).map(([k]) => k);
              if (ids.length) decide(ids, d);
            });
            setPhase('confirm');
          }}
        />
      </div>
    );
  }

  // A1 / A2: alle bestanden één voor één.
  const open = files.filter((f) => !decisions[f.id]);
  return (
    <div className="task task--swipe">
      <div className="task__top">
        <div className="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={files.length} aria-valuenow={files.length - open.length} aria-label="Voortgang">
          <span style={{ transform: `scaleX(${(files.length - open.length) / files.length})` }} />
        </div>
        <button className="btn btn--sm" onClick={() => setPhase('confirm')}>Ik ben klaar</button>
      </div>
      {open.length ? (
        <SwipeDeck files={open} onDecide={(f, d) => decide([f.id], d)} onUndo={undo} canUndo={history.length > 0} remainingLabel={`Nog ${open.length}.`} />
      ) : (
        <div className="geardone"><p className="geardone__h">Alles bekeken.</p><button className="btn btn--primary" onClick={() => setPhase('confirm')}>Verder</button></div>
      )}
    </div>
  );
}
