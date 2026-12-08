import { ShiftGlyph } from './Brand';

/** Statische weergave van een melding (onderzoek: vergelijken en beoordelen). */
export function NoticeCard({ title, body, compact = false }: { title: string; body: string; compact?: boolean }) {
  return (
    <div className={`notice notice--static is-in${compact ? ' notice--compact' : ''}`}>
      <div className="notice__band">
        <ShiftGlyph size={16} />
        <span>Saxion · Opruimen</span>
        <span className="notice__time">nu</span>
      </div>
      <div className="notice__body">
        <p className="notice__title">{title}</p>
        <p>{body}</p>
        {!compact && (
          <div className="notice__actions" aria-hidden="true">
            <span className="btn btn--primary btn--sm">Start met opruimen →</span>
            <span className="btn btn--ghost btn--sm">Niet nu</span>
          </div>
        )}
      </div>
    </div>
  );
}
