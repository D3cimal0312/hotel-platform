import { useCallback, useEffect, useRef, useState } from 'react';

// Runs an async function whenever the dependencies change and tracks loading and error state.
export function useFetch(fn, deps) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    fnRef.current()
      .then((data) => { if (!cancelled) setState({ data, error: '', loading: false }); })
      .catch((err) => { if (!cancelled) setState((s) => ({ data: s.data, error: err.message, loading: false })); });
    return () => { cancelled = true; };
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}