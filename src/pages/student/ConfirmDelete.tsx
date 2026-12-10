import { useRef, useState } from 'react';
import { Shell } from '../../components/Shell';
import { FileIcon } from '../../components/FileIcon';
import { navigate } from '../../router';
import { useStudent } from '../../state/student';
import { useLive } from '../../state/live';
import { formatBytes, formatLongDate } from '../../domain/format';
import { failText } from '../../domain/deletion';
import type { DeleteOutcome } from '../../domain/types';

/**
 * Eigen OneDrive: de enige plek waar echt verwijderd kan worden.
 * Volledige lijst, gedeelde bestanden staan uit tot de student ze apart aanvinkt,
 * en geen knop heeft standaard de focus (Enter bevestigt dus niets per ongeluk).
 * Eigen map op de computer (Chrome/Edge): zelfde scherm, maar de browser verwijdert direct, zonder prullenbak.
 * Daarom moet de student dat eerst apart aanvinken.
 */
export function ConfirmDelete() {
  const { files, state } = useStudent();
  const live = useLive();
  const done = new Map(live.outcomes.map((o) => [o.id, o]));
  const list = files.filter((f) => state.deck.decisions[f.id] === 'opruimen' && done.get(f.id)?.status !== 'confirmed');
  const [allowShared, setAllowShared] = useState<Set<string>>(new Set());
  const [phase, setPhase] = useState<'review' | 'asking' | 'denied' | 'deleting' | 'done' | 'error'>('review');
  const [prog, setProg] = useState<[number, number]>([0, 0]);
  const [result, setResult] = useState<DeleteOutcome[]>([]);
  const head = useRef<HTMLHeadingElement>(null);
  const isLocal = live.mode === 'local';
  const [understood, setUnderstood] = useState(false);

  if (isLocal && !live.localCanDelete) {
    return (
      <Shell>
        <section className="panel">
          <h1>In deze browser verwijdert de app niets.</h1>
          <p>Dat kan alleen in Chrome of Edge op een laptop of computer. Gebruik de lijst en verwijder de bestanden zelf.</p>
          <a className="btn btn--primary" href="#/opruimen">Naar de lijst</a>
        </section>
      </Shell>
    );
  }

  if (live.mode === 'demo') {
    return (
      <Shell>
        <section className="panel">
          <h1>Alleen met je eigen OneDrive.</h1>
          <p>In de demo verwijdert de app niets. Gebruik de checklist.</p>
          <a className="btn btn--primary" href="#/opruimen">Naar de checklist</a>
        </section>
      </Shell>
    );
  }

  const included = list.filter((f) => f.sharedWith === 0 || allowShared.has(f.id));
  const bytes = included.reduce((t, f) => t + f.sizeBytes, 0);

  const go = async () => {
    setPhase('asking');
    try {
      const w = await live.requestWrite();
      if (w !== 'granted') {
        setPhase('denied');
        return;
      }
      setPhase('deleting');
      setProg([0, included.length]);
      const out = await live.remove(included.map((f) => f.id), allowShared, (d, t) => setProg([d, t]));
      setResult(out);
      setPhase('done');
    } catch {
      // Onverwachte fout (bijv. de lijst is niet meer geladen): niet vastlopen met grijze knoppen.
      setPhase('error');
    }
    setTimeout(() => head.current?.focus(), 0);
  };

  if (phase === 'error') {
    return (
      <Shell>
        <section className="panel">
          <h1 ref={head} tabIndex={-1}>Verwijderen lukte niet.</h1>
          <p>Er ging iets mis voordat de app kon beginnen. Kijk voor de zekerheid in je {isLocal ? 'map' : 'OneDrive'}. Je kunt het opnieuw proberen of de bestanden zelf verwijderen met een lijstje.</p>
          <div className="panel__cta">
            <button type="button" className="btn btn--primary" onClick={() => setPhase('review')}>Opnieuw proberen</button>
            <button type="button" className="btn btn--ghost" onClick={() => navigate('/opruimen')}>{isLocal ? 'Zelf verwijderen' : 'Zelf verwijderen in OneDrive'}</button>
          </div>
        </section>
      </Shell>
    );
  }

  if (phase === 'done') {
    const ok = result.filter((r) => r.status === 'confirmed');
    const okBytes = ok.reduce((t, r) => t + r.bytes, 0);
    const failed = result.filter((r) => r.status === 'failed');
    const byId = new Map(files.map((f) => [f.id, f]));
    return (
      <Shell>
        <section className="panel delresult">
          <p className="eyebrow">Resultaat</p>
          <h1 ref={head} tabIndex={-1}>{ok.length > 0 ? `${ok.length} ${ok.length === 1 ? 'bestand' : 'bestanden'} ${isLocal ? 'verwijderd' : 'in de prullenbak'}.` : 'Er is niets verwijderd.'}</h1>
          <p className="freed__big"><span className="num">{formatBytes(okBytes)}</span></p>
          <p className="muted">vrijgemaakt, <strong>technisch bevestigd</strong> {isLocal ? 'door de app (het bestand staat niet meer in de map)' : 'door OneDrive'}.</p>
          <ul className="reslist">
            {result.map((r) => {
              const f = byId.get(r.id);
              return (
                <li key={r.id} className={r.status === 'confirmed' ? 'is-ok' : 'is-fail'}>
                  <span className="reslist__n">{f?.name ?? 'Onbekend bestand'}</span>
                  <span className="small">{r.status === 'failed' ? failText(r.reason, isLocal) : isLocal ? 'Verwijderd · technisch bevestigd' : 'In de prullenbak · technisch bevestigd'}</span>
                </li>
              );
            })}
          </ul>
          {failed.length > 0 && <p className="callout small">{failed.length} {failed.length === 1 ? 'bestand is' : 'bestanden zijn'} niet verwijderd of niet bevestigd, en tellen niet mee. Je kunt ze zelf in {isLocal ? 'de map' : 'OneDrive'} bekijken.</p>}
          {!isLocal && <p className="small">Per ongeluk weggegooid? Je vindt verwijderde bestanden terug in de <strong>prullenbak van OneDrive</strong>. Hoe lang ze daar blijven, hangt af van je account en je organisatie.</p>}
          <div className="panel__cta">
            <button type="button" className="btn btn--primary btn--big" onClick={() => navigate('/plannen')}>Verder</button>
            {failed.length > 0 && <button type="button" className="btn btn--ghost" onClick={() => navigate('/opruimen')}>{isLocal ? 'De rest zelf doen' : 'De rest zelf in OneDrive doen'}</button>}
          </div>
        </section>
      </Shell>
    );
  }

  if (phase === 'denied') {
    return (
      <Shell>
        <section className="panel">
          <h1>Geen toestemming om te verwijderen.</h1>
          <p>{live.error ?? 'Je gaf geen toestemming.'} Je bestanden zijn niet aangeraakt. Je kunt ze zelf {isLocal ? '' : 'in OneDrive '}verwijderen met een lijstje.</p>
          <div className="panel__cta">
            <button type="button" className="btn btn--primary" onClick={() => navigate('/opruimen')}>{isLocal ? 'Zelf verwijderen' : 'Zelf verwijderen in OneDrive'}</button>
            <button type="button" className="btn btn--ghost" onClick={() => setPhase('review')}>Opnieuw proberen</button>
          </div>
        </section>
      </Shell>
    );
  }

  if (!list.length) {
    return (
      <Shell>
        <section className="panel">
          <h1>Er staat niets op je opruimlijst.</h1>
          <button type="button" className="btn btn--primary" onClick={() => navigate('/plannen')}>Verder</button>
        </section>
      </Shell>
    );
  }

  const busy = phase === 'asking' || phase === 'deleting';
  return (
    <Shell wide>
      <section className="panel confirm">
        <p className="eyebrow">Bevestigen</p>
        {isLocal ? (
          <>
            <h1>Deze bestanden worden verwijderd.</h1>
            <p className="muted">Controleer de lijst. Pas als je op de knop hieronder drukt, verwijdert de app ze uit je map <strong>{live.localName}</strong>. Je browser vraagt eerst toestemming. Mappen worden nooit verwijderd.</p>
          </>
        ) : (
          <>
            <h1>Deze bestanden gaan naar de prullenbak.</h1>
            <p className="muted">Controleer de lijst. Pas als je op de knop hieronder drukt, verplaatst de app ze naar de prullenbak van je OneDrive. Mappen worden nooit verwijderd.</p>
          </>
        )}

        <div className="ctable" role="region" aria-label="Bestanden die verwijderd worden" tabIndex={0}>
          <table>
            <thead>
              <tr><th scope="col">Bestand</th><th scope="col">Map</th><th scope="col" className="r">Grootte</th><th scope="col">Laatst gewijzigd</th><th scope="col">Gedeeld</th></tr>
            </thead>
            <tbody>
              {list.map((f) => {
                const shared = f.sharedWith > 0;
                const on = !shared || allowShared.has(f.id);
                return (
                  <tr key={f.id} className={on ? '' : 'is-off'}>
                    <td><span className="ctable__n"><FileIcon ext={f.ext} size={28} /> {f.name}</span></td>
                    <td>{f.location.replace(/^OneDrive › ?/, '') || 'OneDrive'}</td>
                    <td className="r num">{formatBytes(f.sizeBytes)}</td>
                    <td>{f.lastModified ? formatLongDate(new Date(f.lastModified)) : 'Onbekend'}</td>
                    <td>
                      {shared ? (
                        <label className="sharedok">
                          <input
                            type="checkbox"
                            checked={allowShared.has(f.id)}
                            disabled={busy}
                            onChange={(e) => setAllowShared((s) => { const n = new Set(s); if (e.target.checked) n.add(f.id); else n.delete(f.id); return n; })}
                          />
                          <span><strong>Gedeeld.</strong> Toch meenemen. <span className="warntext">Anderen verliezen mogelijk toegang.</span></span>
                        </label>
                      ) : 'Nee'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="total"><strong>Totaal: {included.length} {included.length === 1 ? 'bestand' : 'bestanden'}, {formatBytes(bytes)}</strong>{list.length > included.length && <span className="muted"> · {list.length - included.length} gedeeld en overgeslagen</span>}</p>
        {isLocal ? (
          <div className="warnbox" role="note">
            <p><strong>Let op: dit gaat niet via de prullenbak.</strong> Een browser kan bestanden alleen direct verwijderen. Ze zijn daarna niet terug te halen.</p>
            <label className="check">
              <input type="checkbox" checked={understood} disabled={busy} onChange={(e) => setUnderstood(e.target.checked)} />
              <span>Ik begrijp dat deze bestanden echt weg zijn.</span>
            </label>
          </div>
        ) : (
          <p className="small">Verwijderde bestanden komen in de <strong>prullenbak van OneDrive</strong> en zijn daar terug te halen. Hoe lang ze daar blijven, hangt af van je account en je organisatie.</p>
        )}
        {live.writeDenied && <p className="small muted">Je gaf eerder geen toestemming. Bij de knop hieronder {isLocal ? 'vraagt je browser' : 'vraagt Microsoft'} het opnieuw.</p>}

        {phase === 'deleting' && (
          <div className="loadbox" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <p>Bezig: <span className="num">{prog[0]} van {prog[1]}</span></p>
            <button type="button" className="btn btn--ghost" onClick={() => live.abort()}>Stoppen</button>
          </div>
        )}
        {phase === 'asking' && <p role="status" className="muted">{isLocal ? 'Toestemming vragen aan je browser…' : 'Toestemming vragen bij Microsoft…'}</p>}

        <div className="confirm__btns">
          <button type="button" className="btn btn--ghost" onClick={() => navigate('/samenvatting')} disabled={busy}>Terug</button>
          <button type="button" className="btn btn--danger" onClick={() => void go()} disabled={busy || included.length === 0 || (isLocal && !understood)}>
            {isLocal ? `Verwijder definitief (${included.length})` : `Verplaats naar prullenbak (${included.length})`}
          </button>
        </div>
        <p className="small muted">Liever zelf? <a href="#/opruimen">Verwijder ze zelf{isLocal ? '' : ' in OneDrive'}</a> met een lijstje.</p>
      </section>
    </Shell>
  );
}
