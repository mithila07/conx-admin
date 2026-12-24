import { useMemo, type ReactNode } from 'react';
import { useLocation, useOutletContext } from 'react-router-dom';
import { Tab, TabList } from '@astryxdesign/core';
import { Badge } from '@astryxdesign/core/Badge';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { formatCount } from '../../../lib/format';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import type { RecallData, RecallPurpose, RecallSettings, ServiceSetting } from '../../../types/contract';
import { recallActive } from '../../../lib/addons';
import { PURPOSE, asOfText, inToday, opportunityRows, useRecallChanges, waiting, whatsappOn, withChanges } from '../../../lib/recall';
import { useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { sampleBranches } from '../../../lib/sample';
import type { PmContext } from '../PmLayout';
import { RecallOff } from './RecallOff';
import '../patients.css';
import './recall.css';

/** Recall data with this session's changes, the services (for prices) and Recall settings. */
export function useRecallFor(branchId: string) {
  const mock = useMock<RecallData>('recall', branchId);
  const services = useSetting<ServiceSetting[]>('services', branchId);
  const settings = useSetting<RecallSettings>('recall', branchId);
  const changes = useRecallChanges();
  const saved = settings.saved ?? null;
  const wa = whatsappOn(saved);
  const data = useMemo(() => {
    const d = withChanges(mock.state === 'ready' ? mock.data : null, changes);
    return d && !wa ? { ...d, reach: d.reach.filter((x) => x.channel !== 'whatsapp') } : d;
  }, [mock.state, mock.data, changes, wa]);
  const svc = services.saved ?? undefined;
  const rows = useMemo(() => (data ? opportunityRows(data.opportunities, svc, saved?.coolOffDays) : []), [data, svc, saved?.coolOffDays]);
  const now = useMemo(() => new Date(data?.now ?? '2026-12-03T11:20:00'), [data]);
  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  return {
    branchId,
    branch,
    state: mock.state === 'ready' && services.state === 'loading' ? 'loading' : mock.state,
    retry: mock.retry,
    data,
    services: svc,
    settings: saved,
    rows,
    now,
  };
}
export const useRecall = () => useRecallFor(useOutletContext<PmContext>().branchId);
export type Recall = ReturnType<typeof useRecall>;

const TABS = [
  { to: '/pm/recall', label: 'This week' },
  { to: '/pm/recall/due', label: 'Who’s due' },
  { to: '/pm/recall/invites', label: 'Campaigns' },
  { to: '/pm/recall/lists', label: 'Patient lists' },
  { to: '/pm/recall/contacts', label: 'Contacts to fix' },
];

/** The five Recall pages: one header, one set of link tabs, and the same loading, empty and error handling. */
export function RecallPage({ r, title, actions, children, empty }: { r: Recall; title: string; actions?: ReactNode; children: ReactNode; empty?: ReactNode }) {
  const { pathname } = useLocation();
  if (!recallActive()) return <RecallOff />;
  const current = TABS.slice(1).find((t) => pathname.startsWith(t.to))?.to ?? TABS[0].to;
  const counts: Record<string, number> = { '/pm/recall/invites': waiting(r.data).length, '/pm/recall/contacts': inToday(r.data) };
  return (
    <div className="cx-pt cx-rv">
      <title>{`${title} · Recall · ConX admin`}</title>
      <PageHeader title="Recall" subtitle={`${r.branch}${r.data ? ` · ${asOfText(r.data.asOf)}` : ''}`} actions={actions ?? null} />
      <TabList aria-label="Recall" value={current} onChange={() => {}} hasDivider className="cx-tablist cx-rv__tabs">
        {TABS.map((t) => (
          <Tab key={t.to} value={t.to} label={counts[t.to] ? `${t.label} (${counts[t.to]})` : t.label} href={t.to} />
        ))}
      </TabList>
      {r.state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Recall" onRetry={r.retry} />
        </div>
      ) : r.state === 'empty' ? (
        <div className="cx-pt__card">{empty ?? <EmptyView icon="calendar-clock" title="No one to invite right now" body="Due-back times are set on each service." action={<SettingsLink to="services">Open services</SettingsLink>} />}</div>
      ) : (
        children
      )}
      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>Sample data for design review. All names and figures are made up.</span>
        </SampleDataNote>
      </footer>
    </div>
  );
}

export function PurposeTag({ purpose }: { purpose: RecallPurpose }) {
  return <Badge variant="neutral" label={PURPOSE[purpose].label} className={`cx-rv__tag is-${purpose}`} />;
}

/** A row with what it is on the left and its buttons on the right. */
export function ActionRow({ children, actions }: { children: ReactNode; actions: ReactNode }) {
  return (
    <li className="cx-rv__row">
      <div className="cx-rv__rowtext">{children}</div>
      <div className="cx-rv__rowact">{actions}</div>
    </li>
  );
}

/** The share of patients Recall can message, then who it can't and why. On Contacts to fix and on Patients. */
export function ReachList({ r }: { r: Recall }) {
  const c = r.data?.contacts;
  if (!c)
    return (
      <div className="cx-rv__reach">
        <Skeleton width={140} height={30} />
        <Skeleton height={12} />
        <Skeleton width="70%" height={14} />
      </div>
    );
  const total = c.ready + c.missing + c.checking;
  const parts = [
    { id: 'ready', n: c.ready, icon: 'check', label: 'Ready to message' },
    { id: 'missing', n: c.missing, icon: 'triangle-warning', label: 'Missing a mobile, email or consent' },
    { id: 'check', n: c.checking, icon: 'search', label: 'NHS details need checking' },
  ];
  return (
    <div className="cx-rv__reach cx-num">
      <p className="cx-rv__reachlead">
        <strong>{total ? Math.round((c.ready / total) * 100) : 0}%</strong>
        <span>{formatCount(c.ready)} of {formatCount(total)} patients can get your messages today</span>
      </p>
      <span className="cx-rv__reachbar" aria-hidden="true">
        {parts.filter((p) => p.n > 0).map((p) => <span key={p.id} className={`is-${p.id}`} style={{ flexGrow: p.n }} />)}
      </span>
      <ul>
        {parts.map((p) => (
          <li key={p.id} className={`is-${p.id}`}>
            <Icon name={p.icon} size={14} />
            <span>{p.label}</span>
            <strong>{formatCount(p.n)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One plain figure: label, number, a few words. */
export function Fact({ label, children, sub }: { label: string; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="cx-rv__fact">
      <span className="cx-rv__factlabel">{label}</span>
      <span className="cx-rv__factvalue cx-num">{children}</span>
      {sub && <span className="cx-rv__factsub cx-num">{sub}</span>}
    </div>
  );
}

export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const fmtDayTime = (iso: string) => `${new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${fmtTime(iso)}`;
export const firstName = (name: string) => name.split(' ')[0];
