import { LIKERT } from '../research/config';

export function Likert({ name, question, value, onChange }: { name: string; question: string; value?: number; onChange: (v: number) => void }) {
  return (
    <fieldset className="likert">
      <legend>{question}</legend>
      <div className="likert__scale">
        {Array.from({ length: LIKERT }, (_, i) => i + 1).map((v) => (
          <label key={v} className={value === v ? 'is-on' : ''}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            <span className="num">{v}</span>
          </label>
        ))}
      </div>
      <div className="likert__ends small muted" aria-hidden="true">
        <span>helemaal oneens</span>
        <span>helemaal eens</span>
      </div>
    </fieldset>
  );
}
