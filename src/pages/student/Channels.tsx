import { useState } from 'react';
import { CAMPAIGN } from '../../config/campaign';
import { Disclaimer, SaxionText, ShiftGlyph } from '../../components/Brand';
import { Qr } from '../../components/Qr';

/** Overzicht van alle campagnekanalen. Elk kanaal komt uit bij dezelfde opruimomgeving. */
export function Channels() {
  const base = `${location.origin}${location.pathname}`;
  const link = (bron: string) => `${base}#/?bron=${bron}`;
  const [full, setFull] = useState(false);

  const rows = [
    { n: '01', t: 'Brightspace-melding', who: 'Pèpe', d: 'Verschijnt na de laatste deadline van het blok. Eén klik naar de campagnepagina.', href: '#/melding', cta: 'Bekijk de melding' },
    { n: '02', t: 'Intranet-campagnepagina', who: 'Campagnepagina', d: 'Een kort bericht met één knop: die opent direct de swipe-app.', href: '#/?bron=intranet', cta: 'Open de app' },
    { n: '03', t: 'Narrowcasting-video', who: 'Robbie', d: 'Schermen in de gebouwen. De video eindigt met dit eindbeeld en een QR-code.', href: null, cta: 'Toon eindbeeld' },
    { n: '04', t: 'Teams en telefoon', who: 'Team SHIFT', d: 'Dezelfde melding als activiteit in Teams of als pushbericht.', href: '#/melding', cta: 'Bekijk in de demo' },
  ];

  return (
    <div className="channels">
      <header className="wrap channels__head">
        <a href="#/" className="small">← Naar de app</a>
        <h1>Eén campagne, één bestemming.</h1>
        <p className="muted">Alle middelen van team SHIFT sturen studenten naar dezelfde swipe-app. Een kanaal-label in de link (<code>?bron=</code>) laat zien waar iemand vandaan komt, zonder iets over de persoon op te slaan.</p>
      </header>
      <ol className="wrap channels__list">
        {rows.map((r) => (
          <li key={r.n} className="channels__row">
            <span className="channels__n num">{r.n}</span>
            <div>
              <h2>{r.t}</h2>
              <p className="muted small">{r.who}</p>
              <p>{r.d}</p>
            </div>
            {r.href ? (
              <a className="btn btn--sm" href={r.href}>{r.cta} <span className="arrow" aria-hidden="true">→</span></a>
            ) : (
              <button className="btn btn--sm" onClick={() => setFull(true)}>{r.cta}</button>
            )}
          </li>
        ))}
      </ol>
      <section className="wrap" aria-labelledby="nc-t">
        <h2 id="nc-t" className="eyebrow channels__sub">Eindbeeld narrowcasting (16:9)</h2>
        <Narrowcast url={link('narrowcasting')} />
      </section>
      <div className="wrap channels__foot">
        <p className="eyebrow">Ingang voor alle kanalen</p>
        <code className="channels__url">{link('…')}</code>
        <Disclaimer />
      </div>
      {full && (
        <div className="nc-full" role="dialog" aria-modal="true" aria-label="Narrowcasting-eindbeeld">
          <Narrowcast url={link('narrowcasting')} />
          <button className="btn btn--primary nc-full__x" onClick={() => setFull(false)} autoFocus>Sluiten</button>
        </div>
      )}
    </div>
  );
}

function Narrowcast({ url }: { url: string }) {
  return (
    <div className="nc">
      <div className="nc__left">
        <span className="nc__glyph"><ShiftGlyph size={56} /></span>
        <p className="nc__kicker">Blok klaar?</p>
        <p className="nc__title">{CAMPAIGN.message}.</p>
        <p className="nc__sub">Swipe in 3 minuten door je oude bestanden.</p>
      </div>
      <div className="nc__right">
        <Qr value={url} size={180} label="QR-code naar de opruimomgeving" />
        <p>Scan &amp; start</p>
      </div>
      <div className="nc__foot">
        <SaxionText />
        <span>Studentenprototype SHIFT</span>
      </div>
    </div>
  );
}
