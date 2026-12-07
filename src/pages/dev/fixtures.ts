/**
 * Sample data for the component check screen only.
 * All names and figures are made up (31 booked, 30 attended, 28 saved).
 * Anything beyond the export is sample data, labelled as such on screen.
 */
import type { ActionItem, Metric } from '../../types/contract';
import type { FunnelStage } from '../../components/data/FunnelChart';
import type { Product } from '../../components/data/ProductList';
import type { Goal, WeekMark } from '../../components/data/GoalsAndStreak';
import type { Milestone } from '../../components/data/MilestoneShelf';
import type { SetupStep } from '../../components/data/SetupChecklist';

export const metrics: Record<string, Metric> = {
  consultations: {
    id: 'consultations',
    label: 'Consultations',
    value: 28,
    unit: 'count',
    higherIsBetter: true,
    compareValue: 19,
    compareLabel: 'last week',
  },
  dna: {
    id: 'dna-rate',
    label: 'DNA rate',
    value: 3.2,
    unit: 'percent',
    higherIsBetter: false,
    compareValue: 5.4,
    compareLabel: 'group average',
  },
  dnaWorse: {
    id: 'dna-rate',
    label: 'DNA rate',
    value: 7.1,
    unit: 'percent',
    higherIsBetter: false,
    compareValue: 5.4,
    compareLabel: 'group average',
  },
  outcome: {
    id: 'outcome-recorded',
    label: 'Outcome recorded',
    value: 82.1,
    unit: 'percent',
    higherIsBetter: true,
    compareValue: 84.2,
    compareLabel: 'group average',
  },
  income: {
    id: 'income',
    label: 'Service income',
    value: 1240,
    unit: 'gbp',
    higherIsBetter: true,
    compareValue: 1105,
    compareLabel: 'last week',
  },
  followUp: {
    id: 'follow-up',
    label: 'Follow-up booked',
    value: null,
    unit: 'percent',
    higherIsBetter: true,
    compareValue: null,
    compareLabel: 'group average',
  },
  seats: {
    id: 'seats-used',
    label: 'Seats used',
    value: 17,
    unit: 'percent',
    higherIsBetter: true,
    compareValue: 17,
    compareLabel: 'last month',
  },
};

export const pmActions: ActionItem[] = [
  { id: 'a1', title: '2 consultations started but not saved', count: 2, valueGbp: 70, severity: 'critical', href: '/pm/appointments?filter=unsaved' },
  { id: 'a2', title: '3 questionnaires waiting for review', count: 3, valueGbp: 105, severity: 'warning', href: '/pm/appointments?tab=questionnaires' },
  { id: 'a3', title: "1 patient didn't attend: rebook", count: 1, valueGbp: 35, severity: 'warning', href: '/pm/appointments?filter=dna' },
  { id: 'a4', title: '2 unpaid orders overdue', count: 2, valueGbp: 6, severity: 'info', href: '/pm/orders?filter=overdue' },
];

export const adminActions: ActionItem[] = [
  { id: 's1', title: '3 failed payments', count: 3, severity: 'critical', team: 'finance', href: '/admin/finance?filter=failed', ageDays: 4 },
  { id: 's2', title: '2 safety alerts waiting', count: 2, severity: 'critical', team: 'clinical', href: '/admin/clinical-team?filter=alerts', ageDays: 1 },
  { id: 's3', title: '2 setups stalled', count: 2, severity: 'warning', team: 'support', href: '/admin/support-setup?filter=stalled', ageDays: 9 },
  { id: 's4', title: '4 product requests waiting', count: 4, severity: 'warning', team: 'support', href: '/admin/support-help-desk?filter=requests', ageDays: 2 },
  { id: 's5', title: '12 branches with no activity for 2 weeks', count: 12, severity: 'info', team: 'support', href: '/admin/clients?filter=inactive', ageDays: 14 },
  { id: 's6', title: '1 invoice disputed', count: 1, severity: 'info', team: 'finance', href: '/admin/finance?filter=disputed', ageDays: 3 },
];

export const services = [
  { name: 'Pharmacy First', value: 12, compare: 9 },
  { name: 'Blood pressure check', value: 6, compare: 7 },
  { name: 'Flu vaccination', value: 5, compare: 2 },
  { name: 'Contraception', value: 3, compare: 3 },
  { name: 'Weight management', value: 2, compare: 4 },
];

export const weeklyTrend = [
  { label: '7 Sep', value: 18, compare: 21 },
  { label: '14 Sep', value: 22, compare: 21 },
  { label: '21 Sep', value: 20, compare: 22 },
  { label: '28 Sep', value: 25, compare: 22 },
  { label: '5 Oct', value: 24, compare: 23 },
  { label: '12 Oct', value: 27, compare: 23 },
  { label: '19 Oct', value: 26, compare: 24 },
  { label: '26 Oct', value: 28, compare: 24 },
];

export const journey: FunnelStage[] = [
  { stage: 'booked', count: 31 },
  { stage: 'attended', count: 30 },
  { stage: 'saved', count: 28 },
  { stage: 'outcome', count: 23 },
  { stage: 'follow-up', count: null },
];

export const journeyCompare = { booked: 1, attended: 0.95, saved: 0.9, outcome: 0.84 };

export const clientsTable = [
  { id: 'oakwell', name: 'Oakwell Group', branches: 41, live: 29, seats: 17, contacts: 6 },
  { id: 'meadow', name: 'Meadow Health', branches: 3, live: 3, seats: 54, contacts: 1 },
  { id: 'client-d', name: 'Client D (sample)', branches: 12, live: 9, seats: 38, contacts: 4 },
  { id: 'client-e', name: 'Client E (sample)', branches: 6, live: 6, seats: 71, contacts: 0 },
];

export const products: Product[] = [
  { id: 'conx-private', name: 'ConX Private', job: 'Private PGD-led consultations', icon: 'stethoscope', state: 'active', openLabel: 'Open ConX' },
  {
    id: 'webx',
    name: 'WebX website',
    job: 'Be found and booked online',
    icon: 'globe',
    state: 'not-active',
    missingOut: '0 of 31 bookings came online this week.',
  },
  {
    id: 'recall',
    name: 'Recall',
    job: 'Bring patients due a service back to book',
    icon: 'megaphone',
    state: 'requested',
  },
  {
    id: 'weight',
    name: 'Weight management service',
    job: 'A service your branch is registered and trained for',
    icon: 'heart-rate',
    state: 'suggested',
    reason: 'Trending across ConX this month',
    missingOut: 'Switched on at 4 in 10 similar branches.',
  },
];

export const setupInProgress: SetupStep[] = [
  { step: 'Add your team', doneOn: '2026-11-28' },
  { step: 'Set opening hours', doneOn: '2026-11-29' },
  { step: 'Set up rota and rooms', doneOn: '2026-12-01' },
  { step: 'Switch on services', doneOn: null },
  { step: 'Sign PGDs in iLM', doneOn: null },
  { step: 'Take your first booking', doneOn: null },
];

export const setupComplete: SetupStep[] = setupInProgress.map((s, i) => ({ ...s, doneOn: s.doneOn ?? `2026-12-0${i - 1}` }));

export const goals: Goal[] = [
  { id: 'g1', label: 'Close every unsaved consultation by Friday', target: 2, done: 2, icon: 'notepad' },
  { id: 'g2', label: 'Review questionnaires within 24 hours', target: 10, done: 7, icon: 'hourglass' },
  { id: 'g3', label: 'Rebook every patient who didn’t attend', target: 3, done: 1, icon: 'calendar-return' },
];

export const weeks: WeekMark[] = ['not-clean', 'clean', 'clean', 'paused', 'clean', 'clean', 'not-clean', 'clean', 'clean', 'clean', 'clean', 'current'];

export const milestones: Milestone[] = [
  { id: 'm1', label: 'First Pharmacy First consultation', icon: 'stethoscope', earnedOn: '2026-10-14' },
  { id: 'm2', label: 'All switched-on services ready', icon: 'badge-check', earnedOn: '2026-11-02' },
  { id: 'm3', label: '12-week clean streak', icon: 'flame', earnedOn: null, progress: '4 of 12 weeks' },
  { id: 'm4', label: 'First Recall campaign', icon: 'megaphone', earnedOn: null, progress: 'Needs Recall' },
];
