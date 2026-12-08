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
    body: 'Ruim in 2 minuten op wat je niet meer nodig hebt. Zo vind je jouw belangrijke studiebestanden sneller terug.',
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
};

/** Kanalen van de gezamenlijke campagne. Alle routes eindigen in dezelfde opruimomgeving. */
export const CHANNELS = {
  brightspace: { label: 'Brightspace-melding', owner: 'Pèpe' },
  teams: { label: 'Teams-activiteit', owner: 'Team SHIFT' },
  intranet: { label: 'Intranet-campagnepagina', owner: 'Campagnepagina' },
  narrowcasting: { label: 'Narrowcasting-video', owner: 'Robbie' },
  direct: { label: 'Directe link', owner: '' },
} as const;
export type ChannelId = keyof typeof CHANNELS;
