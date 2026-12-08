import { useEffect, useLayoutEffect, useRef } from 'react';
import type { GearId } from '../domain/types';

/**
 * Versnellingspook als voortgangsindicator. De knop beweegt via het H-patroon
 * (eerst naar neutraal, dan opzij, dan naar de versnelling) — net als een echte pook.
 */
const POS: Record<GearId | 0, [number, number]> = {
  0: [60, 60],
  1: [24, 16],
  2: [24, 104],
  3: [96, 16],
  4: [96, 104],
};

interface Props {
  gear: GearId | 0;
  done?: GearId[];
  size?: number;
  label?: string;
  dark?: boolean;
}

export function GearShifter({ gear, done = [], size = 160, label, dark = false }: Props) {
  const knob = useRef<SVGGElement>(null);
  const prev = useRef<GearId | 0>(gear);

  useLayoutEffect(() => {
    const el = knob.current;
    if (el && prev.current === gear) {
      const [x, y] = POS[gear];
      el.style.transform = `translate(${x}px, ${y}px)`;
    }
  }, [gear]);

  useEffect(() => {
    const el = knob.current;
    const from = prev.current;
    prev.current = gear;
    if (!el || from === gear) return;
    const [fx, fy] = POS[from];
    const [tx, ty] = POS[gear];
    const t = (x: number, y: number) => `translate(${x}px, ${y}px)`;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.style.transform = t(tx, ty);
    if (reduced || typeof el.animate !== 'function') return;
    el.animate(
      [
        { transform: t(fx, fy), offset: 0 },
        { transform: t(fx, 60), offset: 0.3 },
        { transform: t(tx, 60), offset: 0.65 },
        { transform: t(tx, ty), offset: 1 },
      ],
      { duration: 900, easing: 'cubic-bezier(0.65, 0, 0.25, 1)' },
    );
  }, [gear]);

  const gate = dark ? 'var(--paper)' : 'var(--ink)';
  return (
    <figure className="shifter" style={{ width: size }} aria-label={label ?? (gear ? `Versnelling ${gear} van 4` : 'Neutraal')} role="img">
      <svg viewBox="-6 -4 132 128" width={size} height={size} aria-hidden="true">
        <path d="M24 16V104M96 16V104M24 60H96" stroke={gate} strokeWidth="9" strokeLinecap="square" fill="none" opacity="0.14" />
        <path d="M24 16V104M96 16V104M24 60H96" stroke={gate} strokeWidth="2" strokeLinecap="square" fill="none" />
        {([1, 2, 3, 4] as GearId[]).map((g) => {
          const [x, y] = POS[g];
          const isDone = done.includes(g);
          const ly = y < 60 ? y - 2 : y + 2;
          return (
            <g key={g}>
              <circle cx={x} cy={y} r="3" fill={gate} />
              <text
                x={x < 60 ? x - 19 : x + 19}
                y={ly}
                textAnchor={x < 60 ? 'end' : 'start'}
                dominantBaseline="middle"
                fontSize="13"
                fontWeight="700"
                fill={gate}
                opacity={isDone || g === gear ? 1 : 0.45}
              >
                {isDone && g !== gear ? '✓' : g}
              </text>
            </g>
          );
        })}
        <g ref={knob} className="shifter__knob">
          <circle r="13" fill="var(--yellow)" stroke={dark ? 'var(--yellow)' : 'var(--ink)'} strokeWidth="2.5" />
          <circle r="4" fill="var(--ink)" />
        </g>
      </svg>
    </figure>
  );
}
