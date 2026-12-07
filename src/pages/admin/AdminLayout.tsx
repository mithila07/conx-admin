import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AppShell } from '../../components/shell/AppShell';
import { ContextSwitcher } from '../../components/shell/ContextSwitcher';
import { adminNav } from '../../components/shell/nav';
import { adminUser, allClientsOption, sampleClients } from '../../lib/sample';

export type AdminContext = { clientId: string };

export function AdminLayout() {
  const { pathname } = useLocation();
  const activeId = pathname.split('/')[2] ?? 'home';
  const [clientId, setClientId] = useState(allClientsOption.id);

  return (
    <AppShell
      workspace="admin"
      nav={adminNav}
      activeId={activeId}
      user={adminUser}
      switcher={
        <ContextSwitcher
          kind="Client"
          items={sampleClients}
          allOption={allClientsOption}
          currentId={clientId}
          onChange={setClientId}
          searchable
        />
      }
    >
      <Outlet context={{ clientId } satisfies AdminContext} />
    </AppShell>
  );
}
