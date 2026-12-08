import { useCallback, useEffect, useRef, useState } from 'react';
import type { CandidateFile, Decision } from '../domain/types';
import { LABEL, leading, rotationFor, swipeIntent, swipeStrength } from '../domain/deck';
import { FileCard } from './FileCard';

/**
 * "Tinder voor bestanden". Links = Weg, rechts = Bewaar, omhoog = Later.
 * Ook volledig te bedienen met de drie knoppen en met ← ↑ → (en Z/Backspace = ongedaan maken).
 */
interface Props {
  files: CandidateFile[];
  onDecide: (file: CandidateFile, d: Decision) => void;
  onUndo?: () => void;
  canUndo?: boolean;
}

const buzz = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* niet ondersteund */
  }
};
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function SwipeDeck({ files, onDecide, onUndo, canUndo }: Props) {
  const top = files[0];
  const next = files[1];
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [leaving, setLeaving] = useState<Decision | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const armed = useRef<Decision | null>(null);
  const live = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    setDrag({ x: 0, y: 0, active: false });
    setLeaving(null);
    armed.current = null;
  }, [top?.id]);

  const commit = useCallback(
    (d: Decision) => {
      if (!top || leaving) return;
      setLeaving(d);
      buzz(15);
      const name = top.name;
      window.setTimeout(() => {
        onDecide(top, d);
        if (live.current) live.current.textContent = `${name}: ${LABEL[d]}.`;
      }, reducedMotion() ? 0 : 260);
    },
    [top, leaving, onDecide],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft') commit('opruimen');
      else if (e.key === 'ArrowRight') commit('bewaren');
      else if (e.key === 'ArrowUp') commit('later');
      else if ((e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') && canUndo && onUndo) onUndo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commit, canUndo, onUndo]);

  if (!top) return null;

  const onDown = (e: React.PointerEvent) => {
    if (leaving) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setDrag({ x: 0, y: 0, active: true });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    const x = e.clientX - start.current.x;
    const y = Math.min(0, e.clientY - start.current.y);
    // Zachte tik zodra een richting "vastklikt".
    const intent = swipeIntent(x, y);
    if (intent && armed.current !== intent) buzz(8);
    armed.current = intent;
    setDrag({ x, y, active: true });
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    const intent = swipeIntent(drag.x, drag.y);
    if (intent) commit(intent);
    else setDrag({ x: 0, y: 0, active: false });
  };

  const w = typeof window !== 'undefined' ? window.innerWidth : 800;
  const fly = leaving === 'opruimen' ? { x: -w, y: 60 } : leaving === 'bewaren' ? { x: w, y: 60 } : leaving === 'later' ? { x: 0, y: -900 } : null;
  const x = fly?.x ?? drag.x;
  const y = fly?.y ?? drag.y;
  const strength = swipeStrength(x, y);
  const lead = leaving ?? leading(x, y);
  const tint = lead ? Math.max(strength[lead], leaving ? 1 : 0) : 0;
  const pull = Math.min(1, Math.max(strength.opruimen, strength.bewaren, strength.later));

  return (
    <div className="deck">
      <div className="deck__stage">
        {next && (
          <div className="deck__card deck__card--next" aria-hidden="true" style={{ transform: `translateY(${12 - pull * 12}px) scale(${0.94 + pull * 0.06})` }}>
            <FileCard file={next} />
          </div>
        )}
        <div
          key={top.id}
          className={`deck__card deck__card--top${drag.active ? ' is-drag' : ''}${leaving ? ' is-leaving' : ''}${lead ? ` lean-${lead}` : ''}`}
          style={{ transform: `translate(${x}px, ${y}px) rotate(${rotationFor(x)}deg)`, ['--tint' as string]: tint }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <FileCard file={top} />
          <span className="deck__wash" aria-hidden="true" />
          {lead && (
            <span className={`stamp stamp--${lead}`} style={{ opacity: leaving ? 1 : Math.min(1, tint * 1.4) }} aria-hidden="true">
              {LABEL[lead].toUpperCase()}
            </span>
          )}
        </div>
      </div>

      <div className="deck__actions" role="group" aria-label="Wat doe je met dit bestand?">
        <button className="act act--weg" onClick={() => commit('opruimen')} aria-keyshortcuts="ArrowLeft">
          <span className="act__ring">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </span>
          <span className="act__l">Weg</span>
        </button>
        <button className="act act--later" onClick={() => commit('later')} aria-keyshortcuts="ArrowUp">
          <span className="act__ring act__ring--s">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 8v4.5l3 2" /></svg>
          </span>
          <span className="act__l">Later</span>
        </button>
        <button className="act act--bewaar" onClick={() => commit('bewaren')} aria-keyshortcuts="ArrowRight">
          <span className="act__ring">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <span className="act__l">Bewaar</span>
        </button>
      </div>

      <div className="deck__foot">
        {onUndo && (
          <button className="undo" onClick={onUndo} disabled={!canUndo} aria-keyshortcuts="Z">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7L5 11l4 4M5 11h9a5 5 0 0 1 0 10h-2" /></svg>
            Ongedaan maken
          </button>
        )}
        <p className="deck__hint small muted">
          <span className="only-touch">Swipe: links weg, rechts bewaar, omhoog later.</span>
          <span className="only-pointer">Toetsen: ← weg · ↑ later · → bewaar · Z ongedaan maken</span>
        </p>
      </div>
      <p className="sr-only" aria-live="polite" ref={live} />
    </div>
  );
}
