import { useMemo } from 'react';
import { useLocation, useOutletContext } from 'react-router-dom';
import { Tab, TabList } from '@astryxdesign/core';
import { Icon } from '../../../components/ui/Icon';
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

/** Who's due, Campaigns and Audiences: three pages of one area, each with its own address. Astryx link tabs with icons. */
export function RecallTabs() {
  const { pathname } = useLocation();
  const items = [
    { to: '/pm/recall', label: 'Who’s due', icon: 'calendar-clock' },
    { to: '/pm/recall/campaigns', label: 'Campaigns', icon: 'megaphone' },
    { to: '/pm/recall/audiences', label: 'Audiences', icon: 'users-alt' },
  ];
  const current = items.slice(1).find((i) => pathname.startsWith(i.to))?.to ?? items[0].to;
  return (
    <TabList aria-label="Recall" value={current} onChange={() => {}} hasDivider className="cx-tablist cx-rc__tabs">
      {items.map((i) => (
        <Tab key={i.to} value={i.to} label={i.label} href={i.to} icon={<Icon name={i.icon} size={16} />} />
      ))}
    </TabList>
  );
}

export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDayTime = (iso: string) => `${new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
