/**
 * Menus for the two user groups, from the handoff doc's Step 2 prompt and the 3 Dec sitemaps.
 * Badges only for work due today (never totals in the hundreds).
 */
export type NavBadge = { count: number; label: string; tone?: 'critical' | 'neutral' };

export type NavItem = {
  id: string;
  label: string;
  icon: string; // Flaticon fi-rs-* name
  href: string;
  badge?: NavBadge;
};

export type NavGroup = {
  id: string;
  label?: string;
  items: NavItem[];
};

export type NavConfig = {
  groups: NavGroup[];
  /** Pinned to the bottom of the sidebar. */
  footer: NavItem[];
};

const pm = (id: string) => `/pm/${id}`;
const sa = (id: string) => `/admin/${id}`;

/** Grouped by the job, not the data type (plain-pharmacy-pass.md §3). Badges count only what can be acted on today. */
export const pmNav: NavConfig = {
  groups: [
    {
      id: 'main',
      items: [{ id: 'home', label: 'Home', icon: 'home', href: pm('home') }],
    },
    {
      id: 'today',
      label: 'Today',
      items: [
        {
          id: 'appointments',
          label: 'Appointments',
          icon: 'calendar',
          href: pm('appointments'),
          badge: { count: 3, label: '3 need a pharmacist today' },
        },
        {
          id: 'orders',
          label: 'Orders',
          icon: 'box-open',
          href: pm('orders'),
          badge: { count: 2, label: '2 orders overdue for payment', tone: 'critical' },
        },
        // Shown only while the add-on is active (PmLayout takes it out otherwise)
        { id: 'sick-notes', label: 'Sick notes', icon: 'file-medical', href: pm('sick-notes') },
      ],
    },
    {
      id: 'patients',
      label: 'Patients',
      items: [
        { id: 'patients', label: 'Patients', icon: 'users', href: pm('patients') },
        {
          id: 'recall',
          label: 'Recall',
          icon: 'megaphone',
          href: pm('recall'),
          badge: { count: 4, label: '4 audiences ready to invite' },
        },
        { id: 'communications', label: 'Messages', icon: 'comments', href: pm('communications') },
      ],
    },
    {
      id: 'money',
      label: 'Money',
      items: [
        { id: 'payments', label: 'Payments', icon: 'credit-card', href: pm('payments') },
        { id: 'reports', label: 'Reports', icon: 'chart-histogram', href: pm('reports') },
      ],
    },
  ],
  footer: [
    { id: 'settings', label: 'Settings', icon: 'settings', href: pm('settings') },
    { id: 'help', label: 'Help', icon: 'interrogation', href: pm('help') },
  ],
};

export const adminNav: NavConfig = {
  groups: [
    {
      id: 'main',
      items: [
        { id: 'home', label: 'Home', icon: 'home', href: sa('home') },
        { id: 'clients', label: 'Clients', icon: 'building', href: sa('clients') },
      ],
    },
    {
      id: 'support',
      label: 'Support',
      items: [
        {
          id: 'support-setup',
          label: 'Setup',
          icon: 'list-check',
          href: sa('support-setup'),
          badge: { count: 1, label: '1 stalled setup', tone: 'critical' },
        },
        {
          id: 'support-help-desk',
          label: 'Help desk',
          icon: 'headset',
          href: sa('support-help-desk'),
          badge: { count: 4, label: '4 product requests waiting' },
        },
      ],
    },
    {
      id: 'teams',
      label: 'Teams',
      items: [
        { id: 'clinical-team', label: 'Clinical team', icon: 'stethoscope', href: sa('clinical-team') },
        {
          id: 'finance',
          label: 'Finance',
          icon: 'coins',
          href: sa('finance'),
          badge: { count: 3, label: '3 failed payments', tone: 'critical' },
        },
      ],
    },
    {
      id: 'platform',
      label: 'Platform',
      items: [
        { id: 'client-operations', label: 'Client operations', icon: 'briefcase', href: sa('client-operations') },
        { id: 'communications', label: 'Communications', icon: 'comments', href: sa('communications') },
        { id: 'recall-controls', label: 'Recall controls', icon: 'megaphone', href: sa('recall-controls') },
        { id: 'directories', label: 'Directories', icon: 'folder', href: sa('directories') },
        { id: 'reports', label: 'Reports', icon: 'chart-histogram', href: sa('reports') },
      ],
    },
  ],
  footer: [{ id: 'settings', label: 'Settings', icon: 'settings', href: sa('settings') }],
};
