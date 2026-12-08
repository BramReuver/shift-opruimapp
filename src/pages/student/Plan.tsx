import { Shell } from '../../components/Shell';
import { useStudent } from '../../state/student';
import { navigate } from '../../router';
import { CAMPAIGN, MOMENTS, momentDate, type MomentId } from '../../config/campaign';
import { downloadIcs, outlookUrl, type Reminder } from '../../services/calendar';
import { formatLongDate } from '../../domain/format';

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Scherm 5 — een vast moment kiezen (wanneer-dan-plan), met optionele herinnering. */
export function Plan() {
  const { state, dispatch } = useStudent();
  const moment = state.moment;
  const date = moment ? momentDate(moment) : null;
  const m = MOMENTS.find((x) => x.id === moment);
  const intention = m && m.when ? `Als ${m.when}, dan ruim ik ${CAMPAIGN.minutes} minuten op.` : null;

  const reminder: Reminder | null = date && intention
    ? { start: date, minutes: 15, title: 'Even terugschakelen: 3 minuten opruimen', description: intention, url: `${location.origin}${location.pathname}#/?bron=agenda` }
    : null;

  const pick = (id: MomentId) => {
    dispatch({ type: 'moment', moment: id });
    if (state.reminder) dispatch({ type: 'reminder', reminder: null });
  };

  return (
    <Shell>
      <section className="panel plan">
        <p className="eyebrow">Stap 5 van 5</p>
        <h1>Wanneer ruim je weer op?</h1>
        <p className="muted">Kies een vast moment. Dan hoef je er niet meer aan te denken.</p>

        <fieldset className="moments">
          <legend className="sr-only">Kies een moment</legend>
          {MOMENTS.map((x) => {
            const d = momentDate(x.id);
            return (
              <label key={x.id} className={`moment${moment === x.id ? ' is-on' : ''}`}>
                <input type="radio" name="moment" checked={moment === x.id} onChange={() => pick(x.id)} />
                <span className="moment__l">{x.label}</span>
                <span className="moment__d small muted">{d ? cap(formatLongDate(d)) : 'Ook goed'}</span>
              </label>
            );
          })}
        </fieldset>

        {intention && date && reminder && (
          <div className="intent rise">
            <p className="intent__s">{intention}</p>
            <div className="intent__btns">
              <button className="btn" onClick={() => { downloadIcs(reminder); dispatch({ type: 'reminder', reminder: { date: date.toISOString(), via: 'ics' } }); }}>
                Zet in mijn agenda
              </button>
              <a className="btn btn--ghost btn--sm" href={outlookUrl(reminder)} target="_blank" rel="noopener noreferrer" onClick={() => dispatch({ type: 'reminder', reminder: { date: date.toISOString(), via: 'outlook' } })}>
                Outlook-agenda <span aria-hidden="true">↗</span>
              </a>
            </div>
            {state.reminder && <p className="ok small" role="status">Herinnering gezet voor {formatLongDate(new Date(state.reminder.date))}, {date.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}.</p>}
          </div>
        )}

        <div className="panel__cta">
          <button className="btn btn--primary btn--big" disabled={!moment} onClick={() => { dispatch({ type: 'done' }); navigate('/klaar'); }}>
            Klaar
          </button>
          {!moment && <p className="small muted">Kies een moment (of ‘geen vast moment’).</p>}
        </div>
      </section>
    </Shell>
  );
}
