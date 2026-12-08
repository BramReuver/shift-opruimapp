/** Kalenderherinnering: .ics-bestand (werkt in Outlook, Apple Agenda, Google) + weblinks. */

const pad = (n: number) => String(n).padStart(2, '0');
const icsDate = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => `\\${m}`);

export interface Reminder {
  start: Date;
  minutes: number;
  title: string;
  description: string;
  url: string;
}

export function buildIcs(r: Reminder): string {
  const end = new Date(r.start.getTime() + r.minutes * 60_000);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SHIFT//Saxion Opruimen//NL',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}@shift-opruimen`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(r.start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${esc(r.title)}`,
    `DESCRIPTION:${esc(r.description + '\n\n' + r.url)}`,
    `URL:${r.url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(r.title)}`,
    'TRIGGER:-PT10M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n');
}

export function downloadIcs(r: Reminder, filename = 'even-terugschakelen.ics') {
  const blob = new Blob([buildIcs(r)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function outlookUrl(r: Reminder) {
  const end = new Date(r.start.getTime() + r.minutes * 60_000);
  const p = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: r.title,
    startdt: r.start.toISOString(),
    enddt: end.toISOString(),
    body: `${r.description}\n\n${r.url}`,
  });
  return `https://outlook.office.com/calendar/0/deeplink/compose?${p}`;
}

export function googleUrl(r: Reminder) {
  const end = new Date(r.start.getTime() + r.minutes * 60_000);
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: r.title,
    dates: `${icsDate(r.start)}/${icsDate(end)}`,
    details: `${r.description}\n\n${r.url}`,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}
