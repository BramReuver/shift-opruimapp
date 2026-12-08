const nf1 = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 });

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const kb = bytes / 1024;
  if (kb < 1000) return `${nf0.format(Math.max(1, kb))} kB`;
  const mb = kb / 1024;
  if (mb < 1000) return `${mb < 10 ? nf1.format(mb) : nf0.format(mb)} MB`;
  return `${nf1.format(mb / 1024)} GB`;
}

/** Splitst in getal + eenheid voor grote typografie. */
export function bytesParts(bytes: number): [string, string] {
  const s = formatBytes(bytes);
  const i = s.lastIndexOf(' ');
  return [s.slice(0, i), s.slice(i + 1)];
}

export const formatInt = (n: number) => nf0.format(n);

export function formatDate(iso: string | null): string {
  if (!iso) return 'Onbekend';
  return new Date(iso).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatLongDate(d: Date): string {
  return d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
}

const TYPE_LABEL: Record<string, string> = {
  png: 'Afbeelding (PNG)', jpg: 'Afbeelding (JPG)', heic: 'Foto (HEIC)', exe: 'Installatiebestand', zip: 'Gecomprimeerde map',
  pdf: 'PDF-document', docx: 'Word-document', pptx: 'PowerPoint', xlsx: 'Excel-werkmap', m4a: 'Audio-opname',
  psd: 'Photoshop-bestand', csv: 'Gegevens (CSV)', mp4: 'Video',
};
export const typeLabel = (ext: string) => TYPE_LABEL[ext] ?? ext.toUpperCase();

export const plural = (n: number, one: string, many: string) => `${formatInt(n)} ${n === 1 ? one : many}`;

/** "14 maanden geleden", "3 weken geleden", "ruim 2 jaar geleden". */
export function relativeAgo(iso: string | null, now = Date.now()): string {
  if (!iso) return 'Onbekend';
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return 'Vandaag';
  if (days < 14) return `${days} ${days === 1 ? 'dag' : 'dagen'} geleden`;
  if (days < 60) return `${Math.round(days / 7)} weken geleden`;
  const months = Math.round(days / 30.44);
  if (months < 24) return `${months} maanden geleden`;
  const years = Math.floor(months / 12);
  return months % 12 >= 2 ? `ruim ${years} jaar geleden` : `${years} jaar geleden`;
}
