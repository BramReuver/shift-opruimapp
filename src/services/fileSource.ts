import type { CandidateFile, DeleteOutcome } from '../domain/types';
import { SAMPLE_FILES } from '../data/sampleFiles';

/**
 * Abstractie voor de herkomst van bestanden. De rest van de app weet niet of de bron demo of Graph is.
 * - DemoFileSource : voorbeeldgegevens, verwijderen = simulatie (standaard, werkt altijd)
 * - GraphFileSource: de echte OneDrive van de student (services/graphSource.ts)
 */
export interface ListOptions {
  limit?: number;
  signal?: AbortSignal;
  onProgress?: (p: { files: number; folders: number; skipped: number }) => void;
}

export interface RemoveOptions {
  /** Moet letterlijk true zijn: alleen het bevestigingsscherm zet dit. */
  confirmed: true;
  /** Gedeelde bestanden die de student apart heeft aangevinkt. */
  allowShared: ReadonlySet<string>;
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}

export interface FileSource {
  readonly kind: 'demo' | 'graph';
  readonly label: string;
  /** true als bestanden echt van het account van de student komen. */
  readonly isLive: boolean;
  listCandidates(o?: ListOptions): Promise<CandidateFile[]>;
  /** Een demo-bron retourneert altijd 'simulated'; Graph 'confirmed' of 'failed' per bestand. */
  remove(ids: string[], o: RemoveOptions): Promise<DeleteOutcome[]>;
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
    const size = new Map(SAMPLE_FILES.map((f) => [f.id, f.sizeBytes]));
    return ids.map((id) => ({ id, status: 'simulated' as const, bytes: size.get(id) ?? 0 }));
  }
}

export const demoSource = new DemoFileSource();
