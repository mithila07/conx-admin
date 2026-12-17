import { useSyncExternalStore } from 'react';
import type { NoteType, SickNoteRequest, SickNoteStatus, Tone } from '../types/contract';

/*
 * The rules for Sick notes (sick-notes-design.md). The pharmacy sees status and payment only:
 * never the patient's answers or the note itself. No approve, decline or edit: those belong to
 * the Healthya clinician.
 */

export const NOTE_TYPE: Record<NoteType, string> = {
  work: 'Sick note for work',
  travel: 'Travel cancellation letter',
  gym: 'Gym cancellation letter',
  'fit-to-return': 'Fit to return letter',
};

export const NOTE_STATUS: Record<SickNoteStatus, { label: string; tone: Tone }> = {
  'with-doctor': { label: 'With doctor', tone: 'info' },
  'waiting-for-patient': { label: 'Waiting for patient', tone: 'warning' },
  issued: { label: 'Issued', tone: 'success' },
  declined: { label: 'Declined', tone: 'neutral' },
};

export const STEP: Record<SickNoteRequest['timeline'][number]['step'], string> = {
  requested: 'Requested and paid',
  'with-doctor': 'With doctor',
  'asked-patient': 'Doctor asked the patient a question',
  'patient-replied': 'Patient replied',
  issued: 'Issued and emailed to the patient',
  declined: 'Declined and refunded',
};

export type NoteView = 'all' | 'in-progress' | 'issued' | 'declined';
export const NOTE_VIEWS: { id: NoteView; label: string; note: string; warn?: boolean }[] = [
  { id: 'all', label: 'All', note: 'Every request in the period, newest first.' },
  { id: 'in-progress', label: 'In progress', note: 'With the doctor or waiting for the patient, whatever the date. Longest waiting first.', warn: true },
  { id: 'issued', label: 'Issued', note: 'Notes emailed to the patient in the period.' },
  { id: 'declined', label: 'Declined', note: 'Not issued. Every declined request is refunded automatically.' },
];

export const inProgress = (r: SickNoteRequest) => r.status === 'with-doctor' || r.status === 'waiting-for-patient';

export function inNoteView(r: SickNoteRequest, v: NoteView, inPeriod: boolean) {
  if (v === 'in-progress') return inProgress(r);
  if (!inPeriod) return false;
  return v === 'all' || r.status === v;
}

const DAY_MS = 86400000;
const dates = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
/** "8–12 Dec · 5 days" */
export function coverText(d: { from: string; to: string }) {
  const f = new Date(`${d.from}T00:00:00`);
  const t = new Date(`${d.to}T00:00:00`);
  const days = Math.round((t.getTime() - f.getTime()) / DAY_MS) + 1;
  const sameMonth = f.getMonth() === t.getMonth();
  const range = d.from === d.to ? dates.format(f) : sameMonth ? `${f.getDate()}–${dates.format(t)}` : `${dates.format(f)} – ${dates.format(t)}`;
  return `${range} · ${days} ${days === 1 ? 'day' : 'days'}`;
}

export const changedDates = (r: SickNoteRequest) => !!r.issued && (r.issued.from !== r.requested.from || r.issued.to !== r.requested.to);

/** Hours waiting since the request, for anything still in progress. */
export function waitingHours(r: SickNoteRequest, now: Date) {
  return inProgress(r) ? (now.getTime() - new Date(r.requestedAt).getTime()) / 3600000 : null;
}

export function waitingText(h: number) {
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} minutes`;
  if (h < 48) return `${Math.round(h)} ${Math.round(h) === 1 ? 'hour' : 'hours'}`;
  return `${Math.round(h / 24)} days`;
}

/* ---------------- Review-only store: resent emails ---------------- */

let resent: Record<string, string[]> = {};
let version = 0;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export function useNoteResends() {
  useSyncExternalStore(subscribe, () => version);
  return resent;
}
export function resendNote(id: string, at: Date) {
  resent = { ...resent, [id]: [...(resent[id] ?? []), at.toISOString()] };
  version += 1;
  listeners.forEach((l) => l());
}
