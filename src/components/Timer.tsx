import { useEffect, useState } from 'react';

/** Optionele aftelklok. Niet dwingend: na 0 loopt hij door als "extra tijd". */
export function Timer({ startedAt, seconds, onToggle, enabled }: { startedAt: number | null; seconds: number; enabled: boolean; onToggle: (on: boolean) => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!enabled) return;
    const i = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(i);
  }, [enabled]);

  if (!enabled || !startedAt) {
    return (
      <button className="timer timer--off" onClick={() => onToggle(true)} aria-label="Start de 2-minutenklok">
        <ClockIcon /> <span>2 min-klok</span>
      </button>
    );
  }
  const left = seconds - Math.floor((now - startedAt) / 1000);
  const over = left < 0;
  const abs = Math.abs(left);
  const mm = Math.floor(abs / 60);
  const ss = String(abs % 60).padStart(2, '0');
  const pct = Math.max(0, Math.min(1, left / seconds));
  return (
    <div className={`timer${over ? ' timer--over' : ''}`} role="timer" aria-live="off">
      <span className="timer__bar" style={{ transform: `scaleX(${pct})` }} aria-hidden="true" />
      <ClockIcon />
      <span className="num timer__t" aria-label={over ? `${mm} minuten ${ss} seconden extra` : `${mm} minuten ${ss} seconden over`}>
        {over ? '+' : ''}
        {mm}:{ss}
      </span>
      <button className="timer__x" onClick={() => onToggle(false)} aria-label="Klok uitzetten">
        uit
      </button>
    </div>
  );
}

function ClockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 6v3.2l2 1.3M6 1.5h4" stroke="currentColor" strokeWidth="1.8" fill="none" />
    </svg>
  );
}
