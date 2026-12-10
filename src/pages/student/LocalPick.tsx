import { useRef, useState } from 'react';
import { Shell } from '../../components/Shell';
import { navigate } from '../../router';
import { useLive } from '../../state/live';
import { useStudent } from '../../state/student';
import { canDeleteHere, loadFromFileList, loadFromHandle, pickDirectory, type LocalLoad } from '../../services/localSource';

/**
 * "Kies een map op je computer": werkt zonder Microsoft-account en zonder instellingen.
 * Chrome/Edge op desktop: mapkiezer met de mogelijkheid om later echt te verwijderen.
 * Andere browsers en telefoons: map of losse bestanden kiezen, en aan het eind zelf verwijderen met een lijst.
 */
export function LocalPick() {
  const live = useLive();
  const { reset } = useStudent();
  const canDelete = canDeleteHere();
  const dirInput = useRef<HTMLInputElement>(null);
  const filesInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const open = (l: LocalLoad) => {
    setBusy(null);
    if (!l.files.length) {
      setMsg('Er staan geen bruikbare bestanden in deze map. Kies een andere map.');
      return;
    }
    // Andere map = nieuwe ronde. De voortgang van de demo blijft staan.
    if (live.mode === 'local') reset();
    live.openLocal(l);
    navigate('/swipen');
  };

  const pickWithHandle = async () => {
    setMsg(null);
    try {
      const dir = await pickDirectory();
      if (!dir) return;
      setBusy(0);
      open(await loadFromHandle(dir, setBusy));
    } catch {
      setBusy(null);
      setMsg('Deze map kon niet worden gelezen. Kies een andere map, bijvoorbeeld een map in Documenten of Downloads.');
    }
  };

  const onFiles = (list: FileList | null) => {
    setMsg(null);
    if (!list || !list.length) return;
    open(loadFromFileList(list));
  };

  return (
    <Shell>
      <section className="panel connect">
        <p className="eyebrow">Eigen map</p>
        <h1>Swipe door bestanden op je computer.</h1>

        <div className="rights">
          <h2>Wat de app doet</h2>
          <ul>
            <li>De app leest alleen <strong>naam, grootte, map en datum</strong>. Niet de inhoud.</li>
            <li>Er wordt <strong>niets geüpload</strong>. Alles blijft in dit tabblad en is weg als je het sluit.</li>
            {canDelete ? (
              <li>Aan het eind kun je de app bestanden laten verwijderen. Pas nadat jij de lijst hebt bevestigd, en je browser vraagt eerst toestemming.</li>
            ) : (
              <li>In deze browser kan de app zelf niets verwijderen. Aan het eind krijg je een lijst met wat weg mag, zodat je het zelf doet.</li>
            )}
          </ul>
          <p className="small muted">Tip: kies een map met oude spullen, zoals Downloads, of maak een testmap met een paar bestanden die weg mogen.</p>
        </div>

        {msg && <p className="err" role="alert">{msg}</p>}

        {busy !== null ? (
          <div className="loadbox" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            <p><strong className="num">{busy}</strong> bestanden gevonden…</p>
          </div>
        ) : (
          <div className="panel__cta">
            {canDelete ? (
              <button className="btn btn--primary btn--big" onClick={() => void pickWithHandle()}>Kies een map</button>
            ) : (
              <>
                <button className="btn btn--primary btn--big" onClick={() => dirInput.current?.click()}>Kies een map</button>
                <button className="btn btn--ghost" onClick={() => filesInput.current?.click()}>Of kies losse bestanden</button>
              </>
            )}
            <button className="linkbtn" onClick={() => { live.useDemo(); navigate('/'); }}>Liever de demo</button>
          </div>
        )}
        {!canDelete && <p className="small muted">Op een telefoon werkt "losse bestanden" vaak beter dan een hele map.</p>}

        <input
          ref={(el) => {
            dirInput.current = el;
            el?.setAttribute('webkitdirectory', '');
          }}
          type="file"
          multiple
          hidden
          data-testid="kies-map"
          onChange={(e) => onFiles(e.target.files)}
        />
        <input ref={filesInput} type="file" multiple hidden data-testid="kies-bestanden" onChange={(e) => onFiles(e.target.files)} />
      </section>
    </Shell>
  );
}
