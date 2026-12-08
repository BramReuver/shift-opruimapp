import { useMemo, useState } from 'react';
import { StudentShell } from '../../components/StudentShell';
import { CountUp } from '../../components/CountUp';
import { GearShifter } from '../../components/GearShifter';
import { useStudent, summarize } from '../../state/student';
import { bytesParts, formatBytes, formatInt, formatLongDate, plural } from '../../domain/format';
import { CAMPAIGN } from '../../config/campaign';
import { downloadIcs, googleUrl, outlookUrl, type Reminder } from '../../services/calendar';
import { navigate } from '../../router';

type Trigger = 'blok' | 'deadline' | 'maand' | 'eigen';
const TRIGGERS: { id: Trigger; when: string }[] = [
  { id: 'blok', when: 'het volgende blok klaar is' },
  { id: 'deadline', when: 'ik mijn laatste deadline heb ingeleverd' },
  { id: 'maand', when: 'het de eerste maandag van de maand is' },
  { id: 'eigen', when: 'het deze dag is' },
];

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const toDateInput = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function defaultDate(t: Trigger): Date {
  const d = new Date();
  if (t === 'blok' || t === 'deadline') {
    d.setDate(d.getDate() + CAMPAIGN.weeksPerBlock * 7 - (t === 'deadline' ? 7 : 0));
    // Naar de vrijdag van die week.
    d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7));
  } else if (t === 'maand') {
    d.setMonth(d.getMonth() + 1, 1);
    while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
  } else {
    d.setDate(d.getDate() + 14);
  }
  return d;
}

/** Fase 7 — resultaat, positieve feedback en een wanneer-dan-plan. */
export function ResultPage() {
  const { files, state, dispatch, reset } = useStudent();
  const s = summarize(files, state);
  const [trigger, setTrigger] = useState<Trigger>('blok');
  const [date, setDate] = useState(() => toDateInput(defaultDate('blok')));
  const [time, setTime] = useState('16:00');

  const deleted = [...s.simulated, ...s.selfReported, ...s.confirmed];
  const deletedBytes = s.size(deleted);
  const [n, unit] = bytesParts(deletedBytes || s.toCleanBytes);
  const realDeleted = s.selfReported.length + s.confirmed.length;

  const headline =
    s.toClean.length === 0
      ? 'Je hebt overzicht. Ook dat is terugschakelen.'
      : realDeleted > 0 && s.simulated.length === 0
        ? 'Netjes. Je OneDrive is echt lichter.'
        : deleted.length > 0
          ? 'Zo voelt terugschakelen.'
          : 'Je lijst staat klaar.';

  const start = useMemo(() => {
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm] = time.split(':').map(Number);
    return new Date(y, (m || 1) - 1, d || 1, hh || 16, mm || 0);
  }, [date, time]);
  const when = TRIGGERS.find((t) => t.id === trigger)!.when;
  const intention = `Als ${when}, dan ruim ik 2 minuten op.`;
  const appUrl = `${location.origin}${location.pathname}#/campagne?bron=agenda`;
  const reminder: Reminder = {
    start,
    minutes: 10,
    title: 'Even terugschakelen: 2 minuten opruimen',
    description: `${intention}${s.later.length ? `\nOp je lijst voor later: ${s.later.map((f) => f.name).join(', ')}.` : ''}`,
    url: appUrl,
  };
  const save = (via: 'ics' | 'outlook' | 'google') => {
    dispatch({ type: 'reminder', reminder: { date: start.toISOString(), label: when, intention, addedVia: via } });
    if (via === 'ics') downloadIcs(reminder);
  };
  const time0 = state.startedAt && state.completedAt ? Math.max(1, Math.round((state.completedAt - state.startedAt) / 1000)) : null;

  return (
    <StudentShell step="/resultaat">
      <div className="result">
        <section className="result__hero">
          <div className="wrap result__hero-in">
            <div>
              <p className="eyebrow eyebrow--inv">Klaar</p>
              <h1 className="result__h rise">{headline}</h1>
              <p className="result__big rise rise-1" aria-label={`${n} ${unit} ${deleted.length ? 'opgeruimd' : 'op je lijst'}`}>
                <span className="num">{n}</span>
                <span className="result__u">{unit}</span>
              </p>
              <p className="rise rise-2">
                {deleted.length
                  ? s.simulated.length === 0
                    ? 'opgeruimd'
                    : realDeleted
                      ? `opgeruimd, waarvan ${formatBytes(s.size([...s.selfReported, ...s.confirmed]))} echt in OneDrive`
                      : 'opgeruimd in de demo'
                  : 'op je opruimlijst'}
                {time0 && <> · in {time0 < 120 ? `${time0} seconden` : `${Math.round(time0 / 60)} minuten`}</>}
              </p>
            </div>
            <GearShifter gear={4} done={[1, 2, 3, 4]} size={170} dark />
          </div>
        </section>

        <div className="wrap">
          <dl className="tally">
            <div><dt>Bekeken</dt><dd className="num"><CountUp value={s.reviewed} /></dd><span className="small muted">van {s.total}</span></div>
            <div><dt>Gekozen om op te ruimen</dt><dd className="num"><CountUp value={s.toClean.length} /></dd><span className="small muted">{formatBytes(s.toCleanBytes)}</span></div>
            <div><dt>Bewaard</dt><dd className="num"><CountUp value={s.kept.length} /></dd><span className="small muted">bewust gekozen</span></div>
            <div><dt>Voor later</dt><dd className="num"><CountUp value={s.later.length} /></dd><span className="small muted">komt terug</span></div>
          </dl>

          <section className="ledger" aria-labelledby="ledger-h">
            <h2 id="ledger-h" className="eyebrow">Verwijderd — eerlijk uitgesplitst</h2>
            <table>
              <tbody>
                <tr>
                  <th scope="row"><span className="tag tag--sim"><span>Demo</span></span> Gesimuleerd</th>
                  <td className="num">{formatInt(s.simulated.length)}</td>
                  <td className="num">{formatBytes(s.size(s.simulated))}</td>
                </tr>
                <tr>
                  <th scope="row"><span className="tag">Zelf</span> Zelf verwijderd in OneDrive</th>
                  <td className="num">{formatInt(s.selfReported.length)}</td>
                  <td className="num">{formatBytes(s.size(s.selfReported))}</td>
                </tr>
                <tr>
                  <th scope="row"><span className="tag">Graph</span> Technisch bevestigd</th>
                  <td className="num">{formatInt(s.confirmed.length)}</td>
                  <td className="muted small">vereist Microsoft-koppeling</td>
                </tr>
              </tbody>
            </table>
            {s.toClean.length > deleted.length && (
              <p className="small">
                {plural(s.toClean.length - deleted.length, 'bestand staat', 'bestanden staan')} nog op je lijst. <a href="#/overzicht">Terug naar je overzicht</a>
              </p>
            )}
          </section>

          <section className="plan" aria-labelledby="plan-h">
            <div className="plan__l">
              <p className="eyebrow">Volgende keer</p>
              <h2 id="plan-h">Kies je eigen moment.</h2>
              <p className="muted">Wie vooraf bepaalt <em>wanneer</em>, doet het ook vaker. Eén afspraak met jezelf, twee minuten.</p>
            </div>
            <div className="plan__r">
              <fieldset className="plan__opts">
                <legend className="sr-only">Wanneer ruim je weer op?</legend>
                {TRIGGERS.map((t) => (
                  <label key={t.id} className={`plan__opt${trigger === t.id ? ' is-on' : ''}`}>
                    <input type="radio" name="trigger" checked={trigger === t.id} onChange={() => { setTrigger(t.id); setDate(toDateInput(defaultDate(t.id))); }} />
                    <span>Als {t.when}</span>
                  </label>
                ))}
              </fieldset>
              <div className="plan__when">
                <div className="field">
                  <label htmlFor="pd">Datum</label>
                  <input id="pd" className="input" type="date" value={date} min={toDateInput(new Date())} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="pt">Tijd</label>
                  <input id="pt" className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                </div>
              </div>
              <p className="plan__sentence">
                <span className="mark">{intention}</span>
                <span className="small muted"> {cap(formatLongDate(start))}, {time}</span>
              </p>
              <div className="plan__btns">
                <button className="btn btn--primary" onClick={() => save('ics')}>Zet in mijn agenda <span className="muted-on">(.ics)</span></button>
                <a className="btn btn--sm" href={outlookUrl(reminder)} target="_blank" rel="noopener noreferrer" onClick={() => save('outlook')}>Outlook <span aria-hidden="true">↗</span></a>
                <a className="btn btn--sm" href={googleUrl(reminder)} target="_blank" rel="noopener noreferrer" onClick={() => save('google')}>Google <span aria-hidden="true">↗</span></a>
              </div>
              {state.reminder && (
                <p className="plan__ok rise" role="status">
                  <strong>Gepland.</strong> {cap(formatLongDate(new Date(state.reminder.date)))} om {new Date(state.reminder.date).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}. Tot dan!
                </p>
              )}
            </div>
          </section>

          <div className="result__foot">
            <p className="small muted">Aan het eind van elk blok krijg je in Brightspace weer een seintje. Wil je dat niet? Klik dan op ‘Niet nu’.</p>
            <button className="btn btn--ghost btn--sm" onClick={() => { reset(); navigate('/'); }}>Demo opnieuw beginnen</button>
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
