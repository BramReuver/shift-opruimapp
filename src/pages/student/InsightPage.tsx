import { StudentShell } from '../../components/StudentShell';
import { InsightPanel } from '../../components/Insight';
import { useStudent } from '../../state/student';
import { navigate } from '../../router';

/** Fase 3 — persoonlijk inzicht (voorbeeldgegevens). */
export function InsightPage() {
  const { files, state, dispatch, loading } = useStudent();

  const go = () => {
    dispatch({ type: 'start' });
    // De klok start pas als het opruimen echt begint.
    if (state.timer.enabled && !Object.keys(state.decisions).length) dispatch({ type: 'timer', enabled: true });
    navigate('/schakelen');
  };

  return (
    <StudentShell step="/inzicht">
      <div className="wrap page">
        <header className="page__head">
          <h1>Dit staat er in je OneDrive.</h1>
          <p className="demo-note">
            <span className="tag tag--sim"><span>Voorbeeldgegevens</span></span>
            <span className="small">Deze cijfers zijn fictief. In de echte versie ziet alleen jij jouw eigen overzicht.</span>
          </p>
        </header>
        {loading ? <p>Even laden…</p> : <InsightPanel files={files} />}

        <div className="go">
          <label className="check">
            <input type="checkbox" checked={state.timer.enabled} onChange={(e) => dispatch({ type: 'timer', enabled: e.target.checked })} />
            <span>Zet de 2-minutenklok aan <span className="muted">(optioneel)</span></span>
          </label>
          <button className="btn btn--primary" onClick={go}>
            Schakel naar de 1 <span className="arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </StudentShell>
  );
}
