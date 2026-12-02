import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads data from a SOAP operation and tracks loading / error state.
 *
 *   const { data, loading, error, refetch } = useSoapQuery(() => doctorApi.list(), []);
 *
 * - `deps` works like the dependency list of useEffect: the query re-runs when they change.
 * - `enabled: false` postpones the query (for example until an id is known).
 * - `refetch()` reloads quietly, keeping the current data on screen;
 *   `refetch({ silent: false })` shows the loading state again.
 * - Answers that arrive out of order are ignored, so fast typing in a search
 *   box can never show stale results.
 */
export function useSoapQuery(fetcher, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ data: undefined, loading: enabled, error: null });
  const latestRequest = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const run = useCallback(async ({ silent = false } = {}) => {
    const requestId = ++latestRequest.current;
    if (!silent) setState((previous) => ({ ...previous, loading: true, error: null }));
    try {
      const data = await fetcherRef.current();
      if (requestId === latestRequest.current) setState({ data, loading: false, error: null });
      return data;
    } catch (error) {
      if (requestId === latestRequest.current) {
        setState((previous) => ({ data: silent ? previous.data : undefined, loading: false, error }));
      }
      return undefined;
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      latestRequest.current += 1;
      setState({ data: undefined, loading: false, error: null });
      return;
    }
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, run, ...deps]);

  const refetch = useCallback((options = { silent: true }) => run(options), [run]);
  const setData = useCallback((updater) => {
    setState((previous) => ({
      ...previous,
      data: typeof updater === 'function' ? updater(previous.data) : updater,
    }));
  }, []);

  return { ...state, refetch, setData };
}
