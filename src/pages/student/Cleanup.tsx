import { useState } from 'react';
import { Shell } from '../../components/Shell';
import { FileIcon } from '../../components/FileIcon';
import { useStudent } from '../../state/student';
import { navigate } from '../../router';
import { formatBytes } from '../../domain/format';
import { CAMPAIGN } from '../../config/campaign';
import { useLive } from '../../state/live';

/**
 * Scherm 4 — de student verwijdert zelf in OneDrive en vinkt af.
 * Demo: afvinken = gesimuleerd. Eigen OneDrive: afvinken = zelf gemeld (de app controleert het niet).
 * Echt verwijderen door de app kan alleen via het bevestigingsscherm (#/bevestigen).
 */
export function Cleanup() {
  const { files, state, dispatch } = useStudent();
  const live = useLive();
  const graph = live.mode === 'graph';
  const confirmed = new Set(live.outcomes.filter((o) => o.status === 'confirmed').map((o) => o.id));
  const list = files.filter((f) => state.deck.decisions[f.id] === 'opruimen' && !(graph && confirmed.has(f.id)));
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
          <p><strong>Echt opgeruimd: <span className="num">{done.length} van {list.length}</span></strong> <span className="tag">{graph ? 'zelf gemeld' : 'gesimuleerd'}</span>{doneBytes > 0 && <span className="muted"> · {formatBytes(doneBytes)}</span>}</p>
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

        <p className="callout small">Per ongeluk verwijderd? Je vindt het terug in de prullenbak van OneDrive. Hoe lang het daar blijft, hangt af van je account en je organisatie.</p>
        {graph ? (
          <p className="small muted">Je vinkjes zijn <strong>zelf gemeld</strong>: de app controleert ze niet. Ze blijven alleen in dit tabblad.{!live.writeDenied && <> Liever dat de app het doet? <a href="#/bevestigen">Verplaats naar prullenbak</a>.</>}</p>
        ) : (
          <p className="small muted">Demo: deze app verwijdert zelf niets en leest je OneDrive niet uit. Afvinken is hier <strong>gesimuleerd</strong>. Je vinkjes blijven alleen op dit apparaat.</p>
        )}

        <div className="panel__cta">
          <button className="btn btn--primary btn--big" onClick={() => navigate('/plannen')}>
            {done.length === list.length ? 'Verder' : 'Verder, de rest doe ik later'}
          </button>
        </div>
      </section>
    </Shell>
  );
}
