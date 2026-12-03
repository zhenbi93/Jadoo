import { useEffect, useState } from 'react';

/**
 * Loads data with `load(signal)` and re-runs it when `deps` change, cancelling the previous request.
 * While reloading, the previous data stays available so the page does not flash.
 * @returns {{ status: 'loading' | 'success' | 'error', data: any, error: import('../api/client.js').ApiError | null }}
 */
export function useApiData(load, deps) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ status: 'loading', data: previous.data, error: null }));
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: 'success', data, error: null });
      },
      (error) => {
        if (!controller.signal.aborted) setState({ status: 'error', data: null, error });
      },
    );
    return () => controller.abort();
  }, deps);

  return state;
}
