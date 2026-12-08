/**
 * Centrale campagneteksten en links. Pas hier aan, niet in de componenten.
 * Teksten zijn kort, positief en in jij-vorm (tone-of-voice SHIFT).
 */
export const CAMPAIGN = {
  initiative: 'SHIFT',
  slogan: 'Making People Move',
  message: 'Even terugschakelen',
  notification: {
    title: 'Blok klaar? Even terugschakelen.',
    body: 'Swipe in 3 minuten door je oude bestanden. Jij kiest wat weg mag, niets verdwijnt vanzelf.',
    primary: 'Start met opruimen',
    secondary: 'Niet nu',
    snoozeDays: 3,
  },
  /** Echte OneDrive-ingang voor Microsoft 365-accounts (werk/school). */
  oneDriveUrl: 'https://www.office.com/launch/onedrive',
  /** OneDrive voor werk/school bewaart verwijderde items 93 dagen in de prullenbak. */
  recycleBinDays: 93,
  /** Saxion werkt met vier onderwijsblokken van ca. 10 weken. */
  weeksPerBlock: 10,
  /** Richttijd die we de student noemen. */
  minutes: 3,
  /**
   * Energie-equivalent: bewust een placeholder. Vul pas in met een onderbouwde bron
   * (bijv. kWh per GB per jaar voor cloudopslag) en noem die bron in de interface.
   */
  energyPlaceholder: '[x] kWh',
  /** Microsoft Graph-verwijderen staat uit tot Saxion ICT toestemming en configuratie geeft. */
  graphDeleteEnabled: false,
};

export type MomentId = 'blok' | 'vrijdag' | 'zondag' | 'geen';
export const MOMENTS: { id: MomentId; label: string; when: string }[] = [
  { id: 'blok', label: 'Einde volgend blok', when: 'het volgende blok klaar is' },
  { id: 'vrijdag', label: 'Vrijdag 16:00', when: 'het vrijdag 16:00 is' },
  { id: 'zondag', label: 'Zondagavond', when: 'het zondagavond is' },
  { id: 'geen', label: 'Geen vast moment', when: '' },
];

/** Eerstvolgende datum/tijd voor een gekozen moment (lokale tijd). */
export function momentDate(id: MomentId, now = new Date()): Date | null {
  const d = new Date(now);
  const nextDow = (dow: number, h: number, m = 0) => {
    d.setHours(h, m, 0, 0);
    let add = (dow - d.getDay() + 7) % 7;
    if (add === 0 && d <= now) add = 7;
    d.setDate(d.getDate() + add);
    return d;
  };
  if (id === 'vrijdag') return nextDow(5, 16);
  if (id === 'zondag') return nextDow(0, 20);
  if (id === 'blok') {
    d.setDate(d.getDate() + CAMPAIGN.weeksPerBlock * 7);
    return nextDow(5, 16);
  }
  return null;
}

/** Kanalen van de gezamenlijke campagne. Alle routes eindigen in dezelfde opruimomgeving. */
export const CHANNELS = {
  brightspace: { label: 'Brightspace-melding', owner: 'Pèpe' },
  teams: { label: 'Teams-activiteit', owner: 'Team SHIFT' },
  intranet: { label: 'Intranet-campagnepagina', owner: 'Campagnepagina' },
  narrowcasting: { label: 'Narrowcasting-video', owner: 'Robbie' },
  direct: { label: 'Directe link', owner: '' },
} as const;
export type ChannelId = keyof typeof CHANNELS;
