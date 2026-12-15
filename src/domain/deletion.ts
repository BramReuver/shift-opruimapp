import type { CandidateFile, Decision, DeleteFailReason, DeleteOutcome } from './types';

/**
 * Drie soorten "verwijderd", strikt gescheiden:
 * - gesimuleerd   : demo met voorbeeldbestanden (afvinken verandert niets echt)
 * - zelf gemeld   : echte bestanden (OneDrive of eigen map), student vinkt af dat hij het zelf deed
 * - bevestigd     : echte OneDrive (DELETE 204 én vervolg-GET 404) of eigen map (bestand daarna niet meer gevonden)
 * Een mislukte poging telt nergens mee.
 */
export interface DeletionLedger {
  simulated: { n: number; bytes: number };
  selfReported: { n: number; bytes: number };
  confirmed: { n: number; bytes: number };
  failed: number;
  /** Op de opruimlijst gezet (Weg). */
  planned: number;
}

export function ledger(
  mode: 'demo' | 'graph' | 'local',
  files: readonly CandidateFile[],
  decisions: Readonly<Record<string, Decision>>,
  cleaned: Readonly<Record<string, true>>,
  outcomes: readonly DeleteOutcome[],
): DeletionLedger {
  const out: DeletionLedger = { simulated: { n: 0, bytes: 0 }, selfReported: { n: 0, bytes: 0 }, confirmed: { n: 0, bytes: 0 }, failed: 0, planned: 0 };
  out.planned = Object.values(decisions).filter((d) => d === 'opruimen').length;
  // Bevestigd telt vanuit de uitkomsten zelf: na herladen staan die bestanden niet meer in de lijst.
  const confirmed = new Set<string>();
  if (mode !== 'demo') {
    for (const o of outcomes) {
      if (o.status !== 'confirmed' || decisions[o.id] !== 'opruimen' || confirmed.has(o.id)) continue;
      confirmed.add(o.id);
      out.confirmed.n++;
      out.confirmed.bytes += o.bytes;
    }
  }
  const byId = new Map(outcomes.map((o) => [o.id, o]));
  for (const f of files) {
    if (decisions[f.id] !== 'opruimen' || confirmed.has(f.id)) continue;
    if (cleaned[f.id]) {
      const bucket = mode === 'demo' ? out.simulated : out.selfReported;
      bucket.n++;
      bucket.bytes += f.sizeBytes;
    } else if (mode !== 'demo' && byId.get(f.id)?.status === 'failed') {
      out.failed++;
    }
  }
  return out;
}

export const FAIL_TEXT: Record<DeleteFailReason, string> = {
  'not-found': 'Niet verwijderd: het bestand bestond al niet meer.',
  changed: 'Niet verwijderd: het bestand is gewijzigd sinds het laden. Voor de zekerheid overgeslagen.',
  'shared-not-allowed': 'Niet verwijderd: gedeeld bestand, niet apart aangevinkt.',
  'not-in-scope': 'Niet verwijderd: niet in de geladen map.',
  unverified: 'Niet bevestigd: het bestand is misschien wel verwijderd, maar OneDrive kon dat niet bevestigen. Kijk in je OneDrive of in de prullenbak.',
  forbidden: 'Niet verwijderd: geen toestemming om te verwijderen.',
  throttled: 'Niet verwijderd: OneDrive was te druk. Probeer het later opnieuw.',
  offline: 'Niet verwijderd: geen internetverbinding.',
  aborted: 'Niet verwijderd: gestopt.',
  error: 'Niet verwijderd: onbekende fout.',
};

/** Eigen map op de computer: andere uitleg waar die OneDrive noemt. */
export const LOCAL_FAIL_TEXT: Partial<Record<DeleteFailReason, string>> = {
  'not-in-scope': 'Niet verwijderd: niet in de gekozen map.',
  unverified: 'Niet bevestigd: het bestand is misschien wel verwijderd, maar de app kon dat niet controleren. Kijk zelf in de map.',
  forbidden: 'Niet verwijderd: je browser kreeg geen toestemming om in deze map te verwijderen.',
};

export const failText = (reason: DeleteFailReason, local: boolean) => (local && LOCAL_FAIL_TEXT[reason]) || FAIL_TEXT[reason];
