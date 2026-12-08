import { useState } from 'react';
import { Shell } from '../../components/Shell';
import { FileIcon } from '../../components/FileIcon';
import { useStudent } from '../../state/student';
import { navigate } from '../../router';
import { formatBytes } from '../../domain/format';
import { CAMPAIGN } from '../../config/campaign';

/**
 * Scherm 4 — de student verwijdert zelf in OneDrive. Deze app verwijdert niets:
 * de Microsoft Graph-koppeling staat uit (CAMPAIGN.graphDeleteEnabled, services/graphSource.ts).
 */
export function Cleanup() {
  const { files, state, dispatch } = useStudent();
  const list = files.filter((f) => state.deck.decisions[f.id] === 'opruimen');
  const done = list.filter((f) => state.cleaned[f.id]);
  const doneBytes = done.reduce((t, f) => t + f.sizeBytes, 0);
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
    } catch {
      setCopied('fout');
    }
  };

  if (!list.length) {
    return (
      <Shell>
        <section className="panel">
          <h1>Er staat niets op je opruimlijst.</h1>
          <button className="btn btn--primary" onClick={() => navigate('/plannen')}>Verder</button>
        </section>
      </Shell>
    );
  }

  return (
    <Shell>
      <section className="panel cleanup">
        <p className="eyebrow">Stap 4 van 5</p>
        <h1>Verwijder ze nu in OneDrive.</h1>
        <ol className="howto small">
          <li>Open OneDrive.</li>
          <li>Kopieer een naam en zoek het bestand op.</li>
          <li>Verwijder het en vink het hier af.</li>
        </ol>

        <div className="cleanup__tools">
          <a className="btn btn--primary" href={CAMPAIGN.oneDriveUrl} target="_blank" rel="noopener noreferrer">
            Open OneDrive <span aria-hidden="true">↗</span><span className="sr-only">(opent in een nieuw venster)</span>
          </a>
          <button className="btn" onClick={() => copy(list.map((f) => f.name).join('\n'), 'alle')}>
            {copied === 'alle' ? 'Gekopieerd' : 'Kopieer alle namen'}
          </button>
        </div>

        <div className="progress" aria-live="polite">
          <p><strong>Echt opgeruimd: <span className="num">{done.length} van {list.length}</span></strong>{doneBytes > 0 && <span className="muted"> · {formatBytes(doneBytes)}</span>}</p>
          <div className="progress__bar" aria-hidden="true"><span style={{ transform: `scaleX(${done.length / list.length})` }} /></div>
        </div>

        <ul className="checklist">
          {list.map((f) => {
            const on = !!state.cleaned[f.id];
            return (
              <li key={f.id} className={on ? 'is-done' : ''}>
                <label className="checklist__l">
                  <input type="checkbox" checked={on} onChange={(e) => dispatch({ type: 'cleaned', id: f.id, on: e.target.checked })} />
                  <FileIcon ext={f.ext} size={36} />
                  <span className="checklist__t">
                    <span className="checklist__n">{f.name}</span>
                    <span className="small muted">{f.location.replace(/^OneDrive › /, '')} · {formatBytes(f.sizeBytes)}</span>
                  </span>
                </label>
                <button className="copy" onClick={() => copy(f.name, f.id)} aria-label={`Kopieer naam: ${f.name}`}>
                  {copied === f.id ? 'Gekopieerd' : 'Kopieer'}
                </button>
              </li>
            );
          })}
        </ul>
        {copied === 'fout' && <p className="small err" role="alert">Kopiëren lukt niet in deze browser. Selecteer de naam handmatig.</p>}

        <p className="callout small">Per ongeluk verwijderd? Het staat nog {CAMPAIGN.recycleBinDays} dagen in je OneDrive-prullenbak.</p>
        <p className="small muted">Demo: deze app verwijdert zelf niets en leest je OneDrive niet uit. Je vinkjes blijven alleen op dit apparaat.</p>

        <div className="panel__cta">
          <button className="btn btn--primary btn--big" onClick={() => navigate('/plannen')}>
            {done.length === list.length ? 'Verder' : 'Verder, de rest doe ik later'}
          </button>
        </div>
      </section>
    </Shell>
  );
}
