import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ClassifiedFile, Decision, GearId } from '../domain/types';
import { GEARS, gearById } from '../config/gears';
import { formatBytes, plural } from '../domain/format';
import { GearShifter } from './GearShifter';
import { SwipeDeck } from './SwipeDeck';
import { ProposalList } from './ProposalList';

export interface GearFlowProps {
  files: ClassifiedFile[];
  decisions: Record<string, Decision>;
  gear: GearId;
  done: GearId[];
  onGear: (g: GearId) => void;
  onGearDone: (g: GearId) => void;
  onDecide: (ids: string[], d: Decision) => void;
  onUndo: () => void;
  /** Volgorde van keuzes; terugdraaien kan alleen binnen de huidige versnelling. */
  history: string[];
  onFinish: () => void;
  timer?: ReactNode;
  finishLabel?: string;
}

type Mode = 'intro' | 'swipe' | 'proposal';

/** Fase 4 + 5 — interactief opruimen, verdeeld over vier versnellingen. */
export function GearFlow(p: GearFlowProps) {
  const { files, decisions, gear } = p;
  const inGear = useMemo(() => files.filter((f) => f.gear === gear), [files, gear]);
  const open = inGear.filter((f) => !decisions[f.id]);
  const hasProposal = inGear.some((f) => f.suggestion !== 'nadenken');
  const [mode, setMode] = useState<Mode>(() => (inGear.some((f) => decisions[f.id]) ? 'swipe' : 'intro'));
  const headRef = useRef<HTMLHeadingElement>(null);

  // Bij wisselen van versnelling: terug naar de intro (tenzij al deels bezig).
  useEffect(() => {
    const started = files.some((f) => f.gear === gear && decisions[f.id]);
    setMode(started ? 'swipe' : 'intro');
    headRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gear]);

  const reviewed = files.filter((f) => decisions[f.id]).length;
  const cleanBytes = files.filter((f) => decisions[f.id] === 'opruimen').reduce((t, f) => t + f.sizeBytes, 0);
  const g = gearById(gear);
  const next = (gear < 4 ? gear + 1 : null) as GearId | null;
  const gearComplete = open.length === 0;
  const last = p.history[p.history.length - 1];
  const canUndo = !!last && inGear.some((f) => f.id === last);

  const shiftOn = () => {
    p.onGearDone(gear);
    if (next) p.onGear(next);
    else p.onFinish();
  };

  const gearStats = (id: GearId) => {
    const list = files.filter((f) => f.gear === id);
    return { total: list.length, decided: list.filter((f) => decisions[f.id]).length };
  };

  return (
    <div className="flow">
      <aside className="flow__side" aria-label="Voortgang">
        <div className="flow__shifter">
          <GearShifter gear={gear} done={p.done} size={150} />
          <div className="flow__progress">
            <p className="num flow__count">
              <strong>{reviewed}</strong>/{files.length}
            </p>
            <p className="small muted">bekeken</p>
            <div className="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={files.length} aria-valuenow={reviewed} aria-label="Bestanden bekeken">
              <span style={{ transform: `scaleX(${files.length ? reviewed / files.length : 0})` }} />
            </div>
            {cleanBytes > 0 && <p className="small flow__freed"><span className="num">{formatBytes(cleanBytes)}</span> op je lijst</p>}
          </div>
        </div>
        <div className="flow__mobile" aria-hidden="true">
          <GearShifter gear={gear} done={p.done} size={56} />
          <p className="num flow__count"><strong>{reviewed}</strong>/{files.length}</p>
          <div className="pbar"><span style={{ transform: `scaleX(${files.length ? reviewed / files.length : 0})` }} /></div>
        </div>
        <nav aria-label="Versnellingen">
          <ol className="gears">
            {GEARS.map((x) => {
              const s = gearStats(x.id);
              const isDone = s.decided === s.total || p.done.includes(x.id);
              return (
                <li key={x.id}>
                  <button className={`gears__b${x.id === gear ? ' is-now' : ''}${isDone ? ' is-done' : ''}`} onClick={() => p.onGear(x.id)} aria-current={x.id === gear ? 'step' : undefined}>
                    <span className="gears__n num">{x.id}</span>
                    <span className="gears__t">{x.name}</span>
                    <span className="gears__c num small">{isDone ? '✓' : `${s.decided}/${s.total}`}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        <div className="flow__tools">
          {p.timer}
          {reviewed > 0 && (
            <button className="btn btn--sm" onClick={p.onFinish}>{p.finishLabel ?? 'Naar overzicht'}</button>
          )}
        </div>
      </aside>

      <section className="flow__main" aria-labelledby="gear-h">
        <header className="gearhead" key={gear}>
          <span className="gearhead__n num" aria-hidden="true">{gear}</span>
          <div>
            <p className="eyebrow">Versnelling {gear} van 4</p>
            <h1 id="gear-h" ref={headRef} tabIndex={-1}>{g.name}</h1>
            <p className="muted">{g.lead}</p>
          </div>
        </header>

        {gearComplete && mode !== 'proposal' ? (
          <GearDone gear={gear} files={inGear} decisions={decisions} next={next} onShift={shiftOn} onRevisit={() => setMode('proposal')} />
        ) : mode === 'intro' ? (
          <div className="gearintro rise">
            <p className="gearintro__stat">
              <strong className="num">{plural(inGear.length, 'bestand', 'bestanden')}</strong>
              <span className="muted"> · samen {formatBytes(inGear.reduce((t, f) => t + f.sizeBytes, 0))}</span>
            </p>
            <div className="gearintro__opts">
              {hasProposal && (
                <button className="opt" onClick={() => setMode('proposal')}>
                  <strong>Bekijk ons voorstel</strong>
                  <span>Alles in één lijst. Aanpassen kan, daarna in één keer bevestigen.</span>
                  <span className="opt__tag">Snelst</span>
                </button>
              )}
              <button className="opt" onClick={() => setMode('swipe')}>
                <strong>Eén voor één</strong>
                <span>{hasProposal ? 'Per bestand kiezen: opruimen, later of bewaren.' : 'Hier doen we geen voorstel. Per bestand kies jij.'}</span>
              </button>
            </div>
            <button className="btn btn--ghost btn--sm" onClick={() => { p.onDecide(open.map((f) => f.id), 'later'); }}>
              Deze versnelling overslaan (alles op later)
            </button>
          </div>
        ) : mode === 'proposal' ? (
          <ProposalList
            key={`${gear}-p`}
            files={inGear}
            existing={decisions}
            onCancel={() => setMode('swipe')}
            onConfirm={(choices) => {
              (['opruimen', 'later', 'bewaren'] as Decision[]).forEach((d) => {
                const ids = Object.entries(choices).filter(([, v]) => v === d).map(([k]) => k);
                if (ids.length) p.onDecide(ids, d);
              });
              setMode('swipe');
            }}
          />
        ) : (
          <SwipeDeck
            files={open}
            onDecide={(f, d) => p.onDecide([f.id], d)}
            onUndo={p.onUndo}
            canUndo={canUndo}
            remainingLabel={`Nog ${open.length} in deze versnelling.`}
          />
        )}
      </section>
    </div>
  );
}

function GearDone({ gear, files, decisions, next, onShift, onRevisit }: { gear: GearId; files: ClassifiedFile[]; decisions: Record<string, Decision>; next: GearId | null; onShift: () => void; onRevisit: () => void }) {
  const c = (d: Decision) => files.filter((f) => decisions[f.id] === d).length;
  const bytes = files.filter((f) => decisions[f.id] === 'opruimen').reduce((t, f) => t + f.sizeBytes, 0);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => btn.current?.focus({ preventScroll: true }), []);
  const lines = ['Lekker bezig.', 'Dat schiet op.', 'Nog eentje.', 'Alle versnellingen gehad.'];
  return (
    <div className="geardone rise" role="status">
      <p className="geardone__h">{lines[gear - 1]}</p>
      <p>
        <span className="num">{c('opruimen')}</span> op je lijst{bytes > 0 && <> ({formatBytes(bytes)})</>} · <span className="num">{c('bewaren')}</span> bewaard · <span className="num">{c('later')}</span> voor later
      </p>
      <div className="geardone__a">
        <button ref={btn} className="btn btn--primary" onClick={onShift}>
          {next ? <>Schakel naar de {next}</> : <>Naar je overzicht</>} <span className="arrow" aria-hidden="true">→</span>
        </button>
        <button className="btn btn--ghost btn--sm" onClick={onRevisit}>Keuzes in deze versnelling aanpassen</button>
      </div>
    </div>
  );
}
