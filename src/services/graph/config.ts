/**
 * Configuratie voor de modus "Gebruik mijn eigen OneDrive".
 * Alles komt uit .env (lokaal) of uit GitHub Actions-variabelen (Pages-build).
 * Het client-id is niet geheim: dit is een publieke SPA-client zonder client secret.
 */

const env = import.meta.env;

export const READ_SCOPES = ['User.Read', 'Files.Read'] as const;
/** Pas gevraagd als de student zelf op "verwijderen" gaat (incrementele toestemming). */
export const WRITE_SCOPES = ['Files.ReadWrite'] as const;

export const GRAPH_DEFAULT_BASE = 'https://graph.microsoft.com/v1.0';

/** Alleen het echte Graph-adres, of localhost voor de nep-Graph in de e2e-test. Tokens gaan nooit naar een ander adres. */
export function safeGraphBase(v: string | undefined): string {
  if (!v) return GRAPH_DEFAULT_BASE;
  return /^https:\/\/graph\.microsoft\.com\/v1\.0$/.test(v) || /^http:\/\/(localhost|127\.0\.0\.1):\d+\/v1\.0$/.test(v) ? v : GRAPH_DEFAULT_BASE;
}

/** De terugkeerpagina staat naast index.html, zodat de hash-router er niets mee te maken heeft. */
export function defaultRedirectUri(loc: { origin: string; pathname: string } = window.location): string {
  const dir = loc.pathname.replace(/[^/]*$/, '');
  return `${loc.origin}${dir}auth-callback.html`;
}

export const LIVE = {
  clientId: (env.VITE_MSAL_CLIENT_ID as string | undefined)?.trim() || '',
  authority: (env.VITE_MSAL_AUTHORITY as string | undefined)?.trim() || 'https://login.microsoftonline.com/common',
  redirectUri: (env.VITE_MSAL_REDIRECT_URI as string | undefined)?.trim() || '',
  graphBase: safeGraphBase((env.VITE_GRAPH_BASE as string | undefined)?.trim()),
  /** Alleen voor de geautomatiseerde test: inloggen zonder Microsoft, tegen een nep-Graph op localhost. */
  fakeAuth: env.VITE_AUTH_MODE === 'fake' && /^http:\/\/(localhost|127\.0\.0\.1)/.test(safeGraphBase((env.VITE_GRAPH_BASE as string | undefined)?.trim())),
  testFolderName: 'SHIFT-test',
  defaultLimit: 300,
  maxLimit: 2000,
};

export const liveConfigured = () => Boolean(LIVE.clientId);
