import { useCallback, useEffect, useState } from 'react';

const sameDeps = (a, b) => a?.length === b.length && b.every((value, index) => Object.is(value, a[index]));

/**
 * Loads data with `load(signal)` and re-runs it when `deps` change, cancelling the previous request.
 * Reloading the same resource keeps its data. Changing the resource hides old data immediately.
 * reload() is stable and can be passed to mutation callbacks.
 */
export function useApiData(load, deps) {
  const [state, setState] = useState({ deps: null, status: 'loading', data: null, error: null });
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setState(previous => ({ deps: [...deps], status: 'loading', data: sameDeps(previous.deps, deps) ? previous.data : null, error: null }));
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ deps: [...deps], status: 'success', data, error: null });
      },
      (error) => {
        if (!controller.signal.aborted) setState(previous => ({ deps: [...deps], status: 'error',
          data: sameDeps(previous.deps, deps) && (!error.status || error.status >= 500) ? previous.data : null, error }));
      },
    );
    return () => controller.abort();
  }, [...deps, revision]);

  return sameDeps(state.deps, deps)
    ? { ...state, reload }
    : { status: 'loading', data: null, error: null, reload };
}
