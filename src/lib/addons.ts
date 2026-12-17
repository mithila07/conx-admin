/**
 * Which paid add-ons this branch has. Sick notes is the only one so far (sick-notes-design.md).
 * Review aid: add ?sicknotes=off (or on) to any URL to see the branch without the add-on.
 * The choice is kept for the browser session, so it survives moving between pages.
 */
const KEY = 'conx.addon.sicknotes';

export function sickNotesActive(): boolean {
  const q = new URLSearchParams(window.location.search).get('sicknotes');
  if (q === 'off' || q === 'on') sessionStorage.setItem(KEY, q);
  return sessionStorage.getItem(KEY) !== 'off';
}

/**
 * Recall (recall-design.md), a paid add-on. Review aid: ?recall=off shows the branch without it
 * (Opportunities read only, with Request); ?recall=requested shows it asked for; ?recall=on puts it back.
 */
const RECALL = 'conx.addon.recall';
export type RecallState = 'in-use' | 'requested' | 'not-in-use';

export function recallState(): RecallState {
  const q = new URLSearchParams(window.location.search).get('recall');
  if (q === 'off' || q === 'on' || q === 'requested') sessionStorage.setItem(RECALL, q);
  const v = sessionStorage.getItem(RECALL);
  return v === 'off' ? 'not-in-use' : v === 'requested' ? 'requested' : 'in-use';
}

export const recallActive = () => recallState() === 'in-use';

/** Request Recall from the read-only page. Kept for the browser session. */
export function requestRecall() {
  sessionStorage.setItem(RECALL, 'requested');
}
