import { useSyncExternalStore } from 'react';

/**
 * The invite sheet opens over whatever page you're on. The query says how it is filled in:
 * service, list, from (a follow-up), draft, review (an approval), source and count, times.
 * source 'sick-notes' tells everyone who said yes to offers: no list, and no appointment to book.
 */
type State = { query: string | null; toast: string | null };
let state: State = { query: null, toast: null };
const subs = new Set<() => void>();
const put = (p: Partial<State>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const useInviteSheet = () => useSyncExternalStore(subscribe, () => state);
export const openInvite = (query: Record<string, string | number> | string = '') => put({ query: typeof query === 'string' ? query : new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString() });
export const closeInvite = (toast?: string) => put({ query: null, ...(toast ? { toast } : {}) });
export const recallToast = (toast: string | null) => put({ toast });
