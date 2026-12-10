import type { CandidateFile } from '../domain/types';
import { formatBytes, relativeAgo, typeLabel } from '../domain/format';
import { FileIcon } from './FileIcon';

/** Eén bestand op één kaart: alleen wat je nodig hebt om te beslissen. */
export function FileCard({ file }: { file: CandidateFile }) {
  const shared = file.sharedWith > 0
    ? file.sharedNames?.join(', ') ?? (file.sharedCountKnown === false ? 'Gedeeld met anderen' : `${file.sharedWith} ${file.sharedWith === 1 ? 'persoon' : 'personen'}`)
    : 'Niemand';
  const modified = file.lastUsedKind === 'modified';
  return (
    <article className="fcard" aria-label={`${file.name}, ${typeLabel(file.ext)}`}>
      <div className="fcard__head">
        <FileIcon ext={file.ext} />
        <div className="fcard__title">
          <p className="fcard__type">{typeLabel(file.ext)}</p>
          <h2 className="fcard__name">{file.name}</h2>
        </div>
      </div>
      <dl className="fcard__meta">
        <div>
          <dt>{modified ? 'Laatst gewijzigd' : 'Laatst geopend'}</dt>
          <dd>{relativeAgo(file.lastUsed)}</dd>
        </div>
        <div>
          <dt>Grootte</dt>
          <dd className="num">{formatBytes(file.sizeBytes)}</dd>
        </div>
        <div className="fcard__wide">
          <dt>Map</dt>
          <dd>{file.location.replace(/^OneDrive › /, '')}</dd>
        </div>
        <div className="fcard__wide">
          <dt>Gedeeld met</dt>
          <dd className={file.sharedWith > 0 ? 'is-shared' : ''}>{shared}</dd>
        </div>
      </dl>
    </article>
  );
}
