import type { ReactNode } from 'react';
import { Disclaimer, SaxionText } from './Brand';
import { activeSource } from '../services/fileSource';

/** Rustige schil rond elk studentscherm: tekstnaam bovenaan, disclaimer onderaan. */
export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Naar inhoud
      </a>
      <header className="top">
        <div className="top__in">
          <a href="#/" className="top__brand" aria-label="Saxion Opruimen, naar start">
            <SaxionText />
            <span className="top__product">Opruimen</span>
          </a>
          {!activeSource.isLive && (
            <span className="tag tag--sample" title="Alle bestanden en getallen in deze demo zijn fictief.">Voorbeeldgegevens</span>
          )}
        </div>
      </header>
      <main id="main" tabIndex={-1} className={`main${wide ? ' main--wide' : ''}`}>
        {children}
      </main>
      <footer className="foot">
        <Disclaimer />
      </footer>
    </div>
  );
}
