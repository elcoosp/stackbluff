/**
 * REST client — same contract as the canonical PWA (`/api` prefix, Bearer JWT).
 * The base URL defaults to the canonical backend origin
 * (`getApiBaseUrl` in ./config) and can be overridden via `configureApi`;
 * NitroUI ships its own fetch.
 */

import { getApiBaseUrl } from './config';

export interface ApiConfig {
  baseUrl: string;
  getToken: () => string | null | Promise<string | null>;
}

const DEFAULT_CONFIG: ApiConfig = {
  // Native hosts have no same-origin; default to the canonical backend
  // origin (see ./config — mirrors the Expo mobile app's getApiBaseUrl).
  baseUrl: getApiBaseUrl(),
  getToken: () => null,
};

let config: ApiConfig = { ...DEFAULT_CONFIG };

export function configureApi(next: Partial<ApiConfig>): void {
  config = { ...config, ...next };
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = await config.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${config.baseUrl}/api${endpoint}`, {
    ...options,
    headers: { ...headers, ...(options.headers as Record<string, string> | undefined) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    throw new ApiError(body?.message ?? res.statusText, res.status);
  }
  return res.json() as Promise<T>;
}

export interface AuthResponse {
  token: string;
  user: { id: string; username: string; email: string };
  balance?: number;
}

export const authApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (username: string, email: string, password: string) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    }),
  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, new_password: string) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, new_password }),
    }),
  // GET /api/auth/verify-email?token=… — identical to the PWA's
  // shared/src/auth/api.ts verifyEmail (query-param GET, no body).
  verifyEmail: (token: string) =>
    request<{ message: string }>(`/auth/verify-email?token=${encodeURIComponent(token)}`),
  me: () => request<AuthResponse['user'] & { balance: number }>('/auth/me'),
};

/**
 * Real backend lobby shape (`LobbyTableInfo` in sb-rest-router, consumed
 * identically by the PWA lobby at `apiClient<Table[]>('/lobby')`).
 * Joining a table is a WebSocket `join_table` message (sb-ws-handler),
 * not a REST call — there is no `/tables/{id}/join` endpoint.
 */
export interface LobbyTable {
  table_id: string;
  name: string;
  stake_level: string;
  current_players: number;
  max_players: number;
  status: string;
}

export const lobbyApi = {
  tables: () => request<LobbyTable[]>('/lobby'),
};

export interface TournamentSummary {
  id: string;
  name: string;
  buy_in: number;
  status: string;
  registered_count: number;
  max_players: number;
  starts_at?: string;
}

export const tournamentApi = {
  list: () => request<TournamentSummary[]>('/tournaments'),
  detail: (id: string) => request<TournamentSummary>(`/tournaments/${id}`),
  register: (id: string) => request<void>(`/tournaments/${id}/register`, { method: 'POST' }),
};

export interface ClubSummary {
  id: string;
  name: string;
  member_count: number;
  felt_color?: string;
}

export const clubApi = {
  list: () => request<ClubSummary[]>('/clubs'),
  detail: (id: string) => request<ClubSummary>(`/clubs/${id}`),
  join: (code: string) =>
    request<ClubSummary>('/clubs/join', { method: 'POST', body: JSON.stringify({ code }) }),
};

export interface Mission {
  id: string;
  title: string;
  progress: number;
  target: number;
  reward_chips: number;
  claimed: boolean;
}

export const progressionApi = {
  missions: () => request<Mission[]>('/missions'),
  claimMission: (id: string) => request<void>(`/missions/${id}/claim`, { method: 'POST' }),
};
