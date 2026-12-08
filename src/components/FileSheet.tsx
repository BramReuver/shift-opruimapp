import type { ClassifiedFile } from '../domain/types';
import { formatBytes, formatDate, typeLabel } from '../domain/format';

const SUGGEST_LABEL = { opruimen: 'Voorstel: opruimen', bewaren: 'Voorstel: bewaren', nadenken: 'Geen voorstel — jij kiest' } as const;

export function FileMonogram({ ext, size = 'm' }: { ext: string; size?: 's' | 'm' | 'l' }) {
  return (
    <span className={`mono mono--${size}`} aria-hidden="true">
      <span>{ext.slice(0, 4).toUpperCase()}</span>
    </span>
  );
}

export function FileSheet({ file }: { file: ClassifiedFile }) {
  return (
    <article className="sheet" aria-label={`Bestand ${file.name}`}>
      <header className="sheet__head">
        <FileMonogram ext={file.ext} size="l" />
        <div className="sheet__title">
          <p className="eyebrow">{typeLabel(file.ext)}</p>
          <h2 className="sheet__name">{file.name}</h2>
        </div>
      </header>
      <p className={`sheet__suggest sheet__suggest--${file.suggestion}`}>
        <strong>{SUGGEST_LABEL[file.suggestion]}</strong>
        <span>{file.keeps ? `${file.reason}: ${file.keeps}` : file.reason}</span>
      </p>
      <dl className="sheet__meta">
        <div>
          <dt>Grootte</dt>
          <dd className="num">{formatBytes(file.sizeBytes)}</dd>
        </div>
        <div>
          <dt>Laatst gebruikt</dt>
          <dd>{formatDate(file.lastUsed)}</dd>
        </div>
        <div className="sheet__wide">
          <dt>Map</dt>
          <dd>{file.location}</dd>
        </div>
        <div className="sheet__wide">
          <dt>Gedeeld</dt>
          <dd>
            {file.sharedWith > 0 ? (
              <>
                <span className="shared-dot" aria-hidden="true" />
                Met {file.sharedNames?.join(', ') ?? `${file.sharedWith} personen`}
              </>
            ) : (
              'Nee, alleen jij'
            )}
          </dd>
        </div>
      </dl>
    </article>
  );
}
