/**
 * Inloggen met een Microsoft-account (Saxion/werk/school of persoonlijk).
 * - OAuth 2.0 authorization code flow met PKCE via MSAL; geen client secret.
 * - Popups (loginPopup/acquireTokenPopup) met een aparte terugkeerpagina (auth-callback.html),
 *   zodat MSAL niet botst met de hash-router van de app.
 * - Tokens staan alleen in sessionStorage (MSAL-cache), nooit in localStorage.
 */
import { LIVE, READ_SCOPES, defaultRedirectUri } from './config';

export type AuthErrorKind =
  | 'cancelled' // student sloot het venster
  | 'popup-blocked'
  | 'consent-denied' // student weigerde toestemming
  | 'admin-consent' // organisatie vereist toestemming van een beheerder (o.a. AADSTS65001/90094)
  | 'interaction-required' // stil vernieuwen lukt niet; opnieuw inloggen nodig
  | 'not-configured'
  | 'other';

export class AuthError extends Error {
  constructor(public kind: AuthErrorKind, message: string = kind, public code?: string) {
    super(message);
    this.name = 'AuthError';
  }
}

/** Zet een MSAL- of Entra-fout om naar een begrijpelijke soort. Puur en getest. */
export function classifyAuthError(e: unknown): AuthError {
  if (e instanceof AuthError) return e;
  const err = (e ?? {}) as { errorCode?: string; errorMessage?: string; message?: string; subError?: string };
  const code = err.errorCode ?? '';
  const text = `${code} ${err.subError ?? ''} ${err.errorMessage ?? ''} ${err.message ?? ''}`;
  if (/AADSTS(65001|90094|90095|900941)|admin_consent|consent_required.*admin|need admin approval|beheerder/i.test(text)) return new AuthError('admin-consent', text, code);
  if (/AADSTS65004|access_denied|consent_declined|declined/i.test(text)) return new AuthError('consent-denied', text, code);
  if (/user_cancelled|user_canceled|popup_window_closed/i.test(text)) return new AuthError('cancelled', text, code);
  if (/popup_window_error|empty_window_error|popup.*blocked/i.test(text)) return new AuthError('popup-blocked', text, code);
  if (/interaction_required|login_required|consent_required|no_account|InteractionRequired/i.test(text)) return new AuthError('interaction-required', text, code);
  return new AuthError('other', text, code);
}

export interface Account {
  name: string;
  username: string;
  /** 'organisatie' = werk-/schoolaccount (bijv. Saxion), 'persoonlijk' = Microsoft-account. */
  kind: 'organisatie' | 'persoonlijk' | 'onbekend';
}

export interface AuthClient {
  signIn(): Promise<Account>;
  account(): Account | null;
  /** Stil een token halen; met interactive=true mag er een popup komen (alleen na een klik). */
  getToken(scopes: readonly string[], opts?: { interactive?: boolean; forceRefresh?: boolean }): Promise<string>;
  /** Heeft de student (in deze sessie) al schrijfrechten gegeven? */
  hasScopes(scopes: readonly string[]): Promise<boolean>;
  /** Verbinding verbreken: tokens en account uit de cache van dit tabblad. */
  disconnect(): Promise<void>;
}

const CONSUMER_TENANT = '9188040d-6c67-4c5b-b112-36a304b66dad';

class MsalAuth implements AuthClient {
  private pca: import('@azure/msal-browser').PublicClientApplication | null = null;
  private ready: Promise<import('@azure/msal-browser').PublicClientApplication> | null = null;

  private async app() {
    if (this.pca) return this.pca;
    this.ready ??= (async () => {
      const { PublicClientApplication } = await import('@azure/msal-browser');
      const pca = new PublicClientApplication({
        auth: { clientId: LIVE.clientId, authority: LIVE.authority, redirectUri: LIVE.redirectUri || defaultRedirectUri() },
        cache: { cacheLocation: 'sessionStorage' },
      });
      await pca.initialize();
      const acc = pca.getActiveAccount() ?? pca.getAllAccounts()[0] ?? null;
      if (acc) pca.setActiveAccount(acc);
      this.pca = pca;
      return pca;
    })();
    return this.ready;
  }

  /** Laadt MSAL alvast (zodat de popup direct na de klik kan openen). */
  async warmUp() {
    await this.app();
  }

  async signIn(): Promise<Account> {
    const pca = await this.app();
    try {
      const r = await pca.loginPopup({ scopes: [...READ_SCOPES], prompt: 'select_account' });
      pca.setActiveAccount(r.account);
      return this.account()!;
    } catch (e) {
      throw classifyAuthError(e);
    }
  }

  account(): Account | null {
    const a = this.pca?.getActiveAccount();
    if (!a) return null;
    return { name: a.name ?? a.username, username: a.username, kind: a.tenantId === CONSUMER_TENANT ? 'persoonlijk' : a.tenantId ? 'organisatie' : 'onbekend' };
  }

  async getToken(scopes: readonly string[], opts: { interactive?: boolean; forceRefresh?: boolean } = {}) {
    const pca = await this.app();
    const account = pca.getActiveAccount();
    if (!account) throw new AuthError('interaction-required', 'Niet ingelogd');
    try {
      const r = await pca.acquireTokenSilent({ scopes: [...scopes], account, forceRefresh: opts.forceRefresh });
      return r.accessToken;
    } catch (e) {
      const err = classifyAuthError(e);
      if (!opts.interactive || (err.kind !== 'interaction-required' && err.kind !== 'other')) throw err;
      try {
        const r = await pca.acquireTokenPopup({ scopes: [...scopes], account });
        return r.accessToken;
      } catch (e2) {
        throw classifyAuthError(e2);
      }
    }
  }

  async hasScopes(scopes: readonly string[]) {
    try {
      await this.getToken(scopes);
      return true;
    } catch {
      return false;
    }
  }

  async disconnect() {
    const pca = await this.app();
    await pca.clearCache();
    pca.setActiveAccount(null);
  }
}

/**
 * Alleen voor de e2e-test (VITE_AUTH_MODE=fake én Graph op localhost): geen Microsoft, vaste nep-tokens.
 * In de test kan schrijftoestemming geweigerd worden via sessionStorage 'fake-auth:deny-write'.
 */
class FakeAuth implements AuthClient {
  private acc: Account | null = sessionStorage.getItem('fake-auth:account') ? { name: 'Testgebruiker', username: 'test@example.invalid', kind: 'persoonlijk' } : null;
  private write = sessionStorage.getItem('fake-auth:write') === '1';
  async signIn() {
    if (sessionStorage.getItem('fake-auth:deny-login') === 'admin') throw new AuthError('admin-consent', 'AADSTS65001', 'AADSTS65001');
    sessionStorage.setItem('fake-auth:account', '1');
    this.acc = { name: 'Testgebruiker', username: 'test@example.invalid', kind: 'persoonlijk' };
    return this.acc;
  }
  account() {
    return this.acc;
  }
  async getToken(scopes: readonly string[], opts: { interactive?: boolean } = {}) {
    if (!this.acc) throw new AuthError('interaction-required');
    if (scopes.includes('Files.ReadWrite')) {
      if (!this.write) {
        if (!opts.interactive) throw new AuthError('interaction-required');
        if (sessionStorage.getItem('fake-auth:deny-write') === '1') throw new AuthError('consent-denied', 'access_denied');
        this.write = true;
        sessionStorage.setItem('fake-auth:write', '1');
      }
      return 'fake-write-token';
    }
    return this.write ? 'fake-write-token' : 'fake-read-token';
  }
  async hasScopes(scopes: readonly string[]) {
    return !scopes.includes('Files.ReadWrite') || this.write;
  }
  async disconnect() {
    for (const k of ['fake-auth:account', 'fake-auth:write']) sessionStorage.removeItem(k);
    this.acc = null;
    this.write = false;
  }
}

let instance: AuthClient | null = null;
export function getAuth(): AuthClient {
  if (!LIVE.clientId) throw new AuthError('not-configured');
  // Directe import.meta.env-vergelijking: in een gewone build valt FakeAuth er helemaal uit.
  instance ??= import.meta.env.VITE_AUTH_MODE === 'fake' && LIVE.fakeAuth ? new FakeAuth() : new MsalAuth();
  return instance;
}

/** Herstel na herladen: alleen als er al een sessie in dit tabblad was. */
export async function restoreAccount(): Promise<Account | null> {
  if (!LIVE.clientId) return null;
  const a = getAuth();
  if (a instanceof MsalAuth) await a.warmUp();
  return a.account();
}
