import { useRef, useState } from 'react';
import { ResearchShell } from './ResearchShell';
import { Dialog } from '../../components/Dialog';
import { VARIANTS } from '../../research/config';
import { balancedVariant, nextParticipantCode, noticeOrderFor, uid } from '../../research/assign';
import { clearSessions, importSessions, loadSessions, upsertSession, useSessions, saveSessions } from '../../research/store';
import { simulateSessions } from '../../research/simulate';
import type { Session, VariantId } from '../../research/types';
import { NOTICES } from '../../research/config';
import { navigate } from '../../router';
import { downloadText, toCsv } from '../../services/download';
import { sessionRows } from '../../research/metrics';

const STATUS_CLASS: Record<Session['status'], string> = { gepland: '', bezig: 'st--busy', afgerond: 'st--ok', afgebroken: 'st--stop' };

export function ResearchHome() {
  const sessions = useSessions('real');
  const sim = useSessions('simulated');
  const [variant, setVariant] = useState<VariantId | 'auto'>('auto');
  const [parts, setParts] = useState({ task: true, survey: true, notices: true });
  const [code, setCode] = useState('');
  const [wipe, setWipe] = useState(false);
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const create = (startNow: boolean) => {
    const all = loadSessions('real');
    const s: Session = {
      id: uid(),
      participant: code.trim() || nextParticipantCode(all),
      origin: 'real',
      createdAt: new Date().toISOString(),
      variant: variant === 'auto' ? balancedVariant(all, VARIANTS.map((v) => v.id)) : variant,
      noticeOrder: noticeOrderFor(all.length),
      parts,
      status: 'gepland',
      step: 'start',
      ratings: [],
    };
    upsertSession(s);
    setCode('');
    if (startNow) navigate(`/onderzoek/sessie?id=${s.id}`);
    else setMsg(`${s.participant} aangemaakt (${s.variant}).`);
  };

  const exportJson = () => {
    downloadText(JSON.stringify({ kind: 'shift-research-export', exportedAt: new Date().toISOString(), sessions }, null, 2), `shift-onderzoek-echt-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
  };

  const onImport = async (f?: File) => {
    if (!f) return;
    try {
      const r = importSessions(await f.text());
      setMsg(`${r.added} sessies geïmporteerd, ${r.skipped} overgeslagen.`);
    } catch (e) {
      setMsg(`Import mislukt: ${(e as Error).message}`);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <ResearchShell title="Sessies">
      <div className="rgrid">
        <section className="rpanel" aria-labelledby="new-h">
          <h2 id="new-h">Nieuwe deelnemer</h2>
          <div className="field">
            <label htmlFor="pc">Deelnemerscode</label>
            <input id="pc" className="input" placeholder={nextParticipantCode(sessions)} value={code} onChange={(e) => setCode(e.target.value)} />
            <p className="small muted">Gebruik een code, nooit een naam of studentnummer.</p>
          </div>
          <div className="field">
            <label htmlFor="pv">Variant prototype A</label>
            <select id="pv" className="input" value={variant} onChange={(e) => setVariant(e.target.value as VariantId | 'auto')}>
              <option value="auto">Automatisch (gebalanceerd)</option>
              {VARIANTS.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>
          <fieldset className="field">
            <legend>Onderdelen</legend>
            <label className="check"><input type="checkbox" checked={parts.task} onChange={(e) => setParts({ ...parts, task: e.target.checked })} /> <span>Opruimtaak (variant A)</span></label>
            <label className="check"><input type="checkbox" checked={parts.survey} onChange={(e) => setParts({ ...parts, survey: e.target.checked })} /> <span>Vragen: vrijwilligheid &amp; bereidheid</span></label>
            <label className="check"><input type="checkbox" checked={parts.notices} onChange={(e) => setParts({ ...parts, notices: e.target.checked })} /> <span>Vier meldingen beoordelen (wisselende volgorde)</span></label>
          </fieldset>
          <div className="rrow-btns">
            <button className="btn btn--dark" onClick={() => create(true)} disabled={!parts.task && !parts.notices && !parts.survey}>Maak aan en start</button>
            <button className="btn btn--sm" onClick={() => create(false)} disabled={!parts.task && !parts.notices && !parts.survey}>Alleen aanmaken</button>
          </div>
          {msg && <p className="small" role="status">{msg}</p>}
        </section>

        <section className="rpanel rpanel--wide" aria-labelledby="list-h">
          <div className="rpanel__h">
            <h2 id="list-h">Echte testsessies <span className="muted num">({sessions.length})</span></h2>
            <a className="btn btn--sm" href="#/onderzoek/dashboard">Dashboard →</a>
          </div>
          {sessions.length === 0 ? (
            <p className="muted">Nog geen sessies. Maak links een deelnemer aan.</p>
          ) : (
            <div className="tablewrap">
              <table className="rtable">
                <thead><tr><th>Code</th><th>Variant</th><th>Volgorde meldingen</th><th>Status</th><th>Stap</th><th><span className="sr-only">Acties</span></th></tr></thead>
                <tbody>
                  {[...sessions].reverse().map((s) => (
                    <tr key={s.id}>
                      <td><strong>{s.participant}</strong></td>
                      <td>{s.variant}</td>
                      <td className="small">{s.parts.notices ? s.noticeOrder.map((n) => NOTICES[n].name).join(' → ') : '—'}</td>
                      <td><span className={`st ${STATUS_CLASS[s.status]}`}>{s.status}</span></td>
                      <td className="small">{s.step}</td>
                      <td className="rtable__a">
                        {s.status !== 'afgerond' && s.status !== 'afgebroken' && <a className="btn btn--sm" href={`#/onderzoek/sessie?id=${s.id}`}>{s.status === 'gepland' ? 'Start' : 'Hervat'}</a>}
                        <button className="linkbtn small" onClick={() => { if (confirm(`Sessie ${s.participant} verwijderen?`)) saveSessions('real', sessions.filter((x) => x.id !== s.id)); }}>verwijder</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rpanel" aria-labelledby="data-h">
          <h2 id="data-h">Gegevens</h2>
          <p className="small muted">Alles staat alleen in deze browser. Exporteer na elke testdag en voeg exports van meerdere apparaten samen via importeren.</p>
          <div className="rrow-btns">
            <button className="btn btn--sm" onClick={exportJson} disabled={!sessions.length}>Back-up (JSON)</button>
            <button className="btn btn--sm" onClick={() => downloadText(toCsv(sessionRows(sessions)), `shift-onderzoek-echt-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8')} disabled={!sessions.length}>Export CSV / Excel</button>
            <button className="btn btn--sm" onClick={() => fileRef.current?.click()}>Importeer JSON</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
          </div>
          <hr className="hair" />
          <h3 className="small">Gesimuleerde demo-dataset</h3>
          <p className="small muted">Apart opgeslagen. Wordt nooit met echte data samengevoegd of geëxporteerd als echt.</p>
          <div className="rrow-btns">
            {sim.length ? (
              <>
                <a className="btn btn--sm" href="#/onderzoek/dashboard?data=sim">Bekijk ({sim.length})</a>
                <button className="linkbtn small" onClick={() => clearSessions('simulated')}>verwijder simulatie</button>
              </>
            ) : (
              <button className="btn btn--sm" onClick={() => { saveSessions('simulated', simulateSessions(40)); navigate('/onderzoek/dashboard?data=sim'); }}>Genereer 40 gesimuleerde sessies</button>
            )}
          </div>
          <hr className="hair" />
          <button className="linkbtn small err" onClick={() => setWipe(true)} disabled={!sessions.length}>Alle echte testdata wissen…</button>
        </section>
      </div>

      <Dialog open={wipe} onClose={() => setWipe(false)} title="Echte testdata wissen?">
        <p>Dit verwijdert {sessions.length} sessies uit deze browser. Maak eerst een back-up als je de data nog nodig hebt.</p>
        <div className="dialog__actions">
          <button className="btn btn--ghost" onClick={() => setWipe(false)}>Annuleren</button>
          <button className="btn btn--dark" onClick={() => { clearSessions('real'); setWipe(false); }}>Definitief wissen</button>
        </div>
      </Dialog>
    </ResearchShell>
  );
}
