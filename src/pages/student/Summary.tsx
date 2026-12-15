import { Shell } from '../../components/Shell';
import { CountUp } from '../../components/CountUp';
import { useLive } from '../../state/live';
import { useStudent } from '../../state/student';
import { navigate } from '../../router';
import { tally } from '../../domain/deck';
import { bytesParts, formatBytes } from '../../domain/format';
import { CAMPAIGN } from '../../config/campaign';

/** Scherm 3 — wat heb je gekozen, en één duidelijke volgende stap. */
export function Summary() {
  const { files, state, dispatch } = useStudent();
  const live = useLive();
  const graph = live.mode === 'graph';
  const isLocal = live.mode === 'local';
  const where = isLocal ? 'van je computer' : 'in OneDrive';
  const t = tally(files, state.deck.decisions);
  const later = files.filter((f) => state.deck.decisions[f.id] === 'later').map((f) => f.id);
  const [n, unit] = bytesParts(t.wegBytes);

  if (t.reviewed === 0) {
    return (
      <Shell>
        <section className="panel">
          <h1>Nog niets gekozen.</h1>
          <a className="btn btn--primary" href="#/">Naar start</a>
        </section>
      </Shell>
    );
  }

  return (
    <Shell>
      <section className="panel summary">
        <p className="eyebrow">Klaar met swipen</p>
        <h1>{t.weg > 0 ? 'Mooi! Dit is je opruimlijst.' : 'Klaar! Alles mag blijven.'}</h1>

        <ul className="tally3" aria-label="Je keuzes">
          <li className="tally3__i tally3__i--weg"><span className="num"><CountUp value={t.weg} /></span><span>weg</span></li>
          <li className="tally3__i tally3__i--bewaar"><span className="num"><CountUp value={t.bewaar} /></span><span>bewaard</span></li>
          <li className="tally3__i tally3__i--later"><span className="num"><CountUp value={t.later} /></span><span>later</span></li>
        </ul>

        {t.weg > 0 && (
          <div className="freed">
            <p className="freed__big"><span className="num">{n}</span> <span className="freed__u">{unit}</span></p>
            <p className="muted">kun je vrijmaken, zodra je ze {where} verwijdert.</p>
            <p className="placeholder small" title="Nog geen onderbouwde bron: dit getal blijft een placeholder.">
              Energie: <strong>{CAMPAIGN.energyPlaceholder}</strong> <span>(bron volgt)</span>
            </p>
          </div>
        )}

        <div className="panel__cta">
          {t.weg > 0 && isLocal && live.localCanDelete ? (
            <>
              <button className="btn btn--primary btn--big" onClick={() => navigate('/bevestigen')}>Verwijder nu van je computer</button>
              <button className="linkbtn" onClick={() => navigate('/opruimen')}>Liever zelf verwijderen</button>
            </>
          ) : t.weg > 0 && isLocal ? (
            <button className="btn btn--primary btn--big" onClick={() => navigate('/opruimen')}>Bekijk je opruimlijst</button>
          ) : t.weg > 0 && graph ? (
            <>
              <button className="btn btn--primary btn--big" onClick={() => navigate('/bevestigen')}>Verwijder nu in OneDrive</button>
              <button className="linkbtn" onClick={() => navigate('/opruimen')}>Liever zelf verwijderen in OneDrive</button>
            </>
          ) : t.weg > 0 ? (
            <button className="btn btn--primary btn--big" onClick={() => navigate('/opruimen')}>Verwijder nu in OneDrive</button>
          ) : (
            <button className="btn btn--primary btn--big" onClick={() => navigate('/plannen')}>Verder</button>
          )}
          {later.length > 0 && (
            <button className="btn btn--ghost" onClick={() => { dispatch({ type: 'reopen', ids: later }); navigate('/swipen'); }}>
              Later-stapel nu bekijken ({later.length})
            </button>
          )}
        </div>
        {(graph || (isLocal && live.localCanDelete)) && <p className="small muted">Nog niets verwijderd: in de volgende stap zie je de hele lijst en bevestig je zelf.</p>}
        {isLocal && !live.localCanDelete && t.weg > 0 && <p className="small muted">In deze browser verwijdert de app niets. In de volgende stap krijg je de lijst, zodat je het zelf doet.</p>}
        {isLocal && live.truncated && <p className="small muted">Let op: alleen de {live.files.length} oudste bestanden uit je map zijn geladen.</p>}
        {graph && live.truncated && <p className="small muted">Let op: alleen de eerste {live.limit} bestanden zijn geladen.</p>}
        {t.weg > 0 && <p className="small muted">Totaal gekozen: {formatBytes(t.wegBytes)} in {t.weg} {t.weg === 1 ? 'bestand' : 'bestanden'}.</p>}
      </section>
    </Shell>
  );
}
