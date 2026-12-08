/**
 * Lokale opslag met versienummer en namespaces.
 * - 'flow'     : voortgang van de student in de swipe-flow (alleen op dit apparaat)
 * - 'research' : echte testdata (onderzoeksomgeving)
 * - 'research-sim' : gesimuleerde onderzoeksdata — strikt gescheiden van 'research'
 * Er gaat niets naar een server.
 */
const PREFIX = 'saxion-shift';
const VERSION = 1;

export type Namespace = 'flow' | 'research' | 'research-sim' | 'research-config';

const key = (ns: Namespace) => `${PREFIX}:${ns}:v${VERSION}`;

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
