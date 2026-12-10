import { useEffect, useState } from 'react';
import { Shell } from '../../components/Shell';
import { navigate } from '../../router';
import { useLive } from '../../state/live';
import { LIVE } from '../../services/graph/config';
import type { FolderInfo } from '../../services/graphSource';
import { sclear } from '../../services/storage';
import { useStudent } from '../../state/student';

/**
 * "Gebruik mijn eigen OneDrive": rechten uitleggen → inloggen → map kiezen → laden → swipen.
 * De testmap staat standaard aan; de hele OneDrive vraagt een bewuste keuze.
 */
export function Connect() {
  const live = useLive();
  const { reset } = useStudent();
  const [folders, setFolders] = useState<FolderInfo[] | null>(null);
  const [folderErr, setFolderErr] = useState<string | null>(null);
  const [testMode, setTestMode] = useState(live.scope?.kind !== 'all');
  const [pick, setPick] = useState<string>(live.scope?.kind === 'folder' ? live.scope.id : '');
  const [allOk, setAllOk] = useState(false);
  const [limit, setLimit] = useState(live.limit);

  const [queued, setQueued] = useState(false);
  const signedIn = Boolean(live.account);

  // Laden pas nadat de gekozen map is opgeslagen; daarna meteen door naar de kaartstapel.
  useEffect(() => {
    if (!queued || !live.scope) return;
    setQueued(false);
    void live.load().then((ok) => ok && navigate('/swipen'));
  }, [queued, live]);

  const findFolders = async () => {
    setFolderErr(null);
    setFolders(null);
    try {
      const f = await live.folders();
      setFolders(f);
      if (!pick) {
        const t = f.find((x) => x.name.toLowerCase() === LIVE.testFolderName.toLowerCase());
        if (t) setPick(t.id);
      }
    } catch {
      setFolderErr('Je mappen konden niet worden opgehaald. Controleer je verbinding en probeer het opnieuw.');
    }
  };

  useEffect(() => {
    if (signedIn && !folders) void findFolders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  if (!live.configured) {
    return (
      <Shell>
        <section className="panel">
          <h1>Eigen OneDrive is niet ingesteld.</h1>
          <p>In deze versie ontbreekt een client-id voor Microsoft. De demo met voorbeeldbestanden werkt gewoon.</p>
          <a className="btn btn--primary" href="#/">Naar de demo</a>
        </section>
      </Shell>
    );
  }

  const chosen = folders?.find((f) => f.id === pick);
  const canLoad = testMode ? Boolean(chosen) : allOk;
  const loading = live.phase === 'loading';

  const start = () => {
    live.setLimit(limit);
    live.setScope(testMode && chosen ? { kind: 'folder', id: chosen.id, name: chosen.name } : { kind: 'all' });
    // Nieuwe lijst = nieuwe keuzes: oude markeringen uit deze sessie weg (de demo-voortgang blijft staan).
    if (live.mode === 'graph') reset();
    else sclear('flow-live');
  };

  return (
    <Shell>
      <section className="panel connect">
        <p className="eyebrow">Eigen OneDrive</p>
        <h1>Swipe door je eigen bestanden.</h1>

        <ol className="steps" aria-label="Stappen">
          <li className={signedIn ? 'is-done' : 'is-on'}>Inloggen</li>
          <li className={signedIn && !loading ? 'is-on' : loading ? 'is-done' : ''}>Map kiezen</li>
          <li className={loading ? 'is-on' : ''}>Laden</li>
        </ol>

        {!signedIn && (
          <>
            <div className="rights">
              <h2>Wat de app vraagt, en waarom</h2>
              <ul>
                <li><strong>Je naam</strong> (User.Read): om te laten zien met welk account je bent ingelogd.</li>
                <li><strong>Je bestanden lezen</strong> (Files.Read): naam, grootte, map, datum en of een bestand gedeeld is. Niet de inhoud.</li>
                <li><strong>Pas als jij gaat verwijderen</strong> vraagt de app één keer extra toestemming (Files.ReadWrite). Zeg je nee, dan kun je zelf in OneDrive verwijderen met een lijstje.</li>
              </ul>
              <p className="small muted">Bestandsnamen blijven in je browser. Er gaat niets naar Saxion, team SHIFT of andere partijen. Inloggen gebeurt bij Microsoft zelf; deze app ziet je wachtwoord nooit.</p>
            </div>
            <div className="panel__cta">
              <button className="btn btn--primary btn--big" onClick={() => void live.signIn()} disabled={live.phase === 'signing-in'}>
                {live.phase === 'signing-in' ? 'Inloggen…' : 'Inloggen bij Microsoft'}
              </button>
              <button className="linkbtn" onClick={() => { live.useDemo(); navigate('/'); }}>Liever de demo</button>
            </div>
          </>
        )}

        {signedIn && !loading && (
          <>
            <p>Ingelogd als <strong>{live.account!.name}</strong>.</p>
            <label className="check check--box">
              <input type="checkbox" checked={testMode} onChange={(e) => { setTestMode(e.target.checked); setAllOk(false); }} />
              <span><strong>Alleen in één testmap werken</strong> (aanbevolen). De app leest en verwijdert dan alleen in die map.</span>
            </label>

            {testMode ? (
              <fieldset className="folders">
                <legend>Kies je testmap</legend>
                {folderErr && <p className="err" role="alert">{folderErr}</p>}
                {!folders && !folderErr && <p className="muted" role="status">Mappen ophalen…</p>}
                {folders && !folders.some((f) => f.name.toLowerCase() === LIVE.testFolderName.toLowerCase()) && (
                  <p className="callout small">
                    Tip: maak in OneDrive een map <strong>{LIVE.testFolderName}</strong> en zet er een paar bestanden in die weg mogen. Daarna: <button className="linkbtn" onClick={() => void findFolders()}>opnieuw zoeken</button>.
                  </p>
                )}
                {folders && folders.length === 0 && <p className="muted">Je hebt nog geen mappen in OneDrive.</p>}
                {folders?.map((f) => (
                  <label key={f.id} className={`moment${pick === f.id ? ' is-on' : ''}`}>
                    <input type="radio" name="folder" checked={pick === f.id} onChange={() => setPick(f.id)} />
                    <span className="moment__l">{f.name}</span>
                    <span className="moment__d small muted">{f.childCount} {f.childCount === 1 ? 'item' : 'items'}</span>
                  </label>
                ))}
              </fieldset>
            ) : (
              <div className="warnbox" role="note">
                <p><strong>Let op: hele OneDrive.</strong> De app laat dan bestanden uit al je mappen zien, ook belangrijke. Er verdwijnt nog steeds niets zonder dat jij het in een aparte stap bevestigt.</p>
                <label className="check">
                  <input type="checkbox" checked={allOk} onChange={(e) => setAllOk(e.target.checked)} />
                  <span>Ik begrijp dit en wil mijn hele OneDrive gebruiken.</span>
                </label>
              </div>
            )}

            <div className="field field--inline">
              <label htmlFor="limit">Maximaal aantal bestanden</label>
              <input id="limit" className="input input--num" type="number" min={1} max={LIVE.maxLimit} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
            </div>

            {live.error && <p className="err" role="alert">{live.error}</p>}

            <div className="panel__cta">
              <button
                className="btn btn--primary btn--big"
                disabled={!canLoad}
                onClick={() => {
                  start();
                  setQueued(true);
                }}
              >
                Bestanden laden
              </button>
              <button className="linkbtn" onClick={() => { live.useDemo(); navigate('/'); }}>Liever de demo</button>
            </div>
          </>
        )}

        {loading && (
          <div className="loadbox" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <p>
              <strong className="num">{live.progress?.files ?? 0}</strong> bestanden gevonden in <span className="num">{live.progress?.folders ?? 0}</span> {live.progress?.folders === 1 ? 'map' : 'mappen'}…
            </p>
            <button className="btn btn--ghost" onClick={() => live.abort()}>Afbreken</button>
          </div>
        )}

        {!signedIn && live.error && (
          <div className="err-box" role="alert">
            <p>{live.error}</p>
            {live.errorKind === 'admin-consent' && (
              <div className="intent__btns">
                <button className="btn" onClick={() => void live.signIn()}>Probeer een persoonlijk Microsoft-account</button>
                <button className="btn btn--ghost" onClick={() => { live.useDemo(); navigate('/'); }}>Verder met de demo</button>
              </div>
            )}
          </div>
        )}
      </section>
    </Shell>
  );

}
