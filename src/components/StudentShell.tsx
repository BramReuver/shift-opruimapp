import type { ReactNode } from 'react';
import { SaxionMark, ShiftSignature } from './Brand';
import { activeSource } from '../services/fileSource';

const STEPS = [
  { path: '/inzicht', label: 'Inzicht' },
  { path: '/schakelen', label: 'Schakelen' },
  { path: '/overzicht', label: 'Overzicht' },
  { path: '/resultaat', label: 'Klaar' },
];

export function StudentShell({ children, step, aside }: { children: ReactNode; step?: string; aside?: ReactNode }) {
  const idx = STEPS.findIndex((s) => s.path === step);
  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Naar inhoud
      </a>
      <header className="topbar">
        <div className="topbar__in wrap">
          <a href="#/campagne" className="topbar__brand" aria-label="Saxion — Even terugschakelen, naar campagnepagina">
            <SaxionMark />
            <span className="topbar__div" aria-hidden="true" />
            <ShiftSignature compact />
          </a>
          {idx >= 0 && (
            <ol className="steps" aria-label="Stappen">
              {STEPS.map((s, i) => (
                <li key={s.path} className={i < idx ? 'is-done' : i === idx ? 'is-now' : ''} aria-current={i === idx ? 'step' : undefined}>
                  <span className="num">{i + 1}</span>
                  <span className="steps__l">{s.label}</span>
                </li>
              ))}
            </ol>
          )}
          {!activeSource.isLive && (
            <span className="tag tag--demo" title="Deze omgeving gebruikt fictieve voorbeeldbestanden. Er wordt niets van je account opgehaald of verwijderd.">
              Demo
            </span>
          )}
        </div>
      </header>
      {aside}
      <main id="main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
