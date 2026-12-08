import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import type { ClassifiedFile, Decision, DeletionRecord, DeletionStatus, GearId } from '../domain/types';
import { classify } from '../domain/classify';
import { activeSource } from '../services/fileSource';
import { clear, load, save } from '../services/storage';
import type { ChannelId } from '../config/campaign';

export interface ReminderChoice {
  date: string;
  label: string;
  intention: string;
  addedVia?: 'ics' | 'outlook' | 'google';
}

export interface StudentState {
  channel: ChannelId | null;
  startedAt: number | null;
  firstActionAt: number | null;
  timer: { enabled: boolean; startedAt: number | null; seconds: number };
  decisions: Record<string, Decision>;
  history: string[];
  currentGear: GearId;
  gearsDone: GearId[];
  deletions: Record<string, DeletionRecord>;
  snoozedUntil: string | null;
  reminder: ReminderChoice | null;
  completedAt: number | null;
}

const initial: StudentState = {
  channel: null,
  startedAt: null,
  firstActionAt: null,
  timer: { enabled: false, startedAt: null, seconds: 120 },
  decisions: {},
  history: [],
  currentGear: 1,
  gearsDone: [],
  deletions: {},
  snoozedUntil: null,
  reminder: null,
  completedAt: null,
};

type Action =
  | { type: 'arrive'; channel: ChannelId }
  | { type: 'start' }
  | { type: 'timer'; enabled: boolean }
  | { type: 'decide'; ids: string[]; decision: Decision }
  | { type: 'undecide'; id: string }
  | { type: 'undo' }
  | { type: 'gear'; gear: GearId }
  | { type: 'gearDone'; gear: GearId }
  | { type: 'deleted'; records: { id: string; status: DeletionStatus }[] }
  | { type: 'undelete'; id: string }
  | { type: 'snooze'; until: string | null }
  | { type: 'reminder'; reminder: ReminderChoice | null }
  | { type: 'complete' }
  | { type: 'reset' };

function reducer(s: StudentState, a: Action): StudentState {
  switch (a.type) {
    case 'arrive':
      return s.channel ? s : { ...s, channel: a.channel };
    case 'start':
      return { ...s, startedAt: s.startedAt ?? Date.now(), snoozedUntil: null };
    case 'timer':
      return { ...s, timer: { ...s.timer, enabled: a.enabled, startedAt: a.enabled ? Date.now() : null } };
    case 'decide': {
      const decisions = { ...s.decisions };
      a.ids.forEach((id) => (decisions[id] = a.decision));
      return { ...s, decisions, history: [...s.history, ...a.ids], firstActionAt: s.firstActionAt ?? Date.now() };
    }
    case 'undecide': {
      const decisions = { ...s.decisions };
      delete decisions[a.id];
      return { ...s, decisions, history: s.history.filter((h) => h !== a.id) };
    }
    case 'undo': {
      const last = s.history[s.history.length - 1];
      if (!last) return s;
      const decisions = { ...s.decisions };
      delete decisions[last];
      return { ...s, decisions, history: s.history.slice(0, -1) };
    }
    case 'gear':
      return { ...s, currentGear: a.gear };
    case 'gearDone':
      return s.gearsDone.includes(a.gear) ? s : { ...s, gearsDone: [...s.gearsDone, a.gear] };
    case 'deleted': {
      const deletions = { ...s.deletions };
      const at = new Date().toISOString();
      a.records.forEach((r) => {
        // Een sterkere status overschrijft een zwakkere, nooit andersom.
        const rank = { simulated: 0, 'self-reported': 1, confirmed: 2 } as const;
        const prev = deletions[r.id];
        if (!prev || rank[r.status] >= rank[prev.status]) deletions[r.id] = { fileId: r.id, status: r.status, at };
      });
      return { ...s, deletions };
    }
    case 'undelete': {
      const deletions = { ...s.deletions };
      delete deletions[a.id];
      return { ...s, deletions };
    }
    case 'snooze':
      return { ...s, snoozedUntil: a.until };
    case 'reminder':
      return { ...s, reminder: a.reminder };
    case 'complete':
      return { ...s, completedAt: s.completedAt ?? Date.now() };
    case 'reset':
      return { ...initial };
  }
}

interface Ctx {
  state: StudentState;
  dispatch: (a: Action) => void;
  files: ClassifiedFile[];
  loading: boolean;
  reset: () => void;
}

const StudentCtx = createContext<Ctx | null>(null);

export function StudentProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => load('student', initial));
  const [files, setFiles] = useState<ClassifiedFile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    activeSource.listCandidates().then((f) => {
      if (alive) {
        setFiles(classify(f));
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => save('student', state), [state]);

  const reset = useCallback(() => {
    clear('student');
    dispatch({ type: 'reset' });
  }, []);

  const value = useMemo(() => ({ state, dispatch, files, loading, reset }), [state, files, loading, reset]);
  return <StudentCtx.Provider value={value}>{children}</StudentCtx.Provider>;
}

export function useStudent() {
  const c = useContext(StudentCtx);
  if (!c) throw new Error('useStudent buiten StudentProvider');
  return c;
}

/** Afgeleide cijfers voor overzicht en resultaat. */
export function summarize(files: ClassifiedFile[], s: StudentState) {
  const pick = (d: Decision) => files.filter((f) => s.decisions[f.id] === d);
  const toClean = pick('opruimen');
  const kept = pick('bewaren');
  const later = pick('later');
  const del = (st: DeletionStatus) => toClean.filter((f) => s.deletions[f.id]?.status === st);
  const size = (arr: ClassifiedFile[]) => arr.reduce((t, f) => t + f.sizeBytes, 0);
  return {
    reviewed: Object.keys(s.decisions).filter((id) => files.some((f) => f.id === id)).length,
    total: files.length,
    toClean,
    kept,
    later,
    toCleanBytes: size(toClean),
    simulated: del('simulated'),
    selfReported: del('self-reported'),
    confirmed: del('confirmed'),
    size,
  };
}
