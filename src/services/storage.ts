/**
 * Lokale opslag met versienummer en namespaces.
 * - 'flow'     : voortgang van de student in de swipe-flow (alleen op dit apparaat)
 * - 'research' : echte testdata (onderzoeksomgeving)
 * - 'research-sim' : gesimuleerde onderzoeksdata — strikt gescheiden van 'research'
 * - 'flow-live' / 'live' : alleen sessionStorage, voor de modus 'Eigen OneDrive'
 * Er gaat niets naar een server.
 */
const PREFIX = 'saxion-shift';
const VERSION = 1;

export type Namespace = 'flow' | 'research' | 'research-sim' | 'research-config' | 'research-live';
/** Alleen in sessionStorage (verdwijnt als het tabblad sluit): alles rond een echte OneDrive. */
export type SessionNamespace = 'flow-live' | 'live';

export const key = (ns: Namespace | SessionNamespace) => `${PREFIX}:${ns}:v${VERSION}`;

export function load<T>(ns: Namespace, fallback: T): T {
  try {
    const raw = localStorage.getItem(key(ns));
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save<T>(ns: Namespace, value: T) {
  try {
    localStorage.setItem(key(ns), JSON.stringify(value));
  } catch {
    /* opslag vol of geblokkeerd (privémodus) – app blijft werken zonder persistentie */
  }
}

export function clear(ns: Namespace) {
  localStorage.removeItem(key(ns));
}

/** sessionStorage-variant voor echte-OneDrive-gegevens: nooit in localStorage. */
export function sload<T>(ns: SessionNamespace, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key(ns));
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export function ssave<T>(ns: SessionNamespace, value: T) {
  try {
    sessionStorage.setItem(key(ns), JSON.stringify(value));
  } catch {
    /* geblokkeerd: app werkt zonder persistentie */
  }
}

export function sclear(ns: SessionNamespace) {
  try {
    sessionStorage.removeItem(key(ns));
  } catch {
    /* niets */
  }
}

/** "Wis mijn gegevens": alle studentgegevens van deze app op dit apparaat (niet de onderzoeksdata van de testleider). */
export function wipeStudentData() {
  for (const ns of ['flow-live', 'live'] as const) sclear(ns);
  try {
    localStorage.removeItem(key('flow'));
    // MSAL-cache (sessionStorage) en eventuele restanten met het app-voorvoegsel.
    for (const store of [sessionStorage, localStorage]) {
      for (const k of Object.keys(store)) if (k.startsWith('msal.') || k.includes('login.windows.net') || k.includes('login.microsoftonline.com')) store.removeItem(k);
    }
  } catch {
    /* niets */
  }
}
