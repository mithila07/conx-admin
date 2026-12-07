/**
 * Sample entities for the switchers. Names seen in the staging review and the usage export
 * are used as-is; anything else is labelled "sample" rather than invented.
 * Steps 4 and 5 replace these with the branches and clients from the mock JSON.
 */
import type { SwitcherItem } from '../components/shell/ContextSwitcher';

export const sampleBranches: SwitcherItem[] = [
  { id: 'riverside', name: 'Riverside Pharmacy', meta: 'Northbridge' },
  { id: 'branch-b', name: 'Branch B (sample)' },
  { id: 'branch-c', name: 'Branch C (sample)' },
];

export const sampleClients: SwitcherItem[] = [
  { id: 'oakwell', name: 'Oakwell Group', meta: '41 branches' },
  { id: 'meadow', name: 'Meadow Health', meta: '3 branches' },
  { id: 'riverside', name: 'Riverside Pharmacy', meta: '1 branch' },
  { id: 'client-d', name: 'Client D (sample)', meta: '12 branches' },
  { id: 'client-e', name: 'Client E (sample)', meta: '6 branches' },
  { id: 'client-f', name: 'Client F (sample)', meta: '2 branches' },
];

export const allClientsOption: SwitcherItem = { id: 'all', name: 'All clients', meta: 'The whole platform' };

export const pmUser = { name: 'Aisha Patel', role: 'Pharmacy manager', initials: 'AP' };
export const adminUser = { name: 'Tom Reid', role: 'Healthya Super Admin', initials: 'TR' };
