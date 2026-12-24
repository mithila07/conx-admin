import { InviteSheet } from './recall/InviteSheet';
import { useRecallFor } from './recall/shared';
import { inToday, waiting } from '../../lib/recall';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AppShell } from '../../components/shell/AppShell';
import { ContextSwitcher } from '../../components/shell/ContextSwitcher';
import { pmNav } from '../../components/shell/nav';
import { SettingsNav } from '../../components/settings/SettingsNav';
import { Icon } from '../../components/ui/Icon';
import { DEFAULT_SETTING } from '../../lib/settings';
import { pmUser, sampleBranches } from '../../lib/sample';
import { recallActive, sickNotesActive } from '../../lib/addons';
import { rememberPage } from '../../lib/account';
import { ILM_URL, SUPPORT, setAssistantOpen } from '../../lib/help';
import { Assistant } from '../../components/help/Assistant';
import type { ShellMenus } from '../../components/shell/TopBar';
import type { NavConfig } from '../../components/shell/nav';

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
      { label: 'Training in iLM ↗', icon: icon('graduation-cap'), href: ILM_URL, target: '_blank', rel: 'noopener' },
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
  const activeId = pathname.split('/')[2] ?? 'home';
  const [branchId, setBranchId] = useState(sampleBranches[0].id);
  const { inSettings, from } = useCameFrom(pathname, search);
  useEffect(() => {
    rememberPage(pathname + search);
  }, [pathname, search]);
  // Sick notes is in the menu only while the add-on is active; otherwise the Products page offers it
  const sickNotes = sickNotesActive();
  // Recall's badge counts what needs this person: campaigns to approve, and patients in today who can't be reached
  const recall = useRecallFor(branchId);
  const needs = recallActive() ? waiting(recall.data).length + inToday(recall.data) : 0;
  const nav: NavConfig = {
    ...pmNav,
    groups: pmNav.groups.map((g) => ({
      ...g,
      items: g.items
        .filter((i) => sickNotes || i.id !== 'sick-notes')
        .map((i) => (i.id === 'recall' && needs ? { ...i, badge: { count: needs, label: `${needs} things need you: campaigns to approve and contacts to fix today` } } : i)),
    })),
  };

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
      <InviteSheet branchId={branchId} />
    </AppShell>
  );
}
