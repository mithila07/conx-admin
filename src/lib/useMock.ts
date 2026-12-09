import { useCallback, useEffect, useState } from 'react';
import type { LoadState } from '../types/contract';

/**
 * Reads typed mock JSON from /src/mocks. Swapping in the real API later only changes this hook.
 *
 * Review aid: add ?state=loading | empty | error to any page URL to force that state,
 * so every data component can be checked without breaking the data.
 */
const files = import.meta.glob<{ default: unknown }>('../mocks/**/*.json');

export type MockResult<T> = {
  state: LoadState;
  data: T | null;
  retry: () => void;
};

const SIMULATED_LATENCY_MS = 450;

export function forcedState(): LoadState | null {
  const s = new URLSearchParams(window.location.search).get('state');
  return s === 'loading' || s === 'empty' || s === 'error' ? s : null;
}

/** `reloadKey`: change it (branch, period) to load again, the way a real query would refetch. */
export function useMock<T>(name: string, reloadKey = ''): MockResult<T> {
  const [state, setState] = useState<LoadState>('loading');
  const [data, setData] = useState<T | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const forced = forcedState();
    setState('loading');

    if (forced === 'loading') return;

    const load = files[`../mocks/${name}.json`];
    const timer = setTimeout(async () => {
      try {
        if (forced === 'error' || !load) throw new Error(`No mock named ${name}`);
        const mod = await load();
        if (cancelled) return;
        setData(mod.default as T);
        setState(forced === 'empty' ? 'empty' : 'ready');
      } catch {
        if (!cancelled) setState('error');
      }
    }, SIMULATED_LATENCY_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [name, reloadKey, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, data, retry };
}
