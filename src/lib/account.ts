import { useSyncExternalStore } from 'react';
import type { FeatureRequest, IssueReport, Profile } from '../types/contract';

/*
 * Account and help (account-and-help-design.md). A review-only store so reports, requests and
 * profile changes can be tried on the mock. Issue reports are a record: they can't be deleted,
 * and editing only adds information.
 */

export const IMPACT: Record<IssueReport['impact'], string> = { blocking: "I can't work", slows: 'It slows me down', minor: 'Minor' };
export const ISSUE_STATUS: Record<IssueReport['status'], { label: string; tone: 'info' | 'warning' | 'success' | 'neutral' }> = {
  received: { label: 'Received', tone: 'neutral' },
  investigating: { label: 'Investigating', tone: 'info' },
  fixed: { label: 'Fixed', tone: 'success' },
  closed: { label: 'Closed', tone: 'neutral' },
};
export const REQUEST_STATUS: Record<FeatureRequest['status'], { label: string; tone: 'info' | 'warning' | 'success' | 'neutral' }> = {
  received: { label: 'Received', tone: 'neutral' },
  planned: { label: 'Planned', tone: 'info' },
  done: { label: 'Done', tone: 'success' },
  'not-planned': { label: 'Not planned', tone: 'neutral' },
};
export const HOW_OFTEN = ['Every day', 'Every week', 'Every month', 'Now and then'];
export const LOCK_OPTIONS = [5, 15, 30, 60];

type Store = {
  issues: IssueReport[];
  notes: Record<string, IssueReport['replies']>;
  requests: FeatureRequest[];
  profile: Partial<Profile> | null;
  signedOut: string[];
};
let store: Store = { issues: [], notes: {}, requests: [], profile: null, signedOut: [] };
const listeners = new Set<() => void>();
const set = (next: Partial<Store>) => {
  store = { ...store, ...next };
  listeners.forEach((l) => l());
};
export const useAccountStore = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
  );

export const addIssue = (r: IssueReport) => set({ issues: [r, ...store.issues] });
export const addIssueNote = (id: string, body: string, from: string) =>
  set({ notes: { ...store.notes, [id]: [...(store.notes[id] ?? []), { at: new Date().toISOString(), from, body }] } });
export const addRequest = (r: FeatureRequest) => set({ requests: [r, ...store.requests] });
export const saveProfile = (p: Partial<Profile>) => set({ profile: { ...store.profile, ...p } });
export const signOutDevice = (id: string) => set({ signedOut: [...store.signedOut, id] });

/* ---------------- Page context for Report an issue ---------------- */

const FROM = 'conx.help.from';
/** The last page outside Help, attached to an issue report. */
export function rememberPage(path: string) {
  if (!path.startsWith('/pm/help') && !path.startsWith('/pm/account')) sessionStorage.setItem(FROM, path);
}
export const lastPage = () => sessionStorage.getItem(FROM) ?? '/pm/home';

/** "Chrome 131 on Windows", from the browser's own description of itself. */
export function browserName() {
  const ua = navigator.userAgent;
  const m = /(Edg|Chrome|Firefox|Version)\/(\d+)/.exec(ua);
  const name = !m ? 'Browser' : m[1] === 'Edg' ? 'Edge' : m[1] === 'Version' ? 'Safari' : m[1];
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? (/iPad|iPhone/.test(ua) ? 'iOS' : 'macOS') : /Android/.test(ua) ? 'Android' : /Linux/.test(ua) ? 'Linux' : 'another system';
  return `${name}${m ? ` ${m[2]}` : ''} on ${os}`;
}

/** What a page path is called, for the report's "Page" line. */
export function pageName(path: string) {
  const [, , section, id] = path.split('?')[0].split('/');
  const names: Record<string, string> = {
    home: 'Home',
    patients: 'Patients',
    appointments: 'Appointments',
    orders: 'Orders',
    'sick-notes': 'Sick notes',
    communications: 'Communications',
    payments: 'Payments',
    reports: 'Reports',
    settings: 'Settings',
    recall: 'Recall',
  };
  const base = names[section] ?? 'ConX admin';
  return id ? `${base} › ${decodeURIComponent(id)}` : base;
}
