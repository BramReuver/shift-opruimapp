import type { ReactElement } from 'react';
/** Eenvoudige type-iconen (eigen tekening). Kleur volgt het bestandssoort, label voor schermlezers zit op de kaart. */
type Kind = 'doc' | 'sheet' | 'slides' | 'pdf' | 'image' | 'video' | 'audio' | 'archive' | 'app' | 'other';

const KIND: Record<string, Kind> = {
  docx: 'doc', doc: 'doc', txt: 'doc', xlsx: 'sheet', csv: 'sheet', pptx: 'slides', pdf: 'pdf',
  png: 'image', jpg: 'image', heic: 'image', psd: 'image', mp4: 'video', mov: 'video', m4a: 'audio', mp3: 'audio',
  zip: 'archive', exe: 'app', msi: 'app', dmg: 'app',
};
export const kindOf = (ext: string): Kind => KIND[ext] ?? 'other';

const GLYPH: Record<Kind, ReactElement> = {
  doc: <path d="M9 12h10M9 16h10M9 20h6" />,
  sheet: <path d="M8 12h12v10H8zM8 17h12M14 12v10" />,
  slides: <path d="M8 12h12v8H8zM14 20v3" />,
  pdf: <path d="M9 14h4a2 2 0 0 1 0 4H9v-6M9 18v4" />,
  image: <path d="M8 22l4-5 3 3 2-2 3 4M10 13.5a1.5 1.5 0 1 0 0 .1" />,
  video: <path d="M8 13h9v8H8zM17 16l3-2v6l-3-2" />,
  audio: <path d="M12 21v-8l7-2v8M12 21a2 2 0 1 1-2-2M19 19a2 2 0 1 1-2-2" />,
  archive: <path d="M14 10v2M14 13v2M14 16v2M12 19h4v3h-4z" />,
  app: <path d="M9 13h10v8H9zM9 16h10M12 21v2M16 21v2" />,
  other: <path d="M9 14h10M9 18h7" />,
};

export function FileIcon({ ext, size = 56 }: { ext: string; size?: number }) {
  const k = kindOf(ext);
  return (
    <span className={`ficon ficon--${k}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 28 32" width={size * 0.62} height={size * 0.7}>
        <path d="M4 2h14l6 6v22H4z" fill="#fff" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M18 2v6h6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" transform="translate(-0.5 -1)">
          {GLYPH[k]}
        </g>
      </svg>
      {size >= 36 && <span className="ficon__ext">{ext.slice(0, 4)}</span>}
    </span>
  );
}
