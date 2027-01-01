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
  /** Other addresses that keep this item selected, when they aren't under its own. */
  match?: string[];
};

export type NavGroup = {
  id: string;
  label?: string;
  /** Starts folded when the whole menu doesn't fit on the screen. */
  foldFirst?: boolean;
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
        { id: 'contacts', label: 'Contacts to fix', icon: 'address-book', href: pm('patients/contacts') },
      ],
    },
    {
      // campaigns-rework-plan.md 3.2. Without the add-on PmLayout leaves one item that explains it, and Messages
      id: 'campaigns',
      label: 'Campaigns',
      foldFirst: true,
      items: [
        { id: 'campaigns', label: 'Overview', icon: 'dashboard', href: pm('campaigns') },
        { id: 'campaigns-all', label: 'All campaigns', icon: 'megaphone', href: pm('campaigns/all'), match: [pm('campaigns/new')] },
        { id: 'campaigns-audiences', label: 'Audiences', icon: 'users-alt', href: pm('campaigns/audiences') },
        { id: 'campaigns-templates', label: 'Templates', icon: 'template', href: pm('campaigns/templates') },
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

/** The menu item for an address: the longest href it sits under, so a campaign's page keeps All campaigns selected. */
export function activeItem(nav: NavConfig, pathname: string): string {
  const under = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  let best = { id: '', len: 0 };
  for (const i of [...nav.groups.flatMap((g) => g.items), ...nav.footer])
    for (const href of [i.href, ...(i.match ?? [])]) if (under(href) && href.length > best.len) best = { id: i.id, len: href.length };
  return best.id;
}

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
        { id: 'recall-controls', label: 'Campaign controls', icon: 'megaphone', href: sa('recall-controls') },
        { id: 'directories', label: 'Directories', icon: 'folder', href: sa('directories') },
        { id: 'reports', label: 'Reports', icon: 'chart-histogram', href: sa('reports') },
      ],
    },
  ],
  footer: [{ id: 'settings', label: 'Settings', icon: 'settings', href: sa('settings') }],
};
