import { useMemo, useRef, useState } from 'react';
import type { ClassifiedFile, Decision, GearId } from '../../domain/types';
import type { VariantId } from '../../research/types';
import { classify } from '../../domain/classify';
import { SAMPLE_ACCOUNT, SAMPLE_FILES } from '../../data/sampleFiles';
import { decide as deckDecide, emptyDeck, LABEL, remaining, tally, undo as deckUndo, type DeckState } from '../../domain/deck';
import { SwipeDeck } from '../../components/SwipeDeck';
import { FileIcon } from '../../components/FileIcon';
import { GearShifter } from '../../components/GearShifter';
import { Dialog } from '../../components/Dialog';
import { GEARS, gearById } from '../../config/gears';
import { formatBytes, formatInt, relativeAgo } from '../../domain/format';

export interface TaskResult {
  counts: { opruimen: number; later: number; bewaren: number; verwijderd: number; bekeken: number; totaal: number };
  guess?: number;
  actual?: number;
  a3?: { suggested: number; changed: number; choseSelf: boolean };
  stacksAll?: number;
}

const A3_COUNT = 6;

/**
 * Voert één variant van prototype A uit, met eigen tijdelijke staat (los van de studentflow).
 * Alle varianten gebruiken dezelfde kaartstapel en eindigen in hetzelfde bevestigscherm,
 * zodat verschillen herleidbaar zijn tot het begin van de taak.
 */
export function TaskRunner({ variant, onFirstAction, onDone }: { variant: VariantId; onFirstAction: () => void; onDone: (r: TaskResult) => void }) {
  const files = useMemo(() => classify(SAMPLE_FILES), []);
  const [deck, setDeck] = useState<DeckState>(emptyDeck);
  const [phase, setPhase] = useState<'intro' | 'proposal' | 'swipe' | 'confirm'>(variant === 'A3' ? 'proposal' : variant === 'VERS' ? 'swipe' : 'intro');
  const extra = useRef<Partial<TaskResult>>({});
  const first = useRef(false);

  const decide = (ids: string[], d: Decision) => {
    if (!first.current) {
      first.current = true;
      onFirstAction();
    }
    setDeck((s) => deckDecide(s, ids, d));
  };
  const t = tally(files, deck.decisions);
  const finish = (deleted: boolean) =>
    onDone({ counts: { opruimen: t.weg, later: t.later, bewaren: t.bewaar, verwijderd: deleted ? t.weg : 0, bekeken: t.reviewed, totaal: files.length }, ...extra.current });

  if (phase === 'intro') {
    return variant === 'A2' ? (
      <GuessIntro
        onGuess={(g) => {
          // Raden telt bewust niet als eerste opruimactie.
          extra.current = { guess: g, actual: SAMPLE_ACCOUNT.notOpenedYear };
        }}
        onNext={() => setPhase('swipe')}
      />
    ) : (
      <NumberIntro onNext={() => setPhase('swipe')} />
    );
  }

  if (phase === 'proposal') {
    return (
      <Proposal
        files={files.filter((f) => f.suggestion === 'opruimen').slice(0, A3_COUNT)}
        onConfirm={(choices) => {
          const changed = Object.values(choices).filter((d) => d !== 'opruimen').length;
          extra.current = { a3: { suggested: A3_COUNT, changed, choseSelf: false } };
          (['opruimen', 'later', 'bewaren'] as Decision[]).forEach((d) => {
            const ids = Object.keys(choices).filter((k) => choices[k] === d);
            if (ids.length) decide(ids, d);
          });
          setPhase('swipe');
        }}
        onSelf={() => {
          extra.current = { a3: { suggested: A3_COUNT, changed: 0, choseSelf: true } };
          setPhase('swipe');
        }}
        onFirst={() => {
          if (!first.current) {
            first.current = true;
            onFirstAction();
          }
        }}
      />
    );
  }

  if (phase === 'confirm') {
    return (
      <div className="task task--confirm panel">
        <h2>Je opruimlijst</h2>
        <ul className="tally3">
          <li className="tally3__i tally3__i--weg"><span className="num">{t.weg}</span><span>weg</span></li>
          <li className="tally3__i tally3__i--bewaar"><span className="num">{t.bewaar}</span><span>bewaard</span></li>
          <li className="tally3__i tally3__i--later"><span className="num">{t.later}</span><span>later</span></li>
        </ul>
        <p>{formatBytes(t.wegBytes)} om weg te doen.</p>
        <p className="callout small"><strong>Test.</strong> Er wordt niets echt verwijderd.</p>
        <div className="panel__cta">
          <button className="btn btn--primary btn--big" onClick={() => finish(true)} disabled={!t.weg}>Ruim {t.weg} bestanden op</button>
          <button className="btn btn--ghost" onClick={() => finish(false)}>Toch niets opruimen</button>
        </div>
      </div>
    );
  }

  if (variant === 'VERS') {
    return <GearSwipe files={files} deck={deck} decide={decide} undo={() => setDeck(deckUndo)} onStackAll={() => (extra.current = { stacksAll: (extra.current.stacksAll ?? 0) + 1 })} onDone={() => setPhase('confirm')} />;
  }

  // A1, A2 en de rest van A3: één stapel.
  const open = remaining(files, deck.decisions);
  return (
    <div className="swipe">
      <StatusBar reviewed={t.reviewed} total={files.length} wegBytes={t.wegBytes} onDone={() => setPhase('confirm')} />
      {open.length ? (
        <SwipeDeck files={open} onDecide={(f, d) => decide([f.id], d)} onUndo={() => setDeck(deckUndo)} canUndo={deck.history.length > 0} />
      ) : (
        <div className="panel"><h2>Alles bekeken.</h2><button className="btn btn--primary" onClick={() => setPhase('confirm')}>Verder</button></div>
      )}
    </div>
  );
}

function StatusBar({ reviewed, total, wegBytes, onDone }: { reviewed: number; total: number; wegBytes: number; onDone?: () => void }) {
  return (
    <div className="status">
      <p className="status__pos"><span className="num"><strong>{Math.min(reviewed + 1, total)}</strong> van {total}</span></p>
      <p className="status__weg"><span className="num">{formatBytes(wegBytes)}</span> weg</p>
      <div className="status__bar" role="progressbar" aria-label="Voortgang" aria-valuemin={0} aria-valuemax={total} aria-valuenow={reviewed}>
        <span style={{ transform: `scaleX(${reviewed / total})` }} />
      </div>
      {onDone && <button className="btn btn--ghost btn--sm status__done" onClick={onDone}>Ik ben klaar</button>}
    </div>
  );
}

/** A1 — het grote getal. */
function NumberIntro({ onNext }: { onNext: () => void }) {
  return (
    <section className="panel bignum">
      <span className="tag tag--sample">Voorbeeldgegevens</span>
      <p className="bignum__n num">{formatInt(SAMPLE_ACCOUNT.notOpenedYear)}</p>
      <p className="bignum__l">bestanden in je OneDrive heb je al meer dan een jaar niet geopend.</p>
      <button className="btn btn--primary btn--big" onClick={onNext}>Bekijk ze één voor één</button>
    </section>
  );
}

/** A2 — eerst raden, dan de onthulling. */
function GuessIntro({ onGuess, onNext }: { onGuess: (n: number) => void; onNext: () => void }) {
  const [g, setG] = useState(300);
  const [shown, setShown] = useState(false);
  const actual = SAMPLE_ACCOUNT.notOpenedYear;
  const max = SAMPLE_ACCOUNT.totalFiles;
  if (!shown) {
    return (
      <section className="panel guess">
        <span className="tag tag--sample">Voorbeeldgegevens</span>
        <h2>Raad eens: hoeveel van je {formatInt(max)} bestanden heb je al een jaar niet geopend?</h2>
        <p className="guess__val num" aria-hidden="true">{formatInt(g)}</p>
        <label className="sr-only" htmlFor="guess">Jouw schatting</label>
        <input id="guess" className="range" type="range" min={0} max={max} step={10} value={g} onChange={(e) => setG(+e.target.value)} aria-valuetext={`${g} bestanden`} />
        <div className="guess__scale small muted" aria-hidden="true"><span>0</span><span>{formatInt(max)}</span></div>
        <button className="btn btn--primary btn--big" onClick={() => { onGuess(g); setShown(true); }}>Laat zien</button>
      </section>
    );
  }
  const gap = actual - g;
  return (
    <section className="panel bignum" role="status">
      <p className="muted">Jij gokte <strong className="num">{formatInt(g)}</strong>. Het zijn er:</p>
      <p className="bignum__n num">{formatInt(actual)}</p>
      <p className="bignum__l">{Math.abs(gap) < 100 ? 'Goed ingeschat!' : gap > 0 ? `Dat zijn er ${formatInt(gap)} meer dan je dacht.` : `Dat zijn er ${formatInt(-gap)} minder dan je dacht.`}</p>
      <button className="btn btn--primary btn--big" onClick={onNext}>Bekijk ze één voor één</button>
    </section>
  );
}

/** A3 — zes voorstellen, vooraf op Weg; per kaart te corrigeren. */
function Proposal({ files, onConfirm, onSelf, onFirst }: { files: ClassifiedFile[]; onConfirm: (c: Record<string, Decision>) => void; onSelf: () => void; onFirst: () => void }) {
  const [choices, setChoices] = useState<Record<string, Decision>>(() => Object.fromEntries(files.map((f) => [f.id, 'opruimen' as Decision])));
  const weg = Object.values(choices).filter((d) => d === 'opruimen').length;
  return (
    <section className="panel proposal">
      <h2>Wij stellen deze {files.length} voor.</h2>
      <p className="muted">Ze staan klaar op <strong>Weg</strong>. Klopt er één niet? Zet hem op Bewaar of Later.</p>
      <ul className="plist">
        {files.map((f) => (
          <li key={f.id} className={`plist__row is-${choices[f.id]}`}>
            <FileIcon ext={f.ext} size={40} />
            <span className="plist__info">
              <strong className="plist__name">{f.name}</strong>
              <span className="small muted">{relativeAgo(f.lastUsed)} · {formatBytes(f.sizeBytes)}</span>
            </span>
            <fieldset className="seg3">
              <legend className="sr-only">Keuze voor {f.name}</legend>
              {(['opruimen', 'later', 'bewaren'] as Decision[]).map((d) => (
                <label key={d} className={choices[f.id] === d ? `is-on is-${d}` : ''}>
                  <input type="radio" name={`p-${f.id}`} checked={choices[f.id] === d} onChange={() => { onFirst(); setChoices((c) => ({ ...c, [f.id]: d })); }} />
                  <span>{LABEL[d]}</span>
                </label>
              ))}
            </fieldset>
          </li>
        ))}
      </ul>
      <div className="panel__cta">
        <button className="btn btn--primary btn--big" onClick={() => { onFirst(); onConfirm(choices); }}>Bevestig ({weg} weg)</button>
        <button className="btn btn--ghost" onClick={onSelf}>Liever zelf per bestand kiezen</button>
      </div>
    </section>
  );
}

/** Versnellen — vier stapels van licht naar zwaar; één tik ruimt een lichte stapel op. */
function GearSwipe({ files, deck, decide, undo, onStackAll, onDone }: { files: ClassifiedFile[]; deck: DeckState; decide: (ids: string[], d: Decision) => void; undo: () => void; onStackAll: () => void; onDone: () => void }) {
  const [gear, setGear] = useState<GearId>(1);
  const [intro, setIntro] = useState(true);
  const [confirmAll, setConfirmAll] = useState(false);
  const stack = files.filter((f) => f.gear === gear);
  const open = remaining(stack, deck.decisions);
  const done = GEARS.filter((g) => remaining(files.filter((f) => f.gear === g.id), deck.decisions).length === 0).map((g) => g.id);
  const t = tally(files, deck.decisions);
  const g = gearById(gear);
  const nextGear = () => {
    if (gear < 4) {
      setGear((gear + 1) as GearId);
      setIntro(true);
    } else onDone();
  };

  return (
    <div className="swipe">
      <StatusBar reviewed={t.reviewed} total={files.length} wegBytes={t.wegBytes} onDone={onDone} />
      <div className="gearbar">
        <GearShifter gear={gear} done={done} size={72} />
        <div>
          <p className="eyebrow">Versnelling {gear} van 4</p>
          <h2 className="gearbar__h">{g.name}</h2>
        </div>
      </div>
      {intro && open.length > 0 ? (
        <section className="panel gearintro">
          <p>{g.lead} <strong>{stack.length} bestanden</strong>, samen {formatBytes(stack.reduce((a, f) => a + f.sizeBytes, 0))}.</p>
          <div className="panel__cta">
            <button className="btn btn--primary btn--big" onClick={() => setIntro(false)}>Swipe deze stapel</button>
            {gear <= 2 && <button className="btn" onClick={() => setConfirmAll(true)}>Hele stapel weg</button>}
          </div>
        </section>
      ) : open.length ? (
        <SwipeDeck files={open} onDecide={(f, d) => decide([f.id], d)} onUndo={undo} canUndo={deck.history.length > 0 && stack.some((f) => f.id === deck.history[deck.history.length - 1])} />
      ) : (
        <section className="panel">
          <h2>Stapel {gear} klaar.</h2>
          <button className="btn btn--primary btn--big" onClick={nextGear} autoFocus>{gear < 4 ? `Schakel naar ${gear + 1}` : 'Verder'}</button>
        </section>
      )}
      <Dialog open={confirmAll} onClose={() => setConfirmAll(false)} title={`Hele stapel ${gear} weg?`}>
        <ul className="small">{open.map((f) => <li key={f.id}>{f.name}</li>)}</ul>
        <div className="dialog__actions">
          <button className="btn btn--ghost" onClick={() => setConfirmAll(false)}>Toch per bestand</button>
          <button className="btn btn--primary" onClick={() => { decide(open.map((f) => f.id), 'opruimen'); onStackAll(); setConfirmAll(false); }}>Ja, alle {open.length} weg</button>
        </div>
      </Dialog>
    </div>
  );
}
