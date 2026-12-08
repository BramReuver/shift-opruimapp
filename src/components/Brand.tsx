import { CAMPAIGN } from '../config/campaign';

/**
 * Woordmerk. PLAATSHOUDER: vervang <SaxionMark/> door het officiële Saxion-logo (SVG)
 * uit de marketingkit. De rest van de interface verwijst alleen naar deze component.
 */
export function SaxionMark({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={`saxion-mark${inverse ? ' saxion-mark--inv' : ''}`} aria-label="Saxion">
      <span aria-hidden="true">saxion</span>
    </span>
  );
}

/** Klein H-schakelpatroon: het SHIFT-teken. */
export function ShiftGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shift-glyph">
      <path d="M5 3v18M19 3v18M5 12h14" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="square" />
      <circle cx="19" cy="3.5" r="3.2" fill="var(--yellow)" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function ShiftSignature({ compact = false }: { compact?: boolean }) {
  return (
    <span className="shift-sig">
      <ShiftGlyph />
      <span>
        <strong>{CAMPAIGN.message}</strong>
        {!compact && <span className="shift-sig__by"> · een initiatief van {CAMPAIGN.initiative}</span>}
      </span>
    </span>
  );
}
