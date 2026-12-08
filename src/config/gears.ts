import type { GearInfo } from '../domain/types';

export const GEARS: GearInfo[] = [
  { id: 1, name: 'Losse rommel', short: 'Rommel', lead: 'Downloads, schermafbeeldingen en installers. Snel klaar.' },
  { id: 2, name: 'Oude versies & dubbel', short: 'Versies', lead: 'De nieuwste versie blijft. De rest mag weg.' },
  { id: 3, name: 'Gedeeld met anderen', short: 'Gedeeld', lead: 'Even checken: heeft je groep dit nog nodig?' },
  { id: 4, name: 'Even over nadenken', short: 'Nadenken', lead: 'Geen voorstel van ons. Jij kiest.' },
];

export const gearById = (id: number) => GEARS.find((g) => g.id === id)!;
