import type { CandidateFile, ClassifiedFile, GearId, Suggestion } from './types';

/**
 * Deelt bestanden in over de vier versnellingen. Werkt alleen op metadata die
 * Microsoft Graph ook levert (naam, grootte, map, lastModified, shared, hash),
 * zodat deze logica ongewijzigd met een echte koppeling bruikbaar is.
 */

const DAY = 86_400_000;
export const daysSince = (iso: string | null, now = Date.now()) =>
  iso ? Math.floor((now - new Date(iso).getTime()) / DAY) : null;

const VERSION_RE = /(?:[ _-]+(?:v\d+|versie ?\d+|oud|old|kopie|copy|concept)(?:[ _-]+[^.]*)?|\s\(\d+\)|[ _-]+(?:definitief|final|def))$/i;

/** Basisnaam zonder versie-aanduiding: "Onderzoeksplan_v2" → "onderzoeksplan". */
export function baseName(name: string): string {
  const noExt = name.replace(/\.[^.]+$/, '').replace(/^(kopie van |copy of )+/i, '');
  return noExt.replace(VERSION_RE, '').trim().toLowerCase();
}

/** Naam bevat een kopie- of versie-aanduiding ("- kopie", "(1)", "Kopie van …"). */
export const hasCopyMarker = (name: string) => {
  const noExt = name.replace(/\.[^.]+$/, '');
  return /^(kopie van |copy of )/i.test(noExt) || /([ _-]+(kopie|copy)|\s\(\d+\))$/i.test(noExt);
};

const isFinalName = (name: string) => /(definitief|final|[ _-]def)\b/i.test(name.replace(/\.[^.]+$/, ''));
const INSTALLER = new Set(['exe', 'msi', 'dmg', 'pkg']);

/** Eerlijk over de bron: 'geopend' alleen als Graph echt een openingsdatum gaf. */
function ago(days: number | null, kind: CandidateFile['lastUsedKind'] = 'opened'): string {
  const verb = kind === 'modified' ? 'gewijzigd' : 'geopend';
  if (days === null) return 'Laatst gebruikt: onbekend';
  if (days < 60) return `${Math.max(1, Math.round(days / 7))} weken niet ${verb}`;
  const months = Math.round(days / 30.4);
  if (months < 24) return `${months} maanden niet ${verb}`;
  return `Ruim ${Math.floor(months / 12)} jaar niet ${verb}`;
}

export function classify(files: CandidateFile[], now = Date.now()): ClassifiedFile[] {
  // Groepeer op basisnaam (versies) en op hash (exacte duplicaten).
  const byBase = new Map<string, CandidateFile[]>();
  const byHash = new Map<string, CandidateFile[]>();
  // Mogelijke dubbelen zonder hash: precies dezelfde naam én grootte (vaak in een andere map).
  const byNameSize = new Map<string, CandidateFile[]>();
  for (const f of files) {
    const ns = `${f.name.toLowerCase()}|${f.sizeBytes}`;
    byNameSize.set(ns, [...(byNameSize.get(ns) ?? []), f]);
    const k = `${baseName(f.name)}.${f.ext}`;
    byBase.set(k, [...(byBase.get(k) ?? []), f]);
    if (f.contentHash) byHash.set(f.contentHash, [...(byHash.get(f.contentHash) ?? []), f]);
  }

  /** Kies per groep de versie die blijft: "definitief" wint, anders de meest recente. */
  const byRecent = (group: CandidateFile[]) =>
    [...group].sort((a, b) => (daysSince(a.lastUsed, now) ?? 1e9) - (daysSince(b.lastUsed, now) ?? 1e9));
  const keeperOf = (group: CandidateFile[]) => {
    const finals = group.filter((g) => isFinalName(g.name));
    return byRecent(finals.length ? finals : group)[0];
  };

  const out: ClassifiedFile[] = [];
  for (const f of files) {
    const age = daysSince(f.lastUsed, now);
    const exactHash = f.contentHash ? byHash.get(f.contentHash)! : [];
    const nameSize = byNameSize.get(`${f.name.toLowerCase()}|${f.sizeBytes}`)!;
    const hashGroup = exactHash.length > 1 ? exactHash : nameSize;
    const verGroup = byBase.get(`${baseName(f.name)}.${f.ext}`)!;
    let gear: GearId;
    let suggestion: Suggestion;
    let reason: string;
    let keeps: string | undefined;

    if (f.sharedWith > 0) {
      gear = 3;
      suggestion = age !== null && age > 60 ? 'opruimen' : 'nadenken';
      reason = f.sharedCountKnown === false
        ? `Gedeeld met anderen · ${ago(age, f.lastUsedKind)}`
        : `Gedeeld met ${f.sharedWith} ${f.sharedWith === 1 ? 'persoon' : 'personen'} · ${ago(age, f.lastUsedKind)}`;
    } else if (hashGroup.length > 1 || verGroup.length > 1) {
      const group = hashGroup.length > 1 ? hashGroup : verGroup;
      const keeper = keeperOf(group);
      gear = 2;
      if (keeper.id === f.id) {
        suggestion = 'bewaren';
        reason = 'Nieuwste versie — deze blijft staan';
      } else {
        suggestion = 'opruimen';
        keeps = keeper.name;
        reason = exactHash.length > 1
          ? 'Exact dezelfde inhoud staat er al'
          : nameSize.length > 1
            ? `Mogelijk dubbel: zelfde naam en grootte in ${keeper.location.replace(/^OneDrive › ?/, '') || 'OneDrive'}`
            : 'Er is een nieuwere versie';
      }
    } else if (
      (f.origin === 'downloads' || f.origin === 'screenshots' || f.origin === 'desktop' || INSTALLER.has(f.ext) || /^document\d+$/i.test(baseName(f.name))) &&
      (age === null || age > 90)
    ) {
      gear = 1;
      suggestion = 'opruimen';
      reason = INSTALLER.has(f.ext) ? `Installatiebestand · ${ago(age, f.lastUsedKind)}` : ago(age, f.lastUsedKind);
    } else if (hasCopyMarker(f.name)) {
      gear = 2;
      suggestion = 'opruimen';
      reason = `Lijkt een kopie · ${ago(age, f.lastUsedKind)}`;
    } else {
      gear = 4;
      suggestion = 'nadenken';
      reason = ago(age, f.lastUsedKind);
    }
    out.push({ ...f, gear, suggestion, reason, keeps });
  }
  return out.sort((a, b) => a.gear - b.gear || b.sizeBytes - a.sizeBytes);
}
