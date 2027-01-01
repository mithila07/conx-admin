import { useSyncExternalStore } from 'react';

/**
 * Start a campaign from any page. It opens New campaign at step 1, filled in from the query:
 * service, list, from (a follow-up), draft, source with ids (patients picked on another page) and
 * times. source 'sick-notes', 'nominate' and 'details' ask for something other than a booking (asks.ts).
 */
type State = { go: string | null; toast: string | null };
let state: State = { go: null, toast: null };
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
/** Read once, in the pharmacy manager layout: it does the moving and shows the toast. */
export const useCampaignNav = () => useSyncExternalStore(subscribe, () => state);
export const campaignArrived = () => put({ go: null });
export const startCampaign = (query: Record<string, string | number> = {}) => {
  const q = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
  put({ go: `/pm/campaigns/new${q ? `?${q}` : ''}` });
};
/** Open a campaign that is waiting for approval, at the patients it would go to. */
export const reviewCampaign = (id: string) => put({ go: `/pm/campaigns/all/${id}?tab=audience` });
export const campaignToast = (toast: string | null) => put({ toast });
