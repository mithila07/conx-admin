import { useMemo } from 'react';
import { NavLink, useOutletContext } from 'react-router-dom';
import type { RecallData, RecallSettings, ServiceSetting } from '../../../types/contract';
import { opportunityRows, useRecallChanges, withChanges } from '../../../lib/recall';
import { useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { sampleBranches } from '../../../lib/sample';
import type { PmContext } from '../PmLayout';

/** Recall data with this session's changes, the services (for prices) and Recall settings. */
export function useRecall() {
  const { branchId } = useOutletContext<PmContext>();
  const mock = useMock<RecallData>('recall', branchId);
  const services = useSetting<ServiceSetting[]>('services', branchId);
  const settings = useSetting<RecallSettings>('recall', branchId);
  const changes = useRecallChanges();
  const data = useMemo(() => withChanges(mock.state === 'ready' ? mock.data : null, changes), [mock.state, mock.data, changes]);
  const svc = services.saved ?? undefined;
  const rows = useMemo(() => (data ? opportunityRows(data.opportunities, svc) : []), [data, svc]);
  const now = useMemo(() => new Date(data?.now ?? '2026-12-03T11:20:00'), [data]);
  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  return {
    branchId,
    branch,
    state: mock.state === 'ready' && services.state === 'loading' ? 'loading' : mock.state,
    retry: mock.retry,
    data,
    services: svc,
    settings: settings.saved ?? null,
    rows,
    now,
  };
}

/** Opportunities, Campaigns and Audiences: three pages of one area, each with its own address. */
export function RecallTabs() {
  const items = [
    { to: '/pm/recall', label: 'Opportunities', end: true },
    { to: '/pm/recall/campaigns', label: 'Campaigns', end: false },
    { to: '/pm/recall/audiences', label: 'Audiences', end: false },
  ];
  return (
    <nav className="cx-tabs cx-rc__tabs" aria-label="Recall">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `cx-tab ${isActive ? 'is-on' : ''}`}>
          {i.label}
        </NavLink>
      ))}
    </nav>
  );
}

export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDayTime = (iso: string) => `${new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
