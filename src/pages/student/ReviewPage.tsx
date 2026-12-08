import { useState } from 'react';
import { StudentShell } from '../../components/StudentShell';
import { Dialog } from '../../components/Dialog';
import { FileMonogram } from '../../components/FileSheet';
import { useStudent, summarize } from '../../state/student';
import { navigate } from '../../router';
import { formatBytes, plural } from '../../domain/format';
import { GEARS } from '../../config/gears';
import { CAMPAIGN } from '../../config/campaign';
import { activeSource } from '../../services/fileSource';
import { graphConfigured } from '../../services/graphSource';
import type { ClassifiedFile } from '../../domain/types';

const STATUS_LABEL = { simulated: 'Demo: gesimuleerd', 'self-reported': 'Zelf verwijderd', confirmed: 'Bevestigd verwijderd' } as const;

/** Fase 6 — alles nog één keer zien, dan pas (gesimuleerd of zelf) opruimen. */
export function ReviewPage() {
  const { files, state, dispatch } = useStudent();
  const s = summarize(files, state);
  const [simOpen, setSimOpen] = useState(false);
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const simulate = async () => {
    setBusy(true);
    const ids = s.toClean.filter((f) => !state.deletions[f.id]).map((f) => f.id);
    const res = await activeSource.remove(ids);
    dispatch({ type: 'deleted', records: res });
    setBusy(false);
    setSimOpen(false);
  };

  const copyList = async () => {
    const text = s.toClean.map((f) => `${f.name}  —  ${f.location}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* geen clipboard-toegang */
    }
  };

  const allHandled = s.toClean.length > 0 && s.toClean.every((f) => state.deletions[f.id]);
  const finish = () => {
    dispatch({ type: 'complete' });
    navigate('/resultaat');
  };

  if (s.reviewed === 0) {
    return (
      <StudentShell step="/overzicht">
        <div className="wrap page">
          <h1>Nog niets gekozen.</h1>
          <p className="muted">Je opruimlijst vult zich terwijl je schakelt.</p>
          <a className="btn btn--primary" href="#/schakelen">Naar versnelling 1</a>
        </div>
      </StudentShell>
    );
  }

  return (
    <StudentShell step="/overzicht">
      <div className="wrap page review">
        <header className="page__head">
          <p className="eyebrow">Jouw opruimlijst</p>
          <h1>
            {plural(s.toClean.length, 'bestand', 'bestanden')}, <span className="mark num">{formatBytes(s.toCleanBytes)}</span>.
          </h1>
          <p className="muted">Laatste check. Haal er gerust nog iets af.</p>
        </header>

        {s.toClean.length > 0 ? (
          GEARS.map((g) => {
            const list = s.toClean.filter((f) => f.gear === g.id);
            if (!list.length) return null;
            return (
              <section key={g.id} className="rgroup" aria-labelledby={`rg-${g.id}`}>
                <h2 id={`rg-${g.id}`} className="rgroup__h"><span className="num">{g.id}</span> {g.name}</h2>
                <ul className="rlist">
                  {list.map((f) => (
                    <ReviewRow key={f.id} f={f} status={state.deletions[f.id]?.status} onKeep={() => dispatch({ type: 'decide', ids: [f.id], decision: 'bewaren' })} />
                  ))}
                </ul>
              </section>
            );
          })
        ) : (
          <p className="empty">Je hebt niets op de opruimlijst gezet. Ook prima: je weet nu wat er staat.</p>
        )}

        {s.later.length > 0 && (
          <details className="rlater">
            <summary>{plural(s.later.length, 'bestand', 'bestanden')} voor later</summary>
            <ul className="small">
              {s.later.map((f) => (
                <li key={f.id}>
                  {f.name}
                  <button className="linkbtn" onClick={() => { dispatch({ type: 'undecide', id: f.id }); dispatch({ type: 'gear', gear: f.gear }); navigate('/schakelen'); }}>nu bekijken</button>
                </li>
              ))}
            </ul>
          </details>
        )}

        {s.toClean.length > 0 && (
          <section className="doit" aria-labelledby="doit-h">
            <h2 id="doit-h">Hoe wil je opruimen?</h2>
            <div className="doit__opts">
              <div className="doit__opt">
                <p className="eyebrow">In deze demo</p>
                <h3>Opruimen simuleren</h3>
                <p className="small">Laat zien hoe het werkt. Er wordt niets echt verwijderd.</p>
                <button className="btn btn--primary" onClick={() => setSimOpen(true)} disabled={allHandled}>
                  {allHandled ? 'Gedaan' : 'Simuleer opruimen'}
                </button>
              </div>
              <div className="doit__opt">
                <p className="eyebrow">Echt, zelf</p>
                <h3>Zelf in OneDrive</h3>
                <p className="small">Open OneDrive en verwijder de bestanden daar. Vink daarna af wat je hebt gedaan.</p>
                <div className="doit__row">
                  <a className="btn" href={CAMPAIGN.oneDriveUrl} target="_blank" rel="noopener noreferrer" onClick={() => setManual(true)}>
                    Open OneDrive <span aria-hidden="true">↗</span><span className="sr-only">(opent in nieuw venster)</span>
                  </a>
                  <button className="btn btn--ghost btn--sm" onClick={copyList}>{copied ? 'Gekopieerd' : 'Kopieer lijst'}</button>
                </div>
                {!manual && <button className="linkbtn small" onClick={() => setManual(true)}>Ik heb OneDrive al open</button>}
              </div>
              <div className="doit__opt doit__opt--off" aria-disabled="true">
                <p className="eyebrow">Automatisch</p>
                <h3>Via je Saxion-account</h3>
                <p className="small">
                  {graphConfigured()
                    ? 'Koppeling geconfigureerd, maar nog niet vrijgegeven.'
                    : 'Komt beschikbaar zodra Saxion de Microsoft-koppeling vrijgeeft. Ook dan vragen we altijd eerst jouw bevestiging.'}
                </p>
                <button className="btn" disabled>Nog niet beschikbaar</button>
              </div>
            </div>

            {manual && (
              <fieldset className="manual rise">
                <legend>Wat heb je in OneDrive verwijderd?</legend>
                <p className="small muted">Alleen jij ziet dit. We tellen het als ‘zelf verwijderd’, niet als technisch bevestigd.</p>
                <ul>
                  {s.toClean.map((f) => {
                    const st = state.deletions[f.id]?.status;
                    return (
                      <li key={f.id}>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={st === 'self-reported' || st === 'confirmed'}
                            disabled={st === 'confirmed'}
                            onChange={(e) => {
                              if (e.target.checked) dispatch({ type: 'deleted', records: [{ id: f.id, status: 'self-reported' }] });
                              else dispatch({ type: 'undelete', id: f.id });
                            }}
                          />
                          <span>{f.name} <span className="muted small">— {f.location}</span></span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            )}
          </section>
        )}

        <div className="go go--end">
          <a href="#/schakelen" className="btn btn--ghost">Terug naar schakelen</a>
          <button className="btn btn--dark" onClick={finish}>
            {allHandled || s.toClean.length === 0 ? 'Bekijk je resultaat' : 'Afronden zonder op te ruimen'} <span className="arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </div>

      <Dialog open={simOpen} onClose={() => setSimOpen(false)} title="Opruimen simuleren">
        <p>
          We doen alsof {plural(s.toClean.length, 'bestand', 'bestanden')} ({formatBytes(s.toCleanBytes)}) naar de prullenbak gaan.
        </p>
        <p className="callout small"><strong>Demo.</strong> Er wordt niets van een echt account verwijderd. In je resultaat staat dit als ‘gesimuleerd’.</p>
        <div className="dialog__actions">
          <button className="btn btn--ghost" onClick={() => setSimOpen(false)}>Annuleren</button>
          <button className="btn btn--primary" onClick={simulate} disabled={busy} autoFocus>{busy ? 'Bezig…' : 'Simuleer'}</button>
        </div>
      </Dialog>
    </StudentShell>
  );
}

function ReviewRow({ f, status, onKeep }: { f: ClassifiedFile; status?: keyof typeof STATUS_LABEL; onKeep: () => void }) {
  return (
    <li className={`rrow${status ? ` is-${status}` : ''}`}>
      <FileMonogram ext={f.ext} size="s" />
      <div className="rrow__i">
        <span className="rrow__n">{f.name}</span>
        <span className="small muted">{f.location.replace(/^OneDrive › /, '')}{f.sharedWith > 0 ? ` · gedeeld met ${f.sharedWith}` : ''}</span>
      </div>
      <span className="num small rrow__s">{formatBytes(f.sizeBytes)}</span>
      {status ? (
        <span className={`tag rrow__st${status === 'simulated' ? ' tag--sim' : ''}`}><span>{STATUS_LABEL[status]}</span></span>
      ) : (
        <button className="btn btn--ghost btn--sm" onClick={onKeep} aria-label={`${f.name} toch bewaren`}>Toch bewaren</button>
      )}
    </li>
  );
}
