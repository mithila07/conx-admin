import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { RecallCampaign } from '../../../types/contract';
import { SearchInput } from '../../../components/astryx/SearchInput';
import { EmptyView, Skeleton } from '../../../components/ui/States';
import { SavedViews } from '../../../components/patients/Tabs';
import { ExportCsv } from '../../../components/ui/ExportCsv';
import { Icon } from '../../../components/ui/Icon';
import { formatCount, formatMoney } from '../../../lib/format';
import { ASKS, askOf } from '../../../lib/asks';
import { Reach } from './PatientTable';
import { CAMPAIGN_STATUS, CHANNEL, campaignMoney, inOrder } from '../../../lib/recall';
import { reviewCampaign, startCampaign } from '../../../lib/campaignNav';
import { BudgetActions, HistoryModal, InviteMenu, InviteStatus, followUpFor, restart } from './parts';
import { PurposeTag, RecallPage, firstName, fmtDay, fmtDayTime, useRecall, type Recall } from './shared';

const FILTERS: { id: string; label: string; has: RecallCampaign['status'][]; none: string }[] = [
  { id: 'approval', label: 'Needs approval', has: ['needs-approval'], none: 'Nothing is waiting for approval.' },
  { id: 'sending', label: 'Sending', has: ['always-on', 'sending', 'paused'], none: 'Nothing is sending right now.' },
  { id: 'scheduled', label: 'Scheduled', has: ['scheduled'], none: 'Nothing is set for a later date.' },
  { id: 'finished', label: 'Finished', has: ['finished'], none: 'No campaigns have finished yet.' },
  { id: 'drafts', label: 'Drafts', has: ['draft'], none: 'No drafts.' },
];

/** Everything sent, sending or set up, one row each. Every name opens the campaign's page. */
export function InvitesPage() {
  const r = useRecall();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [history, setHistory] = useState<RecallCampaign | 'all' | null>(null);
  const [q, setQ] = useState('');
  const loading = r.state === 'loading';
  const all = r.data?.campaigns ?? [];
  const f = FILTERS.find((x) => x.id === params.get('show'));
  const inView = f ? all.filter((c) => f.has.includes(c.status)) : [...all].sort((a, b) => FILTERS.findIndex((x) => x.has.includes(a.status)) - FILTERS.findIndex((x) => x.has.includes(b.status)));
  const shown = inView.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <RecallPage r={r} title="All campaigns" actions={
        <>
          <Button label="Campaign history" variant="secondary" icon={<Icon name="time-past" size={14} />} onClick={() => setHistory('all')} />
          <Button label="New campaign" variant="primary" icon={<Icon name="paper-plane" size={14} />} onClick={() => startCampaign()} />
        </>
      }>
      <section className="cx-pt__card cx-pt__list" aria-label="Campaigns">
        <SavedViews
          label="Show"
          controls="rv-invites"
          current={f?.id ?? 'all'}
          onChange={(id) => setParams(id === 'all' ? {} : { show: id }, { replace: true })}
          items={[{ id: 'all', label: 'All', has: null, warn: false }, ...FILTERS.map((x) => ({ ...x, warn: x.id === 'approval' }))].map((x) => ({ id: x.id, label: x.label, warn: x.warn, count: loading ? undefined : x.has ? all.filter((c) => x.has.includes(c.status)).length : all.length }))}
        />
        <div id="rv-invites" role="tabpanel" aria-label={f?.label ?? 'All'} className="cx-pt__panel">
          {!loading && inView.length > 0 && (
            <div className="cx-rv__find">
              <SearchInput label="Search campaigns" placeholder="Search campaigns" value={q} onChange={setQ} />
              {shown.length > 0 && <ExportCsv
                list="Campaigns"
                head={['Campaign', 'Status', 'Channels', 'Audience', 'Sent', 'Booked', 'Attended', 'Cost (GBP)', 'Brought in (GBP)']}
                rows={() => shown.map((c) => { const m = campaignMoney(c); return [c.name, CAMPAIGN_STATUS[c.status].label, channelNames(c), sizeOf(r, c) ?? '', c.sent, c.booked, c.attended, m.spentGbp.toFixed(2), m.earnedGbp.toFixed(2)]; })}
              />}
            </div>
          )}
          {!loading && shown.length === 0 && q.trim() ? (
            <EmptyView icon="search" title="No campaigns match" body="Try another name." action={<Button label="Clear search" variant="secondary" onClick={() => setQ('')} />} compact />
          ) : !loading && shown.length === 0 ? (
            <EmptyView icon="paper-plane" title={f ? f.none : 'No campaigns yet'} body={f ? 'Other campaigns are under All.' : 'Start with an audience.'} action={f ? undefined : <Button label="Audiences" variant="secondary" onClick={() => navigate('/pm/campaigns/audiences')} />} compact />
          ) : (
            <div className="cx-ptable__wrap" aria-busy={loading}>
              <Table aria-label={`Campaigns: ${f?.label ?? 'All'}`} hasHover verticalAlign="top">
                <TableHeader>
                  <TableRow isHeaderRow>
                    <TableHeaderCell scope="col">Campaign</TableHeaderCell>
                    <TableHeaderCell scope="col">Status</TableHeaderCell>
                    <TableHeaderCell scope="col">Channels</TableHeaderCell>
                    {['Audience', 'Sent', 'Booked', 'Attended', 'Cost', 'Brought in'].map((h) => (
                      <TableHeaderCell key={h} scope="col" className="cx-table__num">{h}</TableHeaderCell>
                    ))}
                    <TableHeaderCell scope="col">Next step</TableHeaderCell>
                    <TableHeaderCell scope="col"><span className="cx-visually-hidden">More actions</span></TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading
                    ? [0, 1, 2, 3, 4].map((i) => (
                        <TableRow key={i}>{[170, 110, 70, 40, 40, 40, 40, 40, 60, 100, 24].map((w, j) => <TableCell key={j}><Skeleton width={w} height={14} /></TableCell>)}</TableRow>
                      ))
                    : shown.map((c) => <InviteRow key={c.id} r={r} c={c} onHistory={() => setHistory(c)} />)}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </section>
      {history && r.data && <HistoryModal data={r.data} c={history === 'all' ? undefined : history} onClose={() => setHistory(null)} />}
    </RecallPage>
  );
}

/** How many patients it is for: what was saved with it, or its audience as it stands. */
const sizeOf = (r: Recall, c: RecallCampaign) => c.audienceSize ?? c.approval?.patients ?? (c.sent || (r.rows.find((o) => o.serviceId === c.serviceId)?.canInvite ?? null));
const channelNames = (c: RecallCampaign) => (c.order ?? inOrder(c.channels)).map((x) => CHANNEL[x].label).join(', ');

function InviteRow({ r, c, onHistory }: { r: Recall; c: RecallCampaign; onHistory: () => void }) {
  const f = followUpFor(c);
  const size = sizeOf(r, c);
  const line =
    c.status === 'needs-approval' ? `Made by ${c.createdBy} on ${fmtDay(c.createdAt)}`
    : c.status === 'draft' ? `Started by ${c.createdBy} on ${fmtDay(c.createdAt)} · not sent`
    : c.status === 'scheduled' && c.when.kind === 'once' ? `Goes out ${fmtDayTime(c.when.at)} · set by ${firstName(c.createdBy)}`
    : c.when.kind === 'always-on' ? `Every day since ${fmtDay(c.createdAt)}, set by ${firstName(c.createdBy)}`
    : `Sent ${fmtDay(c.when.at)} by ${firstName(c.createdBy)}`;
  const m = campaignMoney(c);
  const sent = c.sent > 0;
  const ask = askOf(c);
  const to = c.status === 'needs-approval' ? c.approval?.reason : c.status === 'draft' && c.approval?.note ? `Sent back: ${c.approval.note}` : sent && ask ? `${ASKS[ask].done}: ${formatCount(c.booked)}` : sent && c.slotsFor ? `Booked ${c.booked} of ${c.slotsFor} available appointments` : null;
  return (
    <TableRow>
      <TableCell>
        <span className="cx-ptable__cell">
          <Link to={`/pm/campaigns/all/${c.id}`} className="cx-ptable__name">{c.name}</Link>
          <span className="cx-ptable__sub cx-rv__wrap cx-num">{line}</span>
          {to && <span className="cx-ptable__sub cx-rv__wrap cx-num">{to}</span>}
        </span>
      </TableCell>
      <TableCell>
        <span className="cx-rv__badges">
          <InviteStatus c={c} />
          <PurposeTag purpose={c.purpose} ask={ask} />
        </span>
      </TableCell>
      <TableCell><Reach ways={c.order ?? inOrder(c.channels)} /></TableCell>
      <TableCell className="cx-table__num"><span className="cx-num">{size === null ? '–' : formatCount(size)}</span></TableCell>
      {[formatCount(c.sent), formatCount(c.booked), formatCount(c.attended), formatMoney(m.spentGbp), formatMoney(m.earnedGbp)].map((v, i) => (
        <TableCell key={i} className="cx-table__num"><span className="cx-num">{sent && !(ask && [1, 2, 4].includes(i)) ? v : '–'}</span></TableCell>
      ))}
      <TableCell>
        <span className="cx-rv__cardact">
          {c.status === 'needs-approval' && <Button label="Review and send" aria-label={`Review and send ${c.name}`} variant="primary" size="sm" onClick={() => reviewCampaign(c.id)} />}
          {c.status === 'draft' && <Button label="Finish it" aria-label={`Finish ${c.name}`} variant="secondary" size="sm" onClick={() => startCampaign({ draft: c.id })} />}
          {c.status === 'paused' && (c.pausedBy === 'budget' ? <BudgetActions r={r} c={c} /> : <Button label="Start again" variant="secondary" size="sm" onClick={() => restart(r, c)} />)}
          {f.can && c.status !== 'paused' && <Button label={f.label} variant="secondary" size="sm" onClick={f.open} />}
        </span>
      </TableCell>
      <TableCell className="cx-table__num"><InviteMenu r={r} c={c} onHistory={onHistory} /></TableCell>
    </TableRow>
  );
}
