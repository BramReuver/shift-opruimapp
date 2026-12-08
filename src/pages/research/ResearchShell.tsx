import type { ReactNode } from 'react';
import { ShiftGlyph } from '../../components/Brand';

export function ResearchShell({ children, title, sim = false }: { children: ReactNode; title: string; sim?: boolean }) {
  return (
    <div className={`rshell${sim ? ' rshell--sim' : ''}`}>
      <header className="rbar">
        <div className="wrap rbar__in">
          <a href="#/onderzoek" className="rbar__brand"><ShiftGlyph /> <strong>SHIFT Onderzoek</strong></a>
          <nav className="rbar__nav" aria-label="Onderzoek">
            <a href="#/onderzoek">Sessies</a>
            <a href="#/onderzoek/dashboard">Dashboard</a>
            <a href="#/">Naar studentomgeving</a>
          </nav>
        </div>
      </header>
      {sim && (
        <div className="simbanner" role="note">
          <div className="wrap"><strong>Gesimuleerde data.</strong> Dit zijn willekeurig gegenereerde voorbeeldwaarden om het dashboard te tonen — geen onderzoeksresultaten.</div>
        </div>
      )}
      <main id="main" className="wrap rmain">
        <h1 className="rtitle">{title}</h1>
        {children}
      </main>
    </div>
  );
}
