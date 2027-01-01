import { useRecallFor } from './recall/shared';
import { inToday, waiting } from '../../lib/recall';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AppShell } from '../../components/shell/AppShell';
import { ContextSwitcher } from '../../components/shell/ContextSwitcher';
import { activeItem, pmNav } from '../../components/shell/nav';
import { SettingsNav } from '../../components/settings/SettingsNav';
import { Toast } from '../../components/patients/bits';
import { Icon } from '../../components/ui/Icon';
import { campaignArrived, campaignToast, useCampaignNav } from '../../lib/campaignNav';
import { DEFAULT_SETTING } from '../../lib/settings';
import { pmUser, sampleBranches } from '../../lib/sample';
import { recallActive, sickNotesActive } from '../../lib/addons';
import { rememberPage } from '../../lib/account';
import { ILM_URL, SUPPORT, setAssistantOpen } from '../../lib/help';
import { Assistant } from '../../components/help/Assistant';
import type { ShellMenus } from '../../components/shell/TopBar';
import type { NavConfig, NavItem } from '../../components/shell/nav';

export type PmContext = { branchId: string };

const SETTINGS = '/pm/settings';
const CAME_FROM = 'conx.settings.from';

/** Where Exit settings goes: the last page outside Settings, kept for a reload. */
function useCameFrom(pathname: string, search: string) {
  const inSettings = pathname === SETTINGS || pathname.startsWith(`${SETTINGS}/`);
  useEffect(() => {
    if (!inSettings) sessionStorage.setItem(CAME_FROM, pathname + search);
  }, [inSettings, pathname, search]);
  return { inSettings, from: sessionStorage.getItem(CAME_FROM) ?? '/pm/home' };
}

const icon = (name: string) => <Icon name={name} size={14} />;

/** The help (?) and account menus (account-and-help-design.md, sections 1 and 5). */
function pmMenus(signOut: () => void): ShellMenus {
  return {
    help: [
      { label: 'Help and FAQ', icon: icon('interrogation'), href: '/pm/help' },
      { label: 'Ask the assistant', icon: icon('comment-alt'), onClick: () => setAssistantOpen(true) },
      { label: 'Training in iLM', icon: icon('graduation-cap'), href: ILM_URL, target: '_blank', rel: 'noopener' },
      { label: 'Request a feature', icon: icon('bulb'), href: '/pm/help/request' },
      { label: 'Report an issue', icon: icon('comment-exclamation'), href: '/pm/help/issues' },
      { label: `Call support: ${SUPPORT.phone}`, description: SUPPORT.hours, icon: icon('phone-call'), href: `tel:${SUPPORT.tel}` },
    ],
    account: [
      { label: 'Profile and security', icon: icon('user'), href: '/pm/account/profile' },
      { label: 'Plan and billing', icon: icon('receipt'), href: '/pm/settings/plan-and-billing' },
      { label: 'Healthya products', icon: icon('apps'), href: '/pm/account/products' },
      // A page with unsaved changes asks first: leaving goes through its own question
      { label: 'Sign out', icon: icon('exit'), onClick: signOut },
    ],
  };
}

export function PmLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [branchId, setBranchId] = useState(sampleBranches[0].id);
  const { inSettings, from } = useCameFrom(pathname, search);
  useEffect(() => {
    rememberPage(pathname + search);
  }, [pathname, search]);
  // Sick notes is in the menu only while the add-on is active; otherwise the Products page offers it
  const sickNotes = sickNotesActive();
  // Two jobs, two badges: campaigns waiting for approval, and patients in today who can't be reached
  const recall = useRecallFor(branchId);
  const on = recallActive();
  const asks = on ? waiting(recall.data).length : 0;
  const fixes = inToday(recall.data);
  const badges: Record<string, NavItem['badge']> = {
    campaigns: asks ? { count: asks, label: `${asks} ${asks === 1 ? 'campaign needs' : 'campaigns need'} approval` } : undefined,
    contacts: fixes ? { count: fixes, label: `${fixes} patients in today can’t be reached` } : undefined,
  };
  const nav: NavConfig = {
    ...pmNav,
    groups: pmNav.groups.map((g) => ({
      ...g,
      items: g.items
        .filter((i) => (sickNotes || i.id !== 'sick-notes') && (on || !i.id.startsWith('campaigns-')))
        // Without the add-on, one item opens the page that explains it. Messages always stays
        .map((i) => (i.id === 'campaigns' && !on ? { ...i, label: 'Campaigns', icon: 'megaphone' } : badges[i.id] ? { ...i, badge: badges[i.id] } : i)),
    })),
  };
  const activeId = activeItem(nav, pathname);

  // Starting a campaign from any page comes through here, so each page only says who it's for
  const { go, toast } = useCampaignNav();
  useEffect(() => {
    if (!go) return;
    campaignArrived();
    navigate(go);
  }, [go, navigate]);

  return (
    <AppShell
      workspace="admin"
      nav={nav}
      activeId={activeId}
      user={pmUser}
      switcher={<ContextSwitcher kind="Branch" items={sampleBranches} currentId={branchId} onChange={setBranchId} />}
      menus={pmMenus(() => navigate('/signed-out'))}
      focus={
        inSettings
          ? {
              // The settings list takes the main sidebar's place
              sidebar: <SettingsNav variant="shell" current={pathname.split('/')[3] || new URLSearchParams(search).get('only')?.split(',')[0] || DEFAULT_SETTING} />,
              bar: (
                <>
                  {/* Unsaved changes are caught by the settings page, which asks before leaving */}
                  <Link to={from} className="cx-topbar__exit">
                    <Icon name="angle-small-left" size={16} /> Exit settings
                  </Link>
                  <span className="cx-topbar__title">Settings</span>
                </>
              ),
            }
          : undefined
      }
    >
      <Outlet context={{ branchId } satisfies PmContext} />
      <Assistant />
      <Toast toast={toast ? { text: toast } : null} onDone={() => campaignToast(null)} />
    </AppShell>
  );
}
