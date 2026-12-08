import { BRAND } from '../config/brand';

/**
 * 'Saxion' als gewone tekst. Geen logo en geen nabootsing ervan: de marketingkit staat
 * logogebruik alleen toe voor pers, ander gebruik vraagt schriftelijke toestemming.
 */
export function SaxionText() {
  return <span className="saxion-text">{BRAND.organisation}</span>;
}

/** Klein H-schakelpatroon: het teken van studententeam SHIFT (geen Saxion-merkteken). */
export function ShiftGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shift-glyph">
      <path d="M5 3v18M19 3v18M5 12h14" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx="19" cy="3.5" r="3" fill="var(--brand)" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function Disclaimer() {
  return <p className="disclaimer">{BRAND.disclaimer}</p>;
}
