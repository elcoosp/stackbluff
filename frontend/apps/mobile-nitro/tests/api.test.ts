import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { ApiError, authApi, clubApi, configureApi, lobbyApi } from '../src/lib/api';
import { useAuthStore } from '../src/stores/authStore';

const realFetch = globalThis.fetch;

interface RecordedCall {
  url: string;
  init: RequestInit;
}

let calls: RecordedCall[] = [];
let nextBody: unknown = {};
let nextStatus = 200;

function stubFetch(): void {
  calls = [];
  (globalThis as { fetch: typeof fetch }).fetch = (async (url: unknown, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const body = typeof nextBody === 'string' ? nextBody : JSON.stringify(nextBody);
    return new Response(body, { status: nextStatus });
  }) as typeof fetch;
}

describe('api client', () => {
  beforeEach(() => {
    stubFetch();
    nextStatus = 200;
    nextBody = {};
    configureApi({ baseUrl: 'http://api.test', getToken: () => 'tok-123' });
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    configureApi({ baseUrl: '', getToken: () => null });
    useAuthStore.getState().logout();
  });

  it('prefixes /api and sends the bearer token as JSON', async () => {
    nextBody = [];
    await lobbyApi.tables();
    expect(calls).toHaveLength(1);
    // Canonical lobby contract: GET /lobby (LobbyTableInfo), reached via
    // the /api prefix exactly like the PWA shared client.
    expect(calls[0]!.url).toBe('http://api.test/api/lobby');
    const headers = calls[0]!.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer tok-123');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('throws ApiError with the server message on failure', async () => {
    nextStatus = 401;
    nextBody = { message: 'Bad credentials' };
    const err = await authApi.login('a@b.c', 'x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(401);
    expect((err as ApiError).message).toBe('Bad credentials');
  });

  it('auth store login hydrates user, token and future auth headers', async () => {
    nextBody = { token: 'tok-abc', user: { id: 'u1', username: 'hero', email: 'h@x.y' }, balance: 250 };
    await useAuthStore.getState().login('h@x.y', 'pw');
    const state = useAuthStore.getState();
    expect(state.token).toBe('tok-abc');
    expect(state.user?.balance).toBe(250);
    expect(state.error).toBeNull();

    nextBody = [];
    await clubApi.list();
    const headers = calls[calls.length - 1]!.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer tok-abc');
  });

  it('auth store surfaces login errors without a session', async () => {
    nextStatus = 401;
    nextBody = { message: 'Bad credentials' };
    await expect(useAuthStore.getState().login('h@x.y', 'nope')).rejects.toBeInstanceOf(ApiError);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().error).toBe('Bad credentials');
  });
});
