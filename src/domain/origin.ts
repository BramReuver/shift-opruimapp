import type { CandidateFile } from './types';

/** Raadt het soort map op basis van het pad. Gedeeld door OneDrive en de eigen-map-bron. */
export function originFor(folderPath: readonly string[], shared = false): CandidateFile['origin'] {
  const lower = folderPath.join('/').toLowerCase();
  return lower.includes('download')
    ? 'downloads'
    : lower.includes('schermafbeelding') || lower.includes('screenshot')
      ? 'screenshots'
      : lower.includes('bureaublad') || lower.includes('desktop')
        ? 'desktop'
        : shared
          ? 'shared-project'
          : lower.includes('afbeelding') || lower.includes('picture')
            ? 'pictures'
            : 'documents';
}
