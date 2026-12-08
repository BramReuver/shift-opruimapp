import { useState, type ReactNode } from 'react';
import { RESEARCH_CODE } from '../../research/config';
import { ShiftGlyph } from '../../components/Brand';

const KEY = 'saxion-shift:research-unlocked';

/** Scheidt de onderzoeksomgeving van de studentomgeving. Let op: dit is geen beveiliging. */
export function Gate({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState(() => sessionStorage.getItem(KEY) === '1');
  const [code, setCode] = useState('');
  const [err, setErr] = useState(false);
  if (ok) return <>{children}</>;
  return (
    <div className="gate">
      <form
        className="gate__f"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim() === RESEARCH_CODE) {
            sessionStorage.setItem(KEY, '1');
            setOk(true);
          } else setErr(true);
        }}
      >
        <ShiftGlyph size={32} />
        <h1>Onderzoeksomgeving</h1>
        <p className="muted small">Voor het onderzoeksteam. Studenten gebruiken de gewone opruimomgeving.</p>
        <div className="field">
          <label htmlFor="code">Toegangscode</label>
          <input id="code" className="input" type="password" autoComplete="off" value={code} onChange={(e) => { setCode(e.target.value); setErr(false); }} aria-invalid={err} aria-describedby={err ? 'code-err' : undefined} />
          {err && <p id="code-err" className="err small">Onjuiste code.</p>}
        </div>
        <button className="btn btn--dark btn--block" type="submit">Openen</button>
        <a href="#/" className="small">Terug naar de studentomgeving</a>
      </form>
    </div>
  );
}
