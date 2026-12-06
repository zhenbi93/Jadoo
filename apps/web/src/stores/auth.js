import { create } from 'zustand';
import * as authApi from '../api/auth.js';
import { onUnauthorized } from '../api/client.js';

/**
 * Logged-in user. `status` is:
 * - "unknown" before the first check
 * - "loading" while GET /auth/me runs
 * - "authenticated" or "anonymous"
 * - "error" when the server could not be reached
 */
// Incremented by every change to the session. A GET /auth/me response that arrives after a login or
// logout is out of date and is ignored, so a slow check cannot undo a login that already succeeded.
let sessionVersion = 0;

export const useAuth = create((set, get) => ({
  status: 'unknown',
  user: null,
  error: null,

  async load() {
    if (get().status === 'loading') return;
    const version = ++sessionVersion;
    set({ status: 'loading', error: null });
    try {
      const { user } = await authApi.getMe();
      if (version === sessionVersion) set({ status: 'authenticated', user });
    } catch (error) {
      if (version !== sessionVersion) return;
      if (error.status === 401) set({ status: 'anonymous', user: null });
      else set({ status: 'error', user: null, error });
    }
  },

  async login(email, password) {
    const { user } = await authApi.login({ email, password });
    sessionVersion += 1;
    set({ status: 'authenticated', user, error: null });
  },

  /** Creates an account; the server starts a session for it right away. */
  async register(name, email, password) {
    const { user } = await authApi.register({ name, email, password });
    sessionVersion += 1;
    set({ status: 'authenticated', user, error: null });
  },

  async logout() {
    sessionVersion += 1;
    try {
      await authApi.logout();
    } finally {
      set({ status: 'anonymous', user: null, error: null });
    }
  },
}));

// A 401 from any page request means the session ended; RequireAuth then sends the user to the login page.
onUnauthorized(() => {
  sessionVersion += 1;
  useAuth.setState({ status: 'anonymous', user: null });
});
