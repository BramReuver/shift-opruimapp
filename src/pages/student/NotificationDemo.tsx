import { useEffect, useState } from 'react';
import { CAMPAIGN } from '../../config/campaign';
import { Disclaimer, SaxionText, ShiftGlyph } from '../../components/Brand';
import { navigate } from '../../router';
import { useStudent } from '../../state/student';

type Surface = 'brightspace' | 'teams' | 'push';
const SURFACES: { id: Surface; label: string }[] = [
  { id: 'brightspace', label: 'Brightspace' },
  { id: 'teams', label: 'Teams' },
  { id: 'push', label: 'Telefoon' },
];

/** Fase 1 — de melding, gedemonstreerd in de omgeving waar de student al is. */
export function NotificationDemo() {
  const { dispatch } = useStudent();
  const [surface, setSurface] = useState<Surface>('brightspace');
  const [phase, setPhase] = useState<'idle' | 'shown' | 'snoozed'>('idle');
  const [run, setRun] = useState(0);

  useEffect(() => {
    setPhase('idle');
    const t = setTimeout(() => setPhase('shown'), 900);
    return () => clearTimeout(t);
  }, [surface, run]);

  const start = () => {
    const channel = surface === 'teams' ? 'teams' : 'brightspace';
    dispatch({ type: 'arrive', channel });
    navigate(`/?bron=${channel}`);
  };
  // "Niet nu" wordt gerespecteerd: in deze demo alleen een bevestiging, er wordt niets opgeslagen.
  const later = () => setPhase('snoozed');

  const N = CAMPAIGN.notification;
  const notice = (
    <section className={`notice notice--${surface}${phase === 'shown' ? ' is-in' : ''}`} role="alertdialog" aria-labelledby="notice-t" aria-describedby="notice-b" hidden={phase !== 'shown'}>
      <div className="notice__band">
        <ShiftGlyph size={16} />
        <span>Saxion · Opruimen</span>
        <span className="notice__time">nu</span>
      </div>
      <div className="notice__body">
        <h2 id="notice-t">{N.title}</h2>
        <p id="notice-b">{N.body}</p>
        <div className="notice__actions">
          <button className="btn btn--primary" onClick={start} autoFocus>
            {N.primary} <span className="arrow" aria-hidden="true">→</span>
          </button>
          <button className="btn btn--ghost" onClick={later}>
            {N.secondary}
          </button>
        </div>
      </div>
    </section>
  );

  return (
    <div className="demo">
      <div className="presenter">
        <div className="wrap presenter__in">
          <p className="eyebrow">Demonstratie · De melding aan het einde van een blok</p>
          <div className="seg" role="tablist" aria-label="Kanaal">
            {SURFACES.map((s) => (
              <button key={s.id} role="tab" aria-selected={surface === s.id} className={surface === s.id ? 'is-on' : ''} onClick={() => setSurface(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
          <nav className="presenter__links" aria-label="Demo-navigatie">
            <button className="btn btn--ghost btn--sm" onClick={() => setRun((r) => r + 1)}>Opnieuw afspelen</button>
            <a href="#/kanalen">Alle kanalen</a>
            <a href="#/">Naar de app</a>
            <a href="#/onderzoek">Onderzoek</a>
          </nav>
        </div>
      </div>

      <main id="main" className={`stage stage--${surface}`}>
        {surface === 'brightspace' && <LmsMock bell={phase === 'shown'} />}
        {surface === 'teams' && <ChatMock />}
        {surface === 'push' && <PhoneMock>{notice}</PhoneMock>}
        {surface !== 'push' && notice}
        {phase === 'snoozed' && (
          <div className="snoozed rise" role="status">
            <p>
              <strong>Prima, geen probleem.</strong> Je ziet deze melding over {CAMPAIGN.notification.snoozeDays} dagen nog één keer. Daarna laten we je met rust.
            </p>
            <div className="snoozed__a">
              <button className="btn btn--dark btn--sm" onClick={start}>Toch nu beginnen</button>
              <button className="btn btn--ghost btn--sm" onClick={() => setRun((r) => r + 1)}>Melding opnieuw tonen</button>
            </div>
          </div>
        )}
      </main>
      <footer className="demo__foot"><Disclaimer /></footer>
    </div>
  );
}

function LmsMock({ bell }: { bell: boolean }) {
  const courses = [
    ['Minor Communicatie', 'Blok 2 · 2026-2027', 'Afgerond'],
    ['Onderzoeksvaardigheden 3', 'Blok 2', 'Afgerond'],
    ['Campagne & Strategie', 'Blok 2', 'Cijfer gepubliceerd'],
    ['Studieloopbaan', 'Doorlopend', ''],
  ];
  return (
    <div className="lms" aria-hidden="true">
      <div className="lms__bar">
        <SaxionText />
        <span className="lms__app">Brightspace</span>
        <span className="lms__sp" />
        <span className={`lms__bell${bell ? ' has-dot' : ''}`}>
          <svg width="20" height="20" viewBox="0 0 20 20"><path d="M10 2a5 5 0 0 0-5 5v3.5L3.5 14h13L15 10.5V7a5 5 0 0 0-5-5zM8 16a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        </span>
        <span className="lms__avatar">JD</span>
      </div>
      <div className="lms__nav"><span className="is-on">Mijn startpagina</span><span>Cursussen</span><span>Agenda</span><span>Cijfers</span></div>
      <div className="lms__body">
        <p className="lms__h">Welkom terug, Jamie</p>
        <div className="lms__grid">
          {courses.map(([t, s, st], i) => (
            <div className="lms__course" key={t}>
              <div className={`lms__img lms__img--${i}`} />
              <strong>{t}</strong>
              <span>{s}</span>
              {st && <em>{st}</em>}
            </div>
          ))}
        </div>
        <div className="lms__ann">
          <strong>Aankondiging</strong>
          <span>Toetsweek blok 2 is afgerond. De herkansingen staan in je rooster.</span>
        </div>
      </div>
    </div>
  );
}

function ChatMock() {
  return (
    <div className="chat" aria-hidden="true">
      <div className="chat__rail">
        <span className="is-on">Activiteit</span><span>Chat</span><span>Teams</span><span>Agenda</span>
      </div>
      <div className="chat__list">
        <p className="chat__h">Activiteit</p>
        {['Robbie reageerde op je bericht', 'Nieuwe opdracht in Campagne & Strategie', 'Sanne noemde je in Projectgroep 4'].map((t) => (
          <div className="chat__item" key={t}><span className="chat__dot" /><span>{t}</span></div>
        ))}
      </div>
      <div className="chat__main" />
    </div>
  );
}

function PhoneMock({ children }: { children: React.ReactNode }) {
  const now = new Date();
  return (
    <div className="phone">
      <div className="phone__screen">
        <p className="phone__time num" aria-hidden="true">{now.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}</p>
        <p className="phone__date" aria-hidden="true">{now.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        {children}
      </div>
    </div>
  );
}
