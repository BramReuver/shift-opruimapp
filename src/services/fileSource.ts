import type { CandidateFile, DeletionStatus } from '../domain/types';
import { SAMPLE_FILES } from '../data/sampleFiles';

/**
 * Abstractie voor de herkomst van bestanden. De app praat alleen met deze interface.
 * - DemoFileSource : voorbeeldgegevens, verwijderen = simulatie
 * - GraphFileSource: zie graphSource.ts (vereist Saxion/Entra ID-configuratie)
 */
export interface FileSource {
  readonly kind: 'demo' | 'graph';
  readonly label: string;
  /** true als bestanden echt van het account van de student komen. */
  readonly isLive: boolean;
  listCandidates(): Promise<CandidateFile[]>;
  /** Voert opruimen uit. Een demo-bron retourneert altijd 'simulated'. */
  remove(ids: string[]): Promise<{ id: string; status: DeletionStatus }[]>;
}

export class DemoFileSource implements FileSource {
  readonly kind = 'demo' as const;
  readonly label = 'Voorbeeldgegevens';
  readonly isLive = false;
  async listCandidates() {
    return SAMPLE_FILES;
  }
  async remove(ids: string[]) {
    // Bewust: er wordt niets verwijderd.
    return ids.map((id) => ({ id, status: 'simulated' as const }));
  }
}

export const activeSource: FileSource = new DemoFileSource();
