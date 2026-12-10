import { create } from 'zustand';
import { authApi, configureApi } from '../lib/api';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  balance: number;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  hydrate: (user: AuthUser, token: string) => void;
}

export const useAuthStore = create<AuthState>((set) => {
  const applySession = (token: string, user: { id: string; username: string; email: string }, balance = 0) => {
    configureApi({ getToken: () => token });
    set({
      token,
      user: { ...user, balance },
      loading: false,
      error: null,
    });
  };

  return {
    user: null,
    token: null,
    loading: false,
    error: null,

    login: async (email, password) => {
      set({ loading: true, error: null });
      try {
        const res = await authApi.login(email, password);
        applySession(res.token, res.user, res.balance ?? 0);
      } catch (err) {
        set({ loading: false, error: err instanceof Error ? err.message : 'Login failed' });
        throw err;
      }
    },

    register: async (username, email, password) => {
      set({ loading: true, error: null });
      try {
        const res = await authApi.register(username, email, password);
        applySession(res.token, res.user, res.balance ?? 0);
      } catch (err) {
        set({ loading: false, error: err instanceof Error ? err.message : 'Registration failed' });
        throw err;
      }
    },

    logout: () => {
      configureApi({ getToken: () => null });
      set({ user: null, token: null, error: null });
    },

    hydrate: (user, token) => {
      configureApi({ getToken: () => token });
      set({ user, token, loading: false, error: null });
    },
  };
});
