import { request } from './client.js';

/** @returns {Promise<{ user: object }>} Rejects with status 401 when not logged in. */
export const getMe = (signal) => request('/auth/me', { signal });

/** @param {{ email: string, password: string }} credentials */
export const login = (credentials) => request('/auth/login', { method: 'POST', body: credentials });

/** @param {{ name: string, email: string, password: string }} account */
export const register = (account) => request('/auth/register', { method: 'POST', body: account });

export const logout = () => request('/auth/logout', { method: 'POST' });
