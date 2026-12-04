// Shared fetch wrapper for the Jadoo API (docs/api.md). Requests are same-origin, so the session cookie is sent.

export class ApiError extends Error {
  /**
   * @param {number} status HTTP status, or 0 when the server could not be reached.
   * @param {string} code Error code from docs/api.md, for example "NOT_FOUND".
   * @param {string} message
   * @param {Record<string, string[]>} [details] Field errors for VALIDATION_ERROR.
   */
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let handleUnauthorized = () => {};

/** Called when a request (other than /auth/*) returns 401, for example when the session expired. */
export function onUnauthorized(handler) {
  handleUnauthorized = handler;
}

/**
 * @param {string} path Path after /api, for example "/trips/123".
 * @param {{ method?: string, body?: unknown, signal?: AbortSignal }} [options]
 * @returns {Promise<any>} The parsed JSON body, or null for 204 responses.
 */
export async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  const multipart = body instanceof FormData;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      headers: body === undefined || multipart ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined || multipart ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (response.ok) return data;

  if (response.status === 401 && !path.startsWith('/auth/')) handleUnauthorized();
  const error = data?.error ?? {};
  throw new ApiError(
    response.status,
    error.code ?? 'INTERNAL_ERROR',
    error.message ?? 'Something went wrong. Please try again.',
    error.details,
  );
}
