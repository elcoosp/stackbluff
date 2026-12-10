import { afterEach, describe, expect, it } from 'bun:test';
import { getApiBaseUrl, getWsBaseUrl } from '../src/lib/config';

type EnvLike = Record<string, string | undefined>;
const env = process.env as unknown as EnvLike;
const original = env.STACKBLUFF_API_URL;

afterEach(() => {
  if (original === undefined) delete env.STACKBLUFF_API_URL;
  else env.STACKBLUFF_API_URL = original;
});

describe('config', () => {
  it('defaults to the canonical production backend origin (Expo parity)', () => {
    delete env.STACKBLUFF_API_URL;
    expect(getApiBaseUrl()).toBe('https://stackbluff.com');
    expect(getWsBaseUrl()).toBe('wss://stackbluff.com');
  });

  it('honours STACKBLUFF_API_URL override (emulator dev)', () => {
    env.STACKBLUFF_API_URL = 'http://localhost:3000/';
    expect(getApiBaseUrl()).toBe('http://localhost:3000');
    expect(getWsBaseUrl()).toBe('ws://localhost:3000');
  });

  it('ignores a blank override', () => {
    env.STACKBLUFF_API_URL = '   ';
    expect(getApiBaseUrl()).toBe('https://stackbluff.com');
  });
});
