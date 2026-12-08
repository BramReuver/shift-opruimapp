import { useEffect, useRef, useState } from 'react';
import type { Route } from '../../router';
import { navigate } from '../../router';
import { loadSessions, upsertSession } from '../../research/store';
import type { NoticeRating, Session, Step } from '../../research/types';
import { NOTICES, NOTICE_IDS, RATING_ITEMS, SURVEY_ITEMS } from '../../research/config';
import { NoticeCard } from '../../components/NoticeCard';
import { Likert } from '../../components/Likert';
import { Dialog } from '../../components/Dialog';
import { ShiftGlyph } from '../../components/Brand';
import { TaskRunner } from './TaskRunner';

/** Volgorde: toestemming → taak (onbeïnvloed) → vragen over de taak → meldingen → favoriet → klaar. */
function nextStep(s: Session, from: Step): Step {
  const order: Step[] = ['start', 'toestemming', 'taak', 'vragen', 'meldingen', 'favoriet', 'klaar'];
  const enabled = (st: Step) =>
    st === 'taak' ? s.parts.task : st === 'vragen' ? s.parts.survey : st === 'meldingen' || st === 'favoriet' ? s.parts.notices : true;
  let i = order.indexOf(from) + 1;
  while (i < order.length && !enabled(order[i])) i++;
  return order[Math.min(i, order.length - 1)];
}

export function SessionRunner({ route }: { route: Route }) {
  const id = route.query.get('id');
  const [s, setS] = useState<Session | null>(() => loadSessions('real').find((x) => x.id === id) ?? null);
  const [stop, setStop] = useState(false);

  const update = (patch: Partial<Session>) => {
    setS((cur) => {
      if (!cur) return cur;
      const n = { ...cur, ...patch };
      upsertSession(n);
      return n;
    });
  };
  const advance = (patch: Partial<Session> = {}) => {
    if (!s) return;
    const merged = { ...s, ...patch };
    const step = nextStep(merged, s.step);
    update({ ...patch, step, ...(step === 'klaar' ? { status: 'afgerond' as const, endedAt: new Date().toISOString() } : {}) });
    window.scrollTo(0, 0);
  };

  if (!s) {
    return (
      <div className="wrap rmain">
        <h1>Sessie niet gevonden</h1>
        <a href="#/onderzoek">Terug</a>
      </div>
    );
  }

  return (
    <div className="session">
      <header className="session__bar">
        <span><ShiftGlyph /> <span className="small">Testsessie · {s.participant}</span></span>
        {s.step !== 'klaar' && s.step !== 'start' && (
          <button className="btn btn--ghost btn--sm" onClick={() => setStop(true)}>Stoppen</button>
        )}
      </header>
      <main id="main" className="session__main wrap">
        {s.step === 'start' && (
          <div className="session__center">
            <p className="eyebrow">Voor de onderzoeker</p>
            <h1>{s.participant} · {s.variant}</h1>
            <p className="muted">Geef het apparaat nu aan de deelnemer.</p>
            <button className="btn btn--primary" onClick={() => advance()}>Start sessie</button>
            <a className="small" href="#/onderzoek">Terug naar sessies</a>
          </div>
        )}
        {s.step === 'toestemming' && (
          <div className="session__center consent">
            <h1>Fijn dat je meedoet.</h1>
            <ul>
              <li>Je test een opruimapp met <strong>fictieve</strong> bestanden. Er wordt niets van jouw account bekeken of verwijderd.</li>
              <li>We slaan alleen je keuzes en antwoorden op, onder een code. Niet je naam.</li>
              <li>Meedoen is vrijwillig. Je kunt op elk moment stoppen, zonder reden.</li>
              <li>Het duurt ongeveer 5 minuten. Er zijn geen goede of foute antwoorden.</li>
            </ul>
            <ConsentButton onYes={() => advance({ status: 'bezig', consentAt: new Date().toISOString(), device: matchMedia('(pointer: coarse)').matches ? 'mobiel' : 'desktop' })} />
          </div>
        )}
        {s.step === 'taak' && (
          <TaskStep
            s={s}
            onStart={() => !s.taskStartedAt && update({ taskStartedAt: Date.now() })}
            onFirst={() => update({ firstActionAt: Date.now() })}
            onDone={(r) => advance({ counts: r.counts, guess: r.guess, taskEndedAt: Date.now() })}
          />
        )}
        {s.step === 'vragen' && <Survey onDone={(survey) => advance({ survey })} />}
        {s.step === 'meldingen' && <NoticeRatings s={s} onRated={(ratings) => update({ ratings })} onDone={(ratings) => advance({ ratings })} />}
        {s.step === 'favoriet' && <Favorite onDone={(favorite) => advance({ favorite })} />}
        {s.step === 'klaar' && (
          <div className="session__center">
            <h1>Dank je wel!</h1>
            <p className="muted">Je bent klaar. Geef het apparaat terug aan de onderzoeker.</p>
            <button className="btn btn--sm" onClick={() => navigate('/onderzoek')}>Onderzoeker: terug naar sessies</button>
          </div>
        )}
      </main>
      <Dialog open={stop} onClose={() => setStop(false)} title="Wil je stoppen?">
        <p>Helemaal oké. Wat je tot nu toe hebt gedaan, wordt bewaard als ‘afgebroken’.</p>
        <div className="dialog__actions">
          <button className="btn btn--ghost" onClick={() => setStop(false)}>Doorgaan</button>
          <button className="btn btn--dark" onClick={() => { update({ status: 'afgebroken', endedAt: new Date().toISOString() }); setStop(false); navigate('/onderzoek'); }}>Stoppen</button>
        </div>
      </Dialog>
    </div>
  );
}

function ConsentButton({ onYes }: { onYes: () => void }) {
  const [ok, setOk] = useState(false);
  return (
    <>
      <label className="check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> <span>Ik heb dit gelezen en doe vrijwillig mee.</span></label>
      <button className="btn btn--primary" disabled={!ok} onClick={onYes}>Beginnen</button>
    </>
  );
}

function TaskStep({ s, onStart, onFirst, onDone }: { s: Session; onStart: () => void; onFirst: () => void; onDone: Parameters<typeof TaskRunner>[0]['onDone'] }) {
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      onStart();
    }
  }, [onStart]);
  return (
    <div>
      <p className="session__intro muted small">Stel je voor: het blok is net klaar en je opent deze app. Ruim op wat jij wilt.</p>
      <TaskRunner variant={s.variant} onFirstAction={onFirst} onDone={onDone} />
    </div>
  );
}

function Survey({ onDone }: { onDone: (v: NonNullable<Session['survey']>) => void }) {
  const [v, setV] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const complete = SURVEY_ITEMS.every((i) => v[i.key]);
  return (
    <div className="session__form">
      <h1>Twee korte vragen.</h1>
      {SURVEY_ITEMS.map((i) => <Likert key={i.key} name={i.key} question={i.q} value={v[i.key]} onChange={(x) => setV({ ...v, [i.key]: x })} />)}
      <div className="field">
        <label htmlFor="note">Wil je nog iets kwijt? <span className="muted">(optioneel)</span></label>
        <textarea id="note" className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <button className="btn btn--primary" disabled={!complete} onClick={() => onDone({ vrijwilligheid: v.vrijwilligheid, bereidheid: v.bereidheid, opmerking: note.trim() || undefined })}>Verder</button>
    </div>
  );
}

function NoticeRatings({ s, onRated, onDone }: { s: Session; onRated: (r: NoticeRating[]) => void; onDone: (r: NoticeRating[]) => void }) {
  const [ratings, setRatings] = useState<NoticeRating[]>(s.ratings);
  const idx = Math.min(ratings.length, s.noticeOrder.length - 1);
  const notice = s.noticeOrder[idx];
  const [cur, setCur] = useState<Record<string, number>>({});
  const shownAt = useRef(Date.now());
  useEffect(() => {
    shownAt.current = Date.now();
    setCur({});
  }, [idx]);
  const N = NOTICES[notice];
  const complete = RATING_ITEMS.every((i) => cur[i.key]);
  const next = () => {
    const r: NoticeRating = { notice, position: idx + 1, opvallend: cur.opvallend, geloofwaardig: cur.geloofwaardig, klikintentie: cur.klikintentie, ms: Date.now() - shownAt.current };
    const all = [...ratings, r];
    setRatings(all);
    if (all.length >= s.noticeOrder.length) onDone(all);
    else {
      onRated(all);
      window.scrollTo(0, 0);
    }
  };
  return (
    <div className="session__form">
      <p className="eyebrow">Melding {idx + 1} van {s.noticeOrder.length}</p>
      <h1>Stel je voor: deze melding verschijnt in Brightspace.</h1>
      <div className="session__notice"><NoticeCard title={N.title} body={N.body} /></div>
      {RATING_ITEMS.map((i) => <Likert key={`${notice}-${i.key}`} name={`${notice}-${i.key}`} question={i.q} value={cur[i.key]} onChange={(x) => setCur({ ...cur, [i.key]: x })} />)}
      <button className="btn btn--primary" disabled={!complete} onClick={next}>{idx + 1 < s.noticeOrder.length ? 'Volgende melding' : 'Verder'}</button>
    </div>
  );
}

function Favorite({ onDone }: { onDone: (id: Session['favorite']) => void }) {
  const [fav, setFav] = useState<Session['favorite']>();
  return (
    <div className="session__form">
      <h1>Welke melding vind je het best?</h1>
      <fieldset className="favs">
        <legend className="sr-only">Favoriete melding</legend>
        {NOTICE_IDS.map((id) => (
          <label key={id} className={`fav${fav === id ? ' is-on' : ''}`}>
            <input type="radio" name="fav" checked={fav === id} onChange={() => setFav(id)} />
            <NoticeCard title={NOTICES[id].title} body={NOTICES[id].body} compact />
          </label>
        ))}
      </fieldset>
      <button className="btn btn--primary" disabled={!fav} onClick={() => onDone(fav)}>Afronden</button>
    </div>
  );
}
