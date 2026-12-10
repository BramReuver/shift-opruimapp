import { useState, type ReactNode } from 'react';
import { Disclaimer, SaxionText } from './Brand';
import { Dialog } from './Dialog';
import { sourceBadge, useLive } from '../state/live';
import { navigate } from '../router';

/** Rustige schil rond elk studentscherm: tekstnaam bovenaan, bron-label, disclaimer onderaan. */
export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const live = useLive();
  const [open, setOpen] = useState(false);
  const graph = live.mode === 'graph';
  const isLocal = live.mode === 'local';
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
          {isLocal ? (
            <button className="tag tag--live" onClick={() => setOpen(true)} aria-haspopup="dialog" title="Je werkt met echte bestanden van je computer. Klik voor meer.">
              <span className="tag__dot" aria-hidden="true" />
              {sourceBadge('local', null, live.localName)}
            </button>
          ) : graph ? (
            <button className="tag tag--live" onClick={() => setOpen(true)} aria-haspopup="dialog" title="Je werkt met je echte OneDrive. Klik voor je verbinding.">
              <span className="tag__dot" aria-hidden="true" />
              {sourceBadge('graph', live.scope)}
            </button>
          ) : (
            <span className="tag tag--sample" title="Alle bestanden en getallen in deze demo zijn fictief.">{sourceBadge('demo', null)}</span>
          )}
        </div>
      </header>
      <main id="main" tabIndex={-1} className={`main${wide ? ' main--wide' : ''}`}>
        {children}
      </main>
      <footer className="foot">
        <Disclaimer />
      </footer>
      <Dialog open={open} onClose={() => setOpen(false)} title={isLocal ? 'Je eigen map' : 'Je verbinding met OneDrive'}>
        {isLocal ? <LocalPanel onDone={() => setOpen(false)} /> : <ConnectionPanel onDone={() => setOpen(false)} />}
      </Dialog>
    </div>
  );
}

/** Eigen map: wat de app ziet, en stoppen. */
function LocalPanel({ onDone }: { onDone: () => void }) {
  const live = useLive();
  return (
    <div className="conn">
      <p>Map: <strong>{live.localName || 'gekozen bestanden'}</strong> · {live.files.length} bestanden</p>
      <p className="small muted">De app kent alleen naam, grootte, map en datum, en alleen in dit tabblad. Er is niets geüpload.{live.localCanDelete ? ' Verwijderen gebeurt alleen na jouw bevestiging.' : ' In deze browser verwijdert de app niets.'}</p>
      <div className="dialog__actions">
        <button className="btn" onClick={() => { onDone(); navigate('/eigen-map'); }}>Andere map kiezen</button>
        <button className="btn btn--ghost" onClick={() => { live.useDemo(); onDone(); navigate('/'); }}>Stoppen, terug naar de demo</button>
      </div>
    </div>
  );
}

/** Verbinding verbreken en gegevens wissen: altijd binnen twee klikken bereikbaar. */
export function ConnectionPanel({ onDone }: { onDone?: () => void }) {
  const live = useLive();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="conn">
      {live.account ? (
        <p>
          Ingelogd als <strong>{live.account.name}</strong>
          <span className="small muted"> ({live.account.kind === 'persoonlijk' ? 'persoonlijk Microsoft-account' : live.account.kind === 'organisatie' ? 'werk- of schoolaccount' : 'Microsoft-account'})</span>
        </p>
      ) : (
        <p>Niet ingelogd.</p>
      )}
      <p className="small">Bron: <strong>{sourceBadge(live.mode, live.scope)}</strong>{live.mode === 'graph' && <> · {live.files.length} bestanden geladen</>}</p>
      <p className="small muted">Bestandsnamen blijven in dit tabblad. Inloggegevens staan alleen in de sessie van dit tabblad en verdwijnen als je het sluit.</p>
      <div className="dialog__actions">
        <button
          className="btn"
          onClick={async () => {
            await live.disconnect();
            setMsg('Verbinding verbroken. Je zit weer in de demo.');
            onDone?.();
            navigate('/');
          }}
        >
          Verbinding verbreken
        </button>
        <button
          className="btn btn--ghost"
          onClick={async () => {
            await live.wipe();
            setMsg('Je gegevens op dit apparaat zijn gewist.');
            onDone?.();
            navigate('/');
          }}
        >
          Wis mijn gegevens
        </button>
      </div>
      <p className="small muted">Toestemming helemaal intrekken kan in je Microsoft-account (myapps.microsoft.com of account.live.com/consent/Manage).</p>
      {msg && <p className="ok small" role="status">{msg}</p>}
    </div>
  );
}
