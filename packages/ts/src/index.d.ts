export interface DiscoveryDocument {
  spec_version: string;
  provider_name?: string;
  issuer: string;
  api_base: string;
  authorization_endpoint: string;
  token_endpoint?: string;
  token_info_endpoint?: string;
  manage_tokens_url?: string;
  profiles_supported: Array<'lite' | 'pkce' | string>;
  code_challenge_methods_supported?: string[];
  transports_supported?: string[];
  currency?: string;
}

export interface TokenExchangeResult {
  api_key: string;
  api_base: string;
  token_name?: string;
  group?: string;
  currency?: string;
  unlimited_quota?: boolean;
  remaining_quota?: number | null;
  expires_at?: number | null;
  models?: string[];
}

export interface TokenInfo {
  status: 'active' | 'expired' | string;
  token_name: string;
  group: string;
  currency: string;
  unlimited_quota: boolean;
  remaining_quota: number | null;
  used_quota: number;
  expires_at: number | null;
  models: string[];
  manage_url?: string;
}

export class SiwnaError extends Error {
  status?: number;
  code?: string;
  constructor(message: string, opts?: { status?: number; code?: string });
}

export function normalizeSiteUrl(site: string): string;
export function discover(site: string, opts?: { fetchImpl?: typeof fetch; signal?: AbortSignal }): Promise<DiscoveryDocument>;
export function createPkce(): { codeVerifier: string; codeChallenge: string; codeChallengeMethod: 'S256' };
export function createState(): string;
export function buildAuthorizeUrl(discovery: DiscoveryDocument, options?: {
  app?: string;
  appName?: string;
  redirectUri?: string;
  state?: string;
  profile?: 'lite' | 'pkce';
  codeChallenge?: string;
  codeChallengeMethod?: 'S256';
  defaultQuota?: number;
  expiresInDays?: number;
  models?: string[];
  group?: string;
}): string;
export function exchangeCode(discovery: DiscoveryDocument, opts: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}): Promise<TokenExchangeResult>;
export function getTokenInfo(discoveryOrEndpoint: DiscoveryDocument | string, apiKey: string, opts?: { fetchImpl?: typeof fetch; signal?: AbortSignal }): Promise<TokenInfo>;
export function loginWithLoopback(discovery: DiscoveryDocument, options?: {
  app?: string;
  appName?: string;
  defaultQuota?: number;
  expiresInDays?: number;
  models?: string[];
  group?: string;
  timeoutMs?: number;
  onAuthorizeUrl?: (authUrl: string, redirectUri: string) => void | Promise<void>;
  fetchImpl?: typeof fetch;
}): Promise<TokenExchangeResult>;
