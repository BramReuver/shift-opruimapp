import { useCallback, useEffect, useState } from 'react';
import { load, save, clear } from '../services/storage';
import type { Origin, ResearchStore, Session } from './types';
import { DEFAULT_WEIGHTS, type Weights } from './config';

/**
 * Echte testdata ('research') en gesimuleerde data ('research-sim') staan in
 * gescheiden opslagsleutels. Geen enkele functie voegt ze samen.
 */
const ns = (o: Origin): 'research' | 'research-sim' => (o === 'real' ? 'research' : 'research-sim');

export function loadSessions(origin: Origin): Session[] {
  return load<ResearchStore>(ns(origin), { sessions: [] }).sessions.filter((s) => s.origin === origin);
}

export function saveSessions(origin: Origin, sessions: Session[]) {
  // Vangnet: sessies met een andere herkomst worden nooit in deze bak opgeslagen.
  save<ResearchStore>(ns(origin), { sessions: sessions.filter((s) => s.origin === origin) });
  window.dispatchEvent(new CustomEvent('research-change'));
}

export function clearSessions(origin: Origin) {
  clear(ns(origin));
  window.dispatchEvent(new CustomEvent('research-change'));
}

export function upsertSession(s: Session) {
  const list = loadSessions(s.origin);
  const i = list.findIndex((x) => x.id === s.id);
  if (i >= 0) list[i] = s;
  else list.push(s);
  saveSessions(s.origin, list);
}

export function useSessions(origin: Origin) {
  const [sessions, setSessions] = useState(() => loadSessions(origin));
  useEffect(() => {
    setSessions(loadSessions(origin));
    const on = () => setSessions(loadSessions(origin));
    window.addEventListener('research-change', on);
    window.addEventListener('storage', on);
    return () => {
      window.removeEventListener('research-change', on);
      window.removeEventListener('storage', on);
    };
  }, [origin]);
  return sessions;
}

export function useWeights(): [Weights, (w: Weights) => void] {
  const [w, setW] = useState<Weights>(() => load('research-config', { weights: DEFAULT_WEIGHTS }).weights);
  const set = useCallback((nw: Weights) => {
    setW(nw);
    save('research-config', { weights: nw });
  }, []);
  return [w, set];
}

/** Importeer echte sessies uit een JSON-export (bijv. van een tweede testlaptop). Dubbelen worden overgeslagen. */
export function importSessions(json: string): { added: number; skipped: number } {
  const data = JSON.parse(json) as { kind?: string; sessions?: Session[] };
  if (data.kind !== 'shift-research-export' || !Array.isArray(data.sessions)) throw new Error('Onbekend bestandsformaat');
  const real = loadSessions('real');
  let added = 0;
  let skipped = 0;
  for (const s of data.sessions) {
    if (s.origin !== 'real' || real.some((r) => r.id === s.id)) {
      skipped++;
      continue;
    }
    real.push(s);
    added++;
  }
  saveSessions('real', real);
  return { added, skipped };
}
