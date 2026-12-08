import { useMemo, useState } from 'react';
import type { ClassifiedFile } from '../domain/types';
import { SAMPLE_ACCOUNT } from '../data/sampleFiles';
import { bytesParts, formatBytes, formatInt } from '../domain/format';
import { GEARS } from '../config/gears';
import { CountUp } from './CountUp';

export function useInsight(files: ClassifiedFile[]) {
  return useMemo(() => {
    const potential = files.filter((f) => f.suggestion !== 'bewaren');
    const perGear = GEARS.map((g) => {
      const list = files.filter((f) => f.gear === g.id);
      return { ...g, count: list.length, bytes: list.filter((f) => f.suggestion !== 'bewaren').reduce((t, f) => t + f.sizeBytes, 0) };
    });
    return { potentialBytes: potential.reduce((t, f) => t + f.sizeBytes, 0), perGear, candidates: files.length };
  }, [files]);
}

/** Verdeling per versnelling als één gestapelde balk + leesbare legenda. */
export function GearBar({ perGear }: { perGear: ReturnType<typeof useInsight>['perGear'] }) {
  const total = perGear.reduce((t, g) => t + g.bytes, 0) || 1;
  return (
    <figure className="gearbar">
      <div className="gearbar__bar" aria-hidden="true">
        {perGear.map((g) => (
          <span key={g.id} className={`gearbar__seg gearbar__seg--${g.id}`} style={{ flexGrow: Math.max(g.bytes / total, 0.02) }} />
        ))}
      </div>
      <figcaption>
        <ol className="gearbar__legend">
          {perGear.map((g) => (
            <li key={g.id}>
              <span className={`gearbar__key gearbar__seg--${g.id}`} aria-hidden="true" />
              <span className="gearbar__g num">{g.id}</span>
              <span className="gearbar__name">{g.name}</span>
              <span className="gearbar__v num">{g.count} · {formatBytes(g.bytes)}</span>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}

interface Props {
  files: ClassifiedFile[];
  /** 'standard' = studentroute; 'number' = A1 Het getal; 'guess' = A2 Raad eerst. */
  mode?: 'standard' | 'number' | 'guess';
  onGuess?: (guess: number) => void;
}

export function InsightPanel({ files, mode = 'standard', onGuess }: Props) {
  const ins = useInsight(files);
  const A = SAMPLE_ACCOUNT;
  const [guess, setGuess] = useState(30);
  const [revealed, setRevealed] = useState(mode !== 'guess');
  const realPct = Math.round((A.notOpenedYear / A.totalFiles) * 100);
  const [pNum, pUnit] = bytesParts(ins.potentialBytes);

  if (!revealed) {
    return (
      <section className="guess" aria-labelledby="guess-h">
        <p className="eyebrow">Eerst even raden</p>
        <h2 id="guess-h" className="guess__q">Welk deel van je bestanden heb je al meer dan een jaar niet geopend?</h2>
        <div className="guess__val num" aria-hidden="true">{guess}%</div>
        <label className="sr-only" htmlFor="guess-r">Jouw schatting in procenten</label>
        <input id="guess-r" className="range" type="range" min={0} max={100} step={1} value={guess} onChange={(e) => setGuess(+e.target.value)} aria-valuetext={`${guess} procent`} />
        <div className="guess__scale small muted" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
        <button className="btn btn--primary" onClick={() => { setRevealed(true); onGuess?.(guess); }}>Laat zien</button>
      </section>
    );
  }

  return (
    <div className={`insight insight--${mode}`}>
      {mode === 'guess' && (
        <p className="insight__guess rise" role="status">
          Jij gokte <strong className="num">{guess}%</strong>. Het is <strong className="mark num">{realPct}%</strong>.
          {Math.abs(guess - realPct) <= 5 ? ' Goed ingeschat!' : guess < realPct ? ' Meer dan je dacht.' : ' Valt mee, toch?'}
        </p>
      )}

      {mode === 'number' ? (
        <div className="bignum rise">
          <span className="bignum__n num"><CountUp value={A.notOpenedYear} format={(n) => formatInt(Math.round(n))} /></span>
          <p className="bignum__l">bestanden in je OneDrive heb je al meer dan een jaar niet geopend.</p>
        </div>
      ) : (
        <div className="bignum rise">
          <p className="eyebrow">Je kunt vrijmaken, tot</p>
          <span className="bignum__n num">
            {pNum}
            <span className="bignum__u">{pUnit}</span>
          </span>
          <p className="bignum__l">in {ins.candidates} bestanden die we voor je hebben uitgelicht.</p>
        </div>
      )}

      <dl className="facts rise rise-2">
        <div><dt>In gebruik</dt><dd className="num">{formatBytes(A.totalBytes)}</dd><span className="small muted">{formatInt(A.totalFiles)} bestanden</span></div>
        <div><dt>Ruim een jaar niet geopend</dt><dd className="num">{formatInt(A.notOpenedYear)}</dd><span className="small muted">{realPct}% van alles</span></div>
        <div><dt>Oude downloads</dt><dd className="num">{formatInt(A.oldDownloads)}</dd><span className="small muted">ouder dan 3 maanden</span></div>
        <div><dt>Dubbel of oude versie</dt><dd className="num">{formatInt(A.duplicatesOrVersions)}</dd><span className="small muted">er bestaat een nieuwere</span></div>
      </dl>

      <section className="rise rise-3" aria-labelledby="gb-h">
        <h2 id="gb-h" className="eyebrow insight__sub">Wat we uitlichten, per versnelling</h2>
        <GearBar perGear={ins.perGear} />
      </section>
    </div>
  );
}
