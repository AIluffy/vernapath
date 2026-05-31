import { getAiProviderCredentials, setAiProviderCredentials } from "~/lib/domains/ai/credentials";
import type { AiProviderCredentialEntry, AiProviderOAuthCredential } from "~/lib/domains/ai/types";

export const OPENAI_OAUTH_PROVIDER_ID = "openai";
export const OPENAI_OAUTH_CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann";
export const OPENAI_OAUTH_AUTHORIZE_URL = "https://auth.openai.com/oauth/authorize";
export const OPENAI_OAUTH_TOKEN_URL = "https://auth.openai.com/oauth/token";
export const OPENAI_OAUTH_ISSUER = "https://auth.openai.com";
export const OPENAI_OAUTH_SCOPE = "openid profile email offline_access";
export const OPENAI_CODEX_BASE_URL = "https://chatgpt.com/backend-api";
export const OPENAI_CODEX_RESPONSES_PATH = "/codex/responses";
export const OPENAI_CODEX_ORIGINATOR = "codex_cli_rs";
export const OPENAI_CODEX_ACCOUNT_ID_CLAIM = "https://api.openai.com/auth";

const OAUTH_REDIRECT_PATH = "oauth/openai";
const TOKEN_REFRESH_SKEW_MS = 60_000;
const DEVICE_AUTH_TIMEOUT_MS = 15 * 60 * 1000;

interface BrowserIdentityApi {
  getRedirectURL(path?: string): string;
  launchWebAuthFlow(details: { url: string; interactive: boolean }): Promise<string | undefined>;
}

export interface OpenAiOAuthDeviceAuthorization {
  verificationUrl: string;
  userCode: string;
  deviceAuthId: string;
  intervalSeconds: number;
  expiresAt: string;
}

interface OpenAiOAuthTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
  id_token?: string;
}

interface OpenAiDeviceUserCodeResponse {
  device_auth_id?: string;
  user_code?: string;
  usercode?: string;
  interval?: string | number;
}

interface OpenAiDeviceTokenResponse {
  authorization_code?: string;
  code_challenge?: string;
  code_verifier?: string;
}

export class OpenAiOAuthPopupUnavailableError extends Error {
  constructor(message = "OpenAI OAuth popup could not complete with the extension redirect URL.") {
    super(message);
    this.name = "OpenAiOAuthPopupUnavailableError";
  }
}

function getBrowserIdentityApi(): BrowserIdentityApi | null {
  return (
    (globalThis as typeof globalThis & { browser?: { identity?: BrowserIdentityApi } }).browser
      ?.identity ?? null
  );
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(value: string): string {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function createRandomBase64Url(bytes = 32): string {
  const values = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(values);
  return base64UrlEncode(values);
}

export async function createOpenAiOAuthPkcePair(): Promise<{
  codeVerifier: string;
  codeChallenge: string;
}> {
  const codeVerifier = createRandomBase64Url(64);
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(codeVerifier),
  );

  return {
    codeVerifier,
    codeChallenge: base64UrlEncode(new Uint8Array(digest)),
  };
}

export function extractOpenAiAccountId(token: string | undefined): string | undefined {
  if (!token) {
    return undefined;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(token.split(".")[1] ?? "")) as Record<
      string,
      unknown
    >;
    const authClaim = payload[OPENAI_CODEX_ACCOUNT_ID_CLAIM];
    if (authClaim && typeof authClaim === "object") {
      const accountId = (authClaim as Record<string, unknown>).chatgpt_account_id;
      if (typeof accountId === "string" && accountId.trim()) {
        return accountId;
      }
    }

    const fallbackAccountId = payload.chatgpt_account_id ?? payload.account_id;
    return typeof fallbackAccountId === "string" && fallbackAccountId.trim()
      ? fallbackAccountId
      : undefined;
  } catch {
    return undefined;
  }
}

function createAuthorizationUrl(input: {
  redirectUri: string;
  codeChallenge: string;
  state: string;
}): string {
  const url = new URL(OPENAI_OAUTH_AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", OPENAI_OAUTH_CLIENT_ID);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("scope", OPENAI_OAUTH_SCOPE);
  url.searchParams.set("code_challenge", input.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("state", input.state);
  url.searchParams.set("id_token_add_organizations", "true");
  url.searchParams.set("codex_cli_simplified_flow", "true");
  url.searchParams.set("originator", OPENAI_CODEX_ORIGINATOR);
  return url.toString();
}

function parseAuthorizationCallback(callbackUrl: string, expectedState: string): string {
  const url = new URL(callbackUrl);
  const error = url.searchParams.get("error");
  if (error) {
    throw new Error(`OpenAI OAuth failed: ${error}.`);
  }

  const state = url.searchParams.get("state");
  if (state !== expectedState) {
    throw new Error("OpenAI OAuth state mismatch.");
  }

  const code = url.searchParams.get("code");
  if (!code) {
    throw new Error("OpenAI OAuth did not return an authorization code.");
  }

  return code;
}

async function exchangeOpenAiAuthorizationCode(
  code: string,
  codeVerifier: string,
  redirectUri: string,
  existing?: AiProviderOAuthCredential,
): Promise<AiProviderOAuthCredential> {
  const response = await fetch(OPENAI_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: OPENAI_OAUTH_CLIENT_ID,
      code,
      code_verifier: codeVerifier,
      redirect_uri: redirectUri,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI OAuth token exchange failed with status ${response.status}.`);
  }

  return tokenResponseToCredential(await response.json(), existing);
}

function tokenResponseToCredential(
  response: OpenAiOAuthTokenResponse,
  existing?: AiProviderOAuthCredential,
): AiProviderOAuthCredential {
  const accessToken = response.access_token?.trim();
  if (!accessToken) {
    throw new Error("OpenAI OAuth token response did not include an access token.");
  }

  const expiresAt =
    typeof response.expires_in === "number"
      ? new Date(Date.now() + response.expires_in * 1000).toISOString()
      : existing?.expiresAt;
  const accountId =
    extractOpenAiAccountId(accessToken) ??
    extractOpenAiAccountId(response.id_token) ??
    existing?.accountId;

  return {
    provider: "openai",
    accessToken,
    refreshToken: response.refresh_token?.trim() || existing?.refreshToken,
    expiresAt,
    tokenType: "Bearer",
    scope: response.scope?.trim() || existing?.scope,
    accountId,
  };
}

async function saveOpenAiOAuthCredential(oauth: AiProviderOAuthCredential): Promise<void> {
  const current = await getAiProviderCredentials(OPENAI_OAUTH_PROVIDER_ID);
  await setAiProviderCredentials(OPENAI_OAUTH_PROVIDER_ID, {
    ...current,
    oauth,
    authMode: "oauth",
  });
}

export async function connectOpenAiOAuthWithPopup(): Promise<AiProviderOAuthCredential> {
  const identity = getBrowserIdentityApi();
  if (!identity) {
    throw new OpenAiOAuthPopupUnavailableError("Browser identity API is unavailable.");
  }

  const redirectUri = identity.getRedirectURL(OAUTH_REDIRECT_PATH);
  const pkce = await createOpenAiOAuthPkcePair();
  const state = createRandomBase64Url(16);
  const authUrl = createAuthorizationUrl({
    redirectUri,
    codeChallenge: pkce.codeChallenge,
    state,
  });

  let callbackUrl: string | undefined;
  try {
    callbackUrl = await identity.launchWebAuthFlow({
      url: authUrl,
      interactive: true,
    });
  } catch (error) {
    throw new OpenAiOAuthPopupUnavailableError(error instanceof Error ? error.message : undefined);
  }

  if (!callbackUrl) {
    throw new OpenAiOAuthPopupUnavailableError();
  }

  const code = parseAuthorizationCallback(callbackUrl, state);
  const oauth = await exchangeOpenAiAuthorizationCode(code, pkce.codeVerifier, redirectUri);
  await saveOpenAiOAuthCredential(oauth);
  return oauth;
}

export async function requestOpenAiDeviceAuthorization(): Promise<OpenAiOAuthDeviceAuthorization> {
  const response = await fetch(`${OPENAI_OAUTH_ISSUER}/api/accounts/deviceauth/usercode`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: OPENAI_OAUTH_CLIENT_ID,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI device authorization failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as OpenAiDeviceUserCodeResponse;
  const deviceAuthId = payload.device_auth_id?.trim();
  const userCode = (payload.user_code ?? payload.usercode)?.trim();
  if (!deviceAuthId || !userCode) {
    throw new Error("OpenAI device authorization response was missing a device code.");
  }

  const intervalValue = Number(payload.interval ?? 5);
  return {
    verificationUrl: `${OPENAI_OAUTH_ISSUER}/codex/device`,
    userCode,
    deviceAuthId,
    intervalSeconds: Number.isFinite(intervalValue) && intervalValue > 0 ? intervalValue : 5,
    expiresAt: new Date(Date.now() + DEVICE_AUTH_TIMEOUT_MS).toISOString(),
  };
}

async function waitForDevicePoll(intervalSeconds: number): Promise<void> {
  await new Promise((resolve) => {
    globalThis.setTimeout(resolve, Math.max(1, intervalSeconds) * 1000);
  });
}

async function pollOpenAiDeviceAuthorizationCode(
  authorization: OpenAiOAuthDeviceAuthorization,
): Promise<OpenAiDeviceTokenResponse> {
  const deadline = Date.now() + DEVICE_AUTH_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const response = await fetch(`${OPENAI_OAUTH_ISSUER}/api/accounts/deviceauth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        device_auth_id: authorization.deviceAuthId,
        user_code: authorization.userCode,
      }),
    });

    if (response.ok) {
      return (await response.json()) as OpenAiDeviceTokenResponse;
    }

    if (response.status !== 403 && response.status !== 404) {
      throw new Error(`OpenAI device authorization failed with status ${response.status}.`);
    }

    await waitForDevicePoll(authorization.intervalSeconds);
  }

  throw new Error("OpenAI device authorization timed out.");
}

export async function completeOpenAiDeviceAuthorization(
  authorization: OpenAiOAuthDeviceAuthorization,
): Promise<AiProviderOAuthCredential> {
  const tokenResponse = await pollOpenAiDeviceAuthorizationCode(authorization);
  if (!tokenResponse.authorization_code || !tokenResponse.code_verifier) {
    throw new Error("OpenAI device authorization did not return a token exchange code.");
  }

  const oauth = await exchangeOpenAiAuthorizationCode(
    tokenResponse.authorization_code,
    tokenResponse.code_verifier,
    `${OPENAI_OAUTH_ISSUER}/deviceauth/callback`,
  );
  await saveOpenAiOAuthCredential(oauth);
  return oauth;
}

export function isOpenAiOAuthRefreshRequired(oauth: AiProviderOAuthCredential): boolean {
  if (!oauth.refreshToken) {
    return false;
  }

  const expiresAt = oauth.expiresAt ? Date.parse(oauth.expiresAt) : Number.NaN;
  return !Number.isFinite(expiresAt) || expiresAt - Date.now() <= TOKEN_REFRESH_SKEW_MS;
}

export async function refreshOpenAiOAuthCredential(
  oauth: AiProviderOAuthCredential,
): Promise<AiProviderOAuthCredential> {
  if (!oauth.refreshToken) {
    throw new Error("OpenAI OAuth credential cannot be refreshed without a refresh token.");
  }

  const response = await fetch(OPENAI_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: oauth.refreshToken,
      client_id: OPENAI_OAUTH_CLIENT_ID,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI OAuth token refresh failed with status ${response.status}.`);
  }

  const refreshed = tokenResponseToCredential(await response.json(), oauth);
  await saveOpenAiOAuthCredential(refreshed);
  return refreshed;
}

export async function getFreshOpenAiOAuthCredential(
  oauth: AiProviderOAuthCredential,
): Promise<AiProviderOAuthCredential> {
  return isOpenAiOAuthRefreshRequired(oauth) ? refreshOpenAiOAuthCredential(oauth) : oauth;
}

export function shouldUseOpenAiOAuthCredential(
  providerId: string,
  credentials: AiProviderCredentialEntry | null | undefined,
): credentials is AiProviderCredentialEntry & { oauth: AiProviderOAuthCredential } {
  return Boolean(
    providerId === OPENAI_OAUTH_PROVIDER_ID &&
    credentials?.oauth?.accessToken &&
    (credentials.authMode === "oauth" || !credentials.apiKey),
  );
}
