import { useMemo, useState } from 'react';
import type { ClassifiedFile, Decision } from '../domain/types';
import { formatBytes, formatDate } from '../domain/format';
import { FileMonogram } from './FileSheet';
import { Dialog } from './Dialog';

const OPTS: { v: Decision; l: string }[] = [
  { v: 'opruimen', l: 'Opruimen' },
  { v: 'later', l: 'Later' },
  { v: 'bewaren', l: 'Bewaren' },
];

const initialFor = (f: ClassifiedFile, existing?: Decision): Decision =>
  existing ?? (f.suggestion === 'opruimen' ? 'opruimen' : f.suggestion === 'bewaren' ? 'bewaren' : 'later');

/**
 * Voorgestelde selectie: alles staat al klaar, de student past aan en bevestigt in één keer.
 * Er gebeurt niets voordat de bevestiging is gegeven.
 */
export function ProposalList({
  files,
  existing = {},
  onConfirm,
  onCancel,
  confirmLabel = 'Bevestig keuzes',
}: {
  files: ClassifiedFile[];
  existing?: Record<string, Decision>;
  onConfirm: (choices: Record<string, Decision>) => void;
  onCancel?: () => void;
  confirmLabel?: string;
}) {
  const [choices, setChoices] = useState<Record<string, Decision>>(() =>
    Object.fromEntries(files.map((f) => [f.id, initialFor(f, existing[f.id])])),
  );
  const [confirm, setConfirm] = useState(false);
  const counts = useMemo(() => {
    const c = { opruimen: 0, later: 0, bewaren: 0, bytes: 0 };
    files.forEach((f) => {
      const d = choices[f.id];
      c[d]++;
      if (d === 'opruimen') c.bytes += f.sizeBytes;
    });
    return c;
  }, [choices, files]);
  const setAll = (d: Decision) => setChoices(Object.fromEntries(files.map((f) => [f.id, d])));

  return (
    <div className="proposal">
      <div className="proposal__tools small">
        <span className="muted">Alles op:</span>
        <button className="linkbtn" onClick={() => setChoices(Object.fromEntries(files.map((f) => [f.id, initialFor(f)])))}>ons voorstel</button>
        <button className="linkbtn" onClick={() => setAll('bewaren')}>bewaren</button>
        <button className="linkbtn" onClick={() => setAll('later')}>later</button>
      </div>
      <ul className="plist">
        {files.map((f) => (
          <li key={f.id} className={`plist__row is-${choices[f.id]}`}>
            <FileMonogram ext={f.ext} size="s" />
            <div className="plist__info">
              <strong className="plist__name">{f.name}</strong>
              <span className="plist__meta small">
                <span className="num">{formatBytes(f.sizeBytes)}</span>
                <span>{formatDate(f.lastUsed)}</span>
                <span className="plist__loc">{f.location.replace(/^OneDrive › /, '')}</span>
                {f.sharedWith > 0 && <span className="plist__shared">Gedeeld ({f.sharedWith})</span>}
              </span>
              <span className="plist__why small">{f.keeps ? `${f.reason}: ${f.keeps}` : f.reason}</span>
            </div>
            <fieldset className="seg seg--row">
              <legend className="sr-only">Keuze voor {f.name}</legend>
              {OPTS.map((o) => (
                <label key={o.v} className={choices[f.id] === o.v ? `is-on is-${o.v}` : ''}>
                  <input type="radio" name={`c-${f.id}`} value={o.v} checked={choices[f.id] === o.v} onChange={() => setChoices((c) => ({ ...c, [f.id]: o.v }))} />
                  <span>{o.l}</span>
                </label>
              ))}
            </fieldset>
          </li>
        ))}
      </ul>
      <div className="proposal__bar">
        <p className="small" aria-live="polite">
          <strong className="num">{counts.opruimen}</strong> opruimen · <span className="num">{counts.later}</span> later · <span className="num">{counts.bewaren}</span> bewaren
          {counts.bytes > 0 && <span className="muted"> — {formatBytes(counts.bytes)}</span>}
        </p>
        <div className="proposal__a">
          {onCancel && <button className="btn btn--ghost btn--sm" onClick={onCancel}>Toch één voor één</button>}
          <button className="btn btn--primary" onClick={() => setConfirm(true)}>{confirmLabel}</button>
        </div>
      </div>
      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Klopt dit?">
        <p>
          Je zet <strong>{counts.opruimen} {counts.opruimen === 1 ? 'bestand' : 'bestanden'}</strong> op je opruimlijst
          {counts.bytes > 0 && <> ({formatBytes(counts.bytes)})</>}. Er wordt nu nog niets verwijderd: aan het eind zie je alles nog één keer terug.
        </p>
        {counts.opruimen > 0 && (
          <ul className="confirm-list small">
            {files.filter((f) => choices[f.id] === 'opruimen').map((f) => <li key={f.id}>{f.name}</li>)}
          </ul>
        )}
        <div className="dialog__actions">
          <button className="btn btn--ghost" onClick={() => setConfirm(false)}>Aanpassen</button>
          <button className="btn btn--primary" onClick={() => { setConfirm(false); onConfirm(choices); }} autoFocus>Ja, klopt</button>
        </div>
      </Dialog>
    </div>
  );
}
