import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClassifiedFile, Decision } from '../domain/types';
import { FileSheet } from './FileSheet';

/**
 * Eén bestand tegelijk. Mobiel: vegen (links = opruimen, rechts = bewaren, omhoog = later).
 * Laptop: knoppen of pijltjestoetsen. Elke keuze is direct terug te draaien.
 */
interface Props {
  files: ClassifiedFile[];
  onDecide: (file: ClassifiedFile, d: Decision) => void;
  onUndo?: () => void;
  canUndo?: boolean;
  remainingLabel?: string;
}

const X_T = 96;
const Y_T = 90;

export function SwipeDeck({ files, onDecide, onUndo, canUndo, remainingLabel }: Props) {
  const top = files[0];
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [leaving, setLeaving] = useState<Decision | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const live = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    setDrag({ x: 0, y: 0, active: false });
    setLeaving(null);
  }, [top?.id]);

  const commit = useCallback(
    (d: Decision) => {
      if (!top || leaving) return;
      setLeaving(d);
      const name = top.name;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(() => {
        onDecide(top, d);
        if (live.current) live.current.textContent = `${name}: ${d === 'opruimen' ? 'opruimen' : d === 'bewaren' ? 'bewaren' : 'later beoordelen'}.`;
      }, reduced ? 0 : 240);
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
      else if ((e.key === 'z' || e.key === 'Backspace') && canUndo && onUndo) onUndo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commit, canUndo, onUndo]);

  if (!top) return null;

  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ x: 0, y: 0, active: true });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    setDrag({ x: e.clientX - start.current.x, y: Math.min(0, e.clientY - start.current.y), active: true });
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    const { x, y } = drag;
    if (x < -X_T) commit('opruimen');
    else if (x > X_T) commit('bewaren');
    else if (y < -Y_T && Math.abs(x) < X_T) commit('later');
    else setDrag({ x: 0, y: 0, active: false });
  };

  const fly = leaving === 'opruimen' ? { x: -520, y: 40 } : leaving === 'bewaren' ? { x: 520, y: 40 } : leaving === 'later' ? { x: 0, y: -420 } : null;
  const x = fly?.x ?? drag.x;
  const y = fly?.y ?? drag.y;
  const rot = x / 22;
  const pLeft = Math.min(1, Math.max(0, -x / X_T));
  const pRight = Math.min(1, Math.max(0, x / X_T));
  const pUp = Math.min(1, Math.max(0, -y / Y_T)) * (1 - Math.max(pLeft, pRight));

  return (
    <div className="deck">
      <div className="deck__stack" data-count={Math.min(files.length - 1, 2)}>
        <div
          className={`deck__top${drag.active ? ' is-drag' : ''}${leaving ? ' is-leaving' : ''}`}
          style={{ transform: `translate(${x}px, ${y}px) rotate(${rot}deg)`, opacity: leaving ? 0 : 1 }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          key={top.id}
        >
          <span className="stamp stamp--clean" style={{ opacity: leaving === 'opruimen' ? 1 : pLeft }} aria-hidden="true">Opruimen</span>
          <span className="stamp stamp--keep" style={{ opacity: leaving === 'bewaren' ? 1 : pRight }} aria-hidden="true">Bewaren</span>
          <span className="stamp stamp--later" style={{ opacity: leaving === 'later' ? 1 : pUp }} aria-hidden="true">Later</span>
          <FileSheet file={top} />
        </div>
      </div>

      <p className="deck__hint small muted">
        <span className="only-touch">Veeg naar links om op te ruimen, naar rechts om te bewaren, omhoog voor later.</span>
        <span className="only-pointer">Tip: gebruik ← ↑ → op je toetsenbord.</span>
        {remainingLabel && <span className="deck__remaining"> {remainingLabel}</span>}
      </p>

      <div className="deck__actions" role="group" aria-label="Kies wat je met dit bestand doet">
        <button className="choice choice--clean" onClick={() => commit('opruimen')}>
          <kbd aria-hidden="true">←</kbd>
          <span>Opruimen</span>
        </button>
        <button className="choice choice--later" onClick={() => commit('later')}>
          <kbd aria-hidden="true">↑</kbd>
          <span>Later</span>
        </button>
        <button className="choice choice--keep" onClick={() => commit('bewaren')}>
          <kbd aria-hidden="true">→</kbd>
          <span>Bewaren</span>
        </button>
      </div>
      {onUndo && (
        <button className="btn btn--ghost btn--sm deck__undo" onClick={onUndo} disabled={!canUndo}>
          Vorige keuze terugdraaien
        </button>
      )}
      <p className="sr-only" aria-live="polite" ref={live} />
    </div>
  );
}
