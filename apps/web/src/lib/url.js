/**
 * Appends query parameters to a path, skipping empty values (undefined, null, and ""),
 * so default views keep clean URLs. Used for both page URLs and API requests.
 * @param {string} path
 * @param {Record<string, string | number | null | undefined>} [query]
 */
export function withQuery(path, query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}
