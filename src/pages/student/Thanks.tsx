import { Shell } from '../../components/Shell';
import { GearShifter } from '../../components/GearShifter';
import { useStudent } from '../../state/student';
import { navigate } from '../../router';
import { tally } from '../../domain/deck';
import { formatBytes } from '../../domain/format';
import { MOMENTS } from '../../config/campaign';

/** Kort bedankscherm. */
export function Thanks() {
  const { files, state, reset } = useStudent();
  const t = tally(files, state.deck.decisions);
  const cleaned = files.filter((f) => state.deck.decisions[f.id] === 'opruimen' && state.cleaned[f.id]);
  const m = MOMENTS.find((x) => x.id === state.moment);
  return (
    <Shell>
      <section className="panel thanks">
        <GearShifter gear={4} done={[1, 2, 3, 4]} size={96} label="Alle versnellingen gehad" />
        <h1>Dank je wel!</h1>
        <p className="thanks__lead">
          {cleaned.length > 0
            ? <>Je hebt <strong>{formatBytes(cleaned.reduce((a, f) => a + f.sizeBytes, 0))}</strong> echt opgeruimd.</>
            : t.weg > 0
              ? <>Je opruimlijst staat klaar: {t.weg} {t.weg === 1 ? 'bestand' : 'bestanden'}.</>
              : <>Je weet nu weer wat er staat.</>}
        </p>
        <ul className="thanks__list small">
          <li>Bekeken: {t.reviewed} van {t.total}</li>
          <li>Echt opgeruimd: {cleaned.length} van {t.weg}</li>
          <li>Volgende keer: {m ? m.label.toLowerCase() : '—'}{state.reminder ? ' (in je agenda)' : ''}</li>
        </ul>
        <button className="btn btn--ghost" onClick={() => { reset(); navigate('/'); }}>Opnieuw beginnen (demo)</button>
      </section>
    </Shell>
  );
}
