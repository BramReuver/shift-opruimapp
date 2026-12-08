import { useEffect } from 'react';
import { CAMPAIGN, CHANNELS, type ChannelId } from '../../config/campaign';
import { GearShifter } from '../../components/GearShifter';
import { StudentShell } from '../../components/StudentShell';
import { navigate, type Route } from '../../router';
import { useStudent } from '../../state/student';

/** Fase 2 — intranet-campagnepagina. Kort, en gericht op één ding: beginnen. */
export function Campaign({ route }: { route: Route }) {
  const { state, dispatch } = useStudent();
  const bron = route.query.get('bron');

  useEffect(() => {
    const ch = (bron && bron in CHANNELS ? bron : 'direct') as ChannelId;
    dispatch({ type: 'arrive', channel: ch });
  }, [bron, dispatch]);

  const begin = () => {
    dispatch({ type: 'start' });
    navigate('/inzicht');
  };
  const resumed = Object.keys(state.decisions).length > 0 && !state.completedAt;

  return (
    <StudentShell>
      <nav className="crumbs wrap" aria-label="Kruimelpad">
        <span>Studentenportaal</span>
        <span aria-hidden="true">/</span>
        <span>Studeren &amp; ICT</span>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Even terugschakelen</span>
      </nav>

      <section className="hero wrap">
        <div className="hero__text">
          <p className="eyebrow rise">Campagne · Einde blok</p>
          <h1 className="hero__h rise rise-1">
            Blok klaar?
            <br />
            <span className="mark">Even terugschakelen.</span>
          </h1>
          <p className="hero__lead rise rise-2">
            Ruim in twee minuten op wat je niet meer nodig hebt. Dan vind je volgend blok sneller terug wat er wél toe doet.
          </p>
          <div className="hero__cta rise rise-3">
            <button className="btn btn--primary" onClick={begin}>
              {resumed ? 'Verder waar je was' : 'Start met opruimen'} <span className="arrow" aria-hidden="true">→</span>
            </button>
            <a className="btn" href={CAMPAIGN.oneDriveUrl} target="_blank" rel="noopener noreferrer">
              Liever direct naar OneDrive <span aria-hidden="true">↗</span>
              <span className="sr-only">(opent in nieuw venster)</span>
            </a>
          </div>
        </div>
        <div className="hero__clock rise rise-2" aria-hidden="true">
          <span className="hero__min num">2</span>
          <span className="hero__unit">minuten.
            <br />Meer niet.</span>
          <div className="hero__shift"><GearShifter gear={1} size={132} /></div>
        </div>
      </section>

      <section className="why wrap" aria-labelledby="why-h">
        <h2 id="why-h" className="eyebrow">Wat levert het je op</h2>
        <ul className="why__list">
          <li>
            <span className="why__n num">01</span>
            <h3>Sneller vinden</h3>
            <p>Geen drie versies van hetzelfde verslag meer. Je ziet meteen welk bestand het goede is.</p>
          </li>
          <li>
            <span className="why__n num">02</span>
            <h3>Frisse start</h3>
            <p>Je begint het nieuwe blok met een map die alleen bevat wat je nodig hebt.</p>
          </li>
          <li>
            <span className="why__n num">03</span>
            <h3>Minder digitale ballast</h3>
            <p>Elk bestand staat ergens op een server. Wat je niet meer gebruikt, hoeft daar niet te blijven.</p>
          </li>
        </ul>
      </section>

      <section className="how" aria-labelledby="how-h">
        <div className="wrap how__in">
          <h2 id="how-h" className="how__h">Zo werkt het</h2>
          <ol className="how__steps">
            <li><span className="num">1</span><div><strong>Kijk wat er staat.</strong> Je ziet in één oogopslag wat je al lang niet meer hebt geopend.</div></li>
            <li><span className="num">2</span><div><strong>Schakel door vier versnellingen.</strong> Van makkelijke rommel tot bestanden waar je even over nadenkt. Swipen of klikken.</div></li>
            <li><span className="num">3</span><div><strong>Bevestig en plan.</strong> Je ziet alles nog één keer terug en kiest zelf je volgende opruimmoment.</div></li>
          </ol>
          <button className="btn btn--primary how__cta" onClick={begin}>
            Begin bij versnelling 1 <span className="arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      <section className="control wrap" aria-labelledby="ctl-h">
        <h2 id="ctl-h">Jij houdt het stuur.</h2>
        <div className="control__cols">
          <p>Wij doen alleen voorstellen. Niets verdwijnt zonder jouw bevestiging, en twijfel je? Dan kies je gewoon <em>later</em> of <em>bewaren</em>.</p>
          <p>Wat je in OneDrive verwijdert, staat nog {CAMPAIGN.recycleBinDays} dagen in je prullenbak. Je kunt het altijd terughalen.</p>
        </div>
        <details className="faq">
          <summary>Kijkt Saxion mee in mijn bestanden?</summary>
          <p>Nee. Het overzicht wordt alleen op jouw scherm opgebouwd. In deze demo gebruiken we bovendien fictieve voorbeeldbestanden: er wordt niets van je account opgehaald.</p>
        </details>
        <details className="faq">
          <summary>Wat als ik iets per ongeluk opruim?</summary>
          <p>In OneDrive gaat een verwijderd bestand eerst naar de prullenbak. Daar haal je het met één klik terug. In de app zelf kun je elke keuze ook direct terugdraaien.</p>
        </details>
        <details className="faq">
          <summary>Moet ik iets installeren?</summary>
          <p>Nee. Het werkt in je browser, op je laptop en je telefoon. Wil je het toch als app op je startscherm? Dat kan via het deelmenu van je browser.</p>
        </details>
      </section>

      <footer className="cfoot">
        <div className="wrap cfoot__in">
          <p><strong>{CAMPAIGN.message}</strong> is een campagne van {CAMPAIGN.initiative} — {CAMPAIGN.slogan}. Je zag ons misschien al op de schermen in de hal of in Brightspace.</p>
          <a href="#/kanalen" className="small">Over de campagne</a>
        </div>
      </footer>
    </StudentShell>
  );
}
