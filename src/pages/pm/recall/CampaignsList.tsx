import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { RecallCampaign } from '../../../types/contract';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { SavedViews } from '../../../components/patients/Tabs';
import { Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatCount, formatMoney } from '../../../lib/format';
import { CAMPAIGN_STATUS, PURPOSE, asOfText, campaignMoney, patchCampaign, returnText } from '../../../lib/recall';
import { RecallTabs, fmtDay, useRecall } from './shared';
import '../patients.css';
import './recall.css';

const VIEWS = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'running', label: 'Running', match: (c: RecallCampaign) => c.status === 'always-on' || c.status === 'sending' },
  { id: 'paused', label: 'Paused', match: (c: RecallCampaign) => c.status === 'paused' },
  { id: 'scheduled', label: 'Scheduled', match: (c: RecallCampaign) => c.status === 'scheduled' },
  { id: 'finished', label: 'Finished', match: (c: RecallCampaign) => c.status === 'finished' },
  { id: 'drafts', label: 'Drafts', match: (c: RecallCampaign) => c.status === 'draft' },
] as const;

/** Every campaign and what it earned (recall-design.md 4.4). */
export function CampaignsList() {
  const r = useRecall();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [toast, setToast] = useState<ToastData | null>(null);
  const location = useLocation();
  // A message from the page that sent the manager here (Send, Save as draft)
  useEffect(() => {
    const t = (location.state as { toast?: string } | null)?.toast;
    if (t) setToast({ text: t });
  }, [location.state]);
  const view = VIEWS.find((v) => v.id === params.get('view')) ?? VIEWS[0];
  const loading = r.state === 'loading';
  const all = r.data?.campaigns ?? [];
  const rows = useMemo(() => all.filter(view.match), [all, view]);
  const svcName = (id: string | null) => (id ? (r.services?.find((s) => s.id === id)?.name ?? id) : null);
  const audName = (id: string | null) => (id ? (r.data?.audiences.find((a) => a.id === id)?.name ?? id) : null);

  useEffect(() => {
    document.title = 'Campaigns · Recall · ConX admin';
  }, []);

  const pause = (c: RecallCampaign) => {
    const paused = c.status !== 'paused';
    patchCampaign(c.id, { status: paused ? 'paused' : c.when.kind === 'always-on' ? 'always-on' : 'sending' });
    setToast({ text: paused ? `${c.name} paused. Nothing more is sent until you resume it.` : `${c.name} resumed.` });
  };

  return (
    <div className="cx-pt cx-rc">
      <PageHeader
        title="Recall"
        subtitle={`${r.branch} · ${r.data ? asOfText(r.data.asOf) : 'Campaigns'}`}
        actions={<Button label="New campaign" variant="primary" icon={<Icon name="plus" size={14} />} onClick={() => navigate('/pm/recall/campaigns/new')} />}
      />
      <RecallTabs />

      {r.state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Campaigns" onRetry={r.retry} />
        </div>
      ) : (
        <section className="cx-pt__card cx-pt__list" aria-label="Campaigns">
          <SavedViews
            label="Campaigns"
            controls="cx-rc-panel"
            current={view.id}
            onChange={(v) => setParams(v === 'all' ? {} : { view: v }, { replace: true })}
            items={VIEWS.map((v) => ({ id: v.id, label: v.label, count: loading ? undefined : all.filter(v.match).length }))}
          />
          <div id="cx-rc-panel" role="tabpanel" aria-label={view.label} className="cx-pt__panel">
            <p className="cx-pt__viewnote">Totals since each campaign started. Earned counts appointments attended and paid. Return is earned ÷ spent.</p>
            {!loading && (r.state === 'empty' || rows.length === 0) ? (
              <EmptyView
                icon="megaphone"
                title={view.id === 'all' ? 'No campaigns yet' : `No ${view.label.toLowerCase()} campaigns`}
                body="Start from a service on Opportunities: the patients due and the price are filled in for you."
                action={<Button label="See opportunities" variant="secondary" onClick={() => navigate('/pm/recall')} />}
                compact
              />
            ) : (
              <div className="cx-ptable__wrap" aria-busy={loading}>
                <Table aria-label={`Campaigns: ${view.label}`} hasHover verticalAlign="top">
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell scope="col">Campaign</TableHeaderCell>
                      <TableHeaderCell scope="col">Status</TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">
                        Sent
                      </TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">
                        Booked
                      </TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">
                        Earned
                      </TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">
                        Return
                      </TableHeaderCell>
                      <TableHeaderCell scope="col">
                        <span className="cx-visually-hidden">Actions</span>
                      </TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading
                      ? Array.from({ length: 5 }, (_, i) => (
                          <TableRow key={i}>
                            {[200, 80, 50, 50, 70, 90, 30].map((w, j) => (
                              <TableCell key={j}>
                                <Skeleton width={w} height={12} />
                              </TableCell>
                            ))}
                          </TableRow>
                        ))
                      : rows.map((c) => {
                          const m = campaignMoney(c);
                          const st = CAMPAIGN_STATUS[c.status];
                          const href = c.status === 'draft' ? `/pm/recall/campaigns/new?draft=${c.id}` : `/pm/recall/campaigns/${c.id}`;
                          return (
                            <TableRow key={c.id} className="cx-ptable__row" onClick={(e) => !(e.target as HTMLElement).closest('a, button') && navigate(href)}>
                              <TableCell>
                                <span className="cx-ptable__cell">
                                  <Link to={href} className="cx-link cx-set__strong">
                                    {c.name}
                                  </Link>
                                  <span className="cx-ptable__sub">
                                    {svcName(c.serviceId) ?? audName(c.audienceId) ?? 'Chosen patients'} · {PURPOSE[c.purpose].label}
                                  </span>
                                </span>
                              </TableCell>
                              <TableCell>
                                <span className="cx-ptable__cell">
                                  <StatusBadge tone={st.tone} label={st.label} />
                                  <span className="cx-ptable__sub">{c.status === 'scheduled' && c.when.kind === 'once' ? `Sends ${fmtDay(c.when.at)}` : c.status === 'draft' ? `Started by ${c.createdBy}` : `Since ${fmtDay(c.createdAt)}`}</span>
                                </span>
                              </TableCell>
                              <TableCell className="cx-table__num">
                                <span className="cx-num">{formatCount(c.sent)}</span>
                              </TableCell>
                              <TableCell className="cx-table__num">
                                <span className="cx-ptable__cell is-num cx-num">
                                  <span>{formatCount(c.booked)}</span>
                                  {c.sent > 0 && <span className="cx-ptable__sub">{Math.round((c.booked / c.sent) * 100)}% of sent</span>}
                                </span>
                              </TableCell>
                              <TableCell className="cx-table__num">
                                <span className="cx-num cx-set__strong">{formatMoney(m.earnedGbp)}</span>
                              </TableCell>
                              <TableCell className="cx-table__num">
                                <span className="cx-ptable__cell is-num cx-num">
                                  <span>{returnText(m.earnedGbp, m.spentGbp)?.replace(' back for every £1', ' per £1') ?? '–'}</span>
                                  {c.spentGbp > 0 && <span className="cx-ptable__sub">{formatMoney(c.spentGbp)} spent</span>}
                                </span>
                              </TableCell>
                              <TableCell>
                                {c.status !== 'draft' && (
                                  <MoreMenu
                                    label={`More for ${c.name}`}
                                    variant="ghost"
                                    items={[
                                      ...(['always-on', 'sending', 'paused'].includes(c.status) ? [{ label: c.status === 'paused' ? 'Resume' : 'Pause', icon: <Icon name={c.status === 'paused' ? 'play' : 'pause'} size={14} />, onClick: () => pause(c) }] : []),
                                      { label: 'Duplicate', icon: <Icon name="copy-alt" size={14} />, href: `/pm/recall/campaigns/new?from=${c.id}` },
                                      ...(c.followUp.notBooked > 0 ? [{ label: `Follow up ${formatCount(c.followUp.notBooked)} tapped, not booked`, icon: <Icon name="arrows-repeat" size={14} />, href: `/pm/recall/campaigns/new?from=${c.id}&segment=not-booked` }] : []),
                                    ]}
                                  />
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </section>
      )}

      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>Sample data for design review. All names and figures are made up.</span>
        </SampleDataNote>
      </footer>
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
