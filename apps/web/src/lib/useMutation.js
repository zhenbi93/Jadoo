import { useRef, useState } from 'react';

/** Shared save/error state for small forms. Completion is separate from request failure. */
export function useMutation() {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  async function run(action, onSuccess) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    let result;
    try {
      result = await action();
    } catch (failure) {
      setError(failure);
      return;
    } finally {
      busy.current = false;
      setPending(false);
    }
    onSuccess?.(result);
  }
  return { pending, error, run, clearError: () => setError(null) };
}
