import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import type { ClassifiedFile, Decision } from '../domain/types';
import { classify } from '../domain/classify';
import { clear as clearDeck, decide, emptyDeck, undo, type DeckState } from '../domain/deck';
import { activeSource } from '../services/fileSource';
import { clear, load, save } from '../services/storage';
import type { ChannelId, MomentId } from '../config/campaign';

/** Staat van de studentflow: Start → Swipen → Samenvatting → OneDrive → Plannen → Klaar. */
export interface FlowState {
  channel: ChannelId | null;
  startedAt: number | null;
  firstActionAt: number | null;
  swipeDoneAt: number | null;
  deck: DeckState;
  /** Door de student zelf afgevinkt als verwijderd in OneDrive (zelfgerapporteerd). */
  cleaned: Record<string, true>;
  moment: MomentId | null;
  reminder: { date: string; via: 'ics' | 'outlook' } | null;
  doneAt: number | null;
}

const initial: FlowState = {
  channel: null,
  startedAt: null,
  firstActionAt: null,
  swipeDoneAt: null,
  deck: emptyDeck(),
  cleaned: {},
  moment: null,
  reminder: null,
  doneAt: null,
};

type Action =
  | { type: 'arrive'; channel: ChannelId }
  | { type: 'start' }
  | { type: 'decide'; ids: string[]; decision: Decision }
  | { type: 'undo' }
  | { type: 'reopen'; ids: string[] }
  | { type: 'swipeDone' }
  | { type: 'cleaned'; id: string; on: boolean }
  | { type: 'moment'; moment: MomentId }
  | { type: 'reminder'; reminder: FlowState['reminder'] }
  | { type: 'done' }
  | { type: 'reset' };

export function reducer(s: FlowState, a: Action): FlowState {
  switch (a.type) {
    case 'arrive':
      return s.channel ? s : { ...s, channel: a.channel };
    case 'start':
      return { ...s, startedAt: s.startedAt ?? Date.now() };
    case 'decide':
      return { ...s, deck: decide(s.deck, a.ids, a.decision), firstActionAt: s.firstActionAt ?? Date.now() };
    case 'undo':
      return { ...s, deck: undo(s.deck) };
    case 'reopen':
      return { ...s, deck: clearDeck(s.deck, a.ids), swipeDoneAt: null };
    case 'swipeDone':
      return { ...s, swipeDoneAt: s.swipeDoneAt ?? Date.now() };
    case 'cleaned': {
      const cleaned = { ...s.cleaned };
      if (a.on) cleaned[a.id] = true;
      else delete cleaned[a.id];
      return { ...s, cleaned };
    }
    case 'moment':
      return { ...s, moment: a.moment };
    case 'reminder':
      return { ...s, reminder: a.reminder };
    case 'done':
      return { ...s, doneAt: s.doneAt ?? Date.now() };
    case 'reset':
      return { ...initial, deck: emptyDeck() };
  }
}

interface Ctx {
  state: FlowState;
  dispatch: (a: Action) => void;
  files: ClassifiedFile[];
  loading: boolean;
  reset: () => void;
}

const StudentCtx = createContext<Ctx | null>(null);

export function StudentProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => {
    const s = load('flow', initial);
    return { ...s, deck: { ...emptyDeck(), ...s.deck } };
  });
  const [files, setFiles] = useState<ClassifiedFile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    activeSource.listCandidates().then((f) => {
      if (!alive) return;
      // Stapelvolgorde: van licht (losse rommel) naar zwaar (even nadenken).
      setFiles(classify(f));
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => save('flow', state), [state]);

  const reset = useCallback(() => {
    clear('flow');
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
