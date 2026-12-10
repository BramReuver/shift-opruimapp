/**
 * Kleine Graph-client met de foutafhandeling die de app nodig heeft:
 * - 401: één keer stil een nieuw token halen, daarna opnieuw inloggen vragen;
 * - 429/503: wachten volgens Retry-After (max. 3 pogingen, afbreekbaar);
 * - offline: duidelijke fout in plaats van een hangende app.
 * Bestandsnamen en paden verlaten de browser alleen richting Microsoft Graph zelf.
 */
import type { AuthClient } from './auth';

export type GraphErrorKind = 'unauthorized' | 'forbidden' | 'not-found' | 'precondition' | 'throttled' | 'offline' | 'aborted' | 'server' | 'http';

export class GraphError extends Error {
  constructor(public kind: GraphErrorKind, public status?: number, message?: string) {
    super(message ?? `Graph ${kind}${status ? ` ${status}` : ''}`);
    this.name = 'GraphError';
  }
}

export interface RequestOpts {
  method?: 'GET' | 'DELETE';
  scopes: readonly string[];
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Bij true: 4xx teruggeven in plaats van gooien (voor DELETE en controle-GET). */
  raw?: boolean;
}

export type Fetcher = typeof fetch;
export type Sleeper = (ms: number, signal?: AbortSignal) => Promise<void>;

export const sleep: Sleeper = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new GraphError('aborted'));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new GraphError('aborted'));
    }, { once: true });
  });

/** Retry-After in seconden of als HTTP-datum; begrensd tussen 1 en 30 seconden. */
export function retryAfterMs(h: string | null, now = Date.now()): number {
  if (!h) return 2000;
  const n = Number(h);
  const ms = Number.isFinite(n) ? n * 1000 : Math.max(0, new Date(h).getTime() - now);
  return Math.min(30_000, Math.max(1000, Number.isFinite(ms) ? ms : 2000));
}

export class GraphClient {
  constructor(
    private auth: AuthClient,
    private base: string,
    private fetcher: Fetcher = (...a) => fetch(...a),
    private wait: Sleeper = sleep,
    private maxRetries = 3,
  ) {}

  /** Alleen paden onder de Graph-basis; een @odata.nextLink moet ook op die basis beginnen. */
  url(pathOrUrl: string) {
    if (/^https?:\/\//.test(pathOrUrl)) {
      if (!pathOrUrl.startsWith(this.base + '/')) throw new GraphError('http', undefined, 'Onverwacht adres in vervolgpagina');
      return pathOrUrl;
    }
    return this.base + pathOrUrl;
  }

  async request(pathOrUrl: string, o: RequestOpts): Promise<Response> {
    const url = this.url(pathOrUrl);
    let refreshed = false;
    for (let attempt = 0; ; attempt++) {
      if (o.signal?.aborted) throw new GraphError('aborted');
      const token = await this.auth.getToken(o.scopes, { forceRefresh: refreshed });
      let res: Response;
      try {
        res = await this.fetcher(url, { method: o.method ?? 'GET', signal: o.signal, headers: { Authorization: `Bearer ${token}`, ...(o.headers ?? {}) } });
      } catch (e) {
        if (o.signal?.aborted || (e as Error)?.name === 'AbortError') throw new GraphError('aborted');
        throw new GraphError('offline', undefined, 'Geen verbinding');
      }
      if (res.status === 401 && !refreshed) {
        refreshed = true;
        continue;
      }
      if ((res.status === 429 || res.status === 503) && attempt < this.maxRetries) {
        await this.wait(retryAfterMs(res.headers.get('Retry-After')), o.signal);
        continue;
      }
      if (res.ok || o.raw) {
        if (o.raw && (res.status === 429 || res.status === 503)) throw new GraphError('throttled', res.status);
        if (o.raw && res.status === 401) throw new GraphError('unauthorized', 401);
        return res;
      }
      throw new GraphError(
        res.status === 401 ? 'unauthorized' : res.status === 403 ? 'forbidden' : res.status === 404 ? 'not-found' : res.status === 412 ? 'precondition' : res.status === 429 || res.status === 503 ? 'throttled' : res.status >= 500 ? 'server' : 'http',
        res.status,
      );
    }
  }

  async json<T>(pathOrUrl: string, o: RequestOpts): Promise<T> {
    const res = await this.request(pathOrUrl, o);
    return (await res.json()) as T;
  }
}
