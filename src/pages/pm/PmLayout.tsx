import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AppShell } from '../../components/shell/AppShell';
import { ContextSwitcher } from '../../components/shell/ContextSwitcher';
import { pmNav } from '../../components/shell/nav';
import { pmUser, sampleBranches } from '../../lib/sample';

export type PmContext = { branchId: string };

export function PmLayout() {
  const { pathname } = useLocation();
  const activeId = pathname.split('/')[2] ?? 'home';
  const [branchId, setBranchId] = useState(sampleBranches[0].id);

  return (
    <AppShell
      workspace="admin"
      nav={pmNav}
      activeId={activeId}
      user={pmUser}
      switcher={<ContextSwitcher kind="Branch" items={sampleBranches} currentId={branchId} onChange={setBranchId} />}
    >
      <Outlet context={{ branchId } satisfies PmContext} />
    </AppShell>
  );
}
