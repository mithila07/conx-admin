import { Link, useOutletContext, useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { PmHome } from '../../../types/contract';
import { SummaryTile } from '../../../components/patients/bits';
import { ExportCsv } from '../../../components/ui/ExportCsv';
import { Icon } from '../../../components/ui/Icon';
import { Skeleton } from '../../../components/ui/States';
import { formatCount, formatGbp, formatMoney, plural } from '../../../lib/format';
import { availableFrom, fillInvite, type Available } from '../../../lib/freeSlots';
import { reviewCampaign, startCampaign } from '../../../lib/campaignNav';
import { AUTO_AT, channelCounts, goingOut, liveFor, plainService, readyFor, spentThisMonth, thisWeek, totalMoney, waiting, whatsappOn } from '../../../lib/recall';
import { useMock } from '../../../lib/useMock';
import type { PmContext } from '../PmLayout';
import { BudgetActions, pause } from './parts';
import { ActionRow, RecallPage, firstName, fmtDay, useRecall, type Recall } from './shared';

/** Seasons that start on a date (month, day), and the service each one is for. */
const SEASONS = [
  { serviceId: 'flu-nhs', name: 'Flu season', month: 9, day: 1 },
  { serviceId: 'hay-fever', name: 'Hay fever season', month: 3, day: 15 },
  { serviceId: 'travel-vacc', name: 'Summer travel', month: 5, day: 1 },
];

type Idea = { id: string; text: string; action: string; run: () => void };

/** Rules, not guesses: at most three, each with one thing to do. */
function worthALook(r: Recall, free: Available | undefined, go: (to: string) => void): Idea[] {
  const d = r.data!;
  const out: Idea[] = [];
  if (free?.fill && free.quietest && free.quietest.free >= 6 && free.fill.due > 0 && !liveFor(d.campaigns, free.fill.serviceId)) {
    const q = fillInvite(free)!;
    if (r.settings?.fillQuiet)
      out.push({ id: 'quiet', text: `${free.quietest.label} is quiet, so a campaign to ${plural(Math.min(free.quietest.free, free.fill.due), 'patient')} ${readyFor(free.fill.service)} goes at ${AUTO_AT}.`, action: 'Change this', run: () => go('/pm/settings/campaigns') });
    else out.push({ id: 'quiet', text: `${free.quietest.label} is quiet: ${free.quietest.free} available appointments, and ${free.fill.due} patients are ${readyFor(free.fill.service)}.`, action: 'Fill these times', run: () => startCampaign(q) });
  }
  for (const c of d.campaigns) {
    if (c.status === 'finished' && c.followUp.notBooked >= 20 && !c.followedUp && c.reminderIfNotBookedDays === null)
      out.push({ id: c.id, text: `${c.followUp.notBooked} patients clicked the ${plainService(c.name)} campaign but didn’t book.`, action: 'Send one reminder', run: () => startCampaign({ from: c.id }) });
  }
  for (const s of SEASONS) {
    const o = r.rows.find((x) => x.serviceId === s.serviceId && x.offered);
    const start = new Date(r.now.getFullYear(), s.month - 1, s.day);
    if (start < r.now) start.setFullYear(start.getFullYear() + 1);
    if (o && (start.getTime() - r.now.getTime()) / 864e5 <= 30 && !liveFor(d.campaigns, s.serviceId))
      out.push({ id: s.serviceId, text: `${s.name} starts ${fmtDay(start.toISOString())}, and there’s no campaign set up.`, action: 'Set it up', run: () => startCampaign({ service: s.serviceId }) });
  }
  const due = r.rows.filter((o) => o.offered);
  const gap = due.reduce((n, o) => n + o.excluded.noContact, 0);
  const all = due.reduce((n, o) => n + o.dueNow, 0);
  if (all && gap / all > 0.1) out.push({ id: 'contacts', text: `${formatCount(gap)} eligible patients can’t be reached.`, action: 'Fix contacts', run: () => go('/pm/patients/contacts') });
  return out.slice(0, 3);
}

/** What's been spent this month against the limit in Settings › Campaigns. */
function SpendMeter({ cap, spent }: { cap: number | null; spent: number }) {
  if (cap === null)
    return (
      <span className="cx-rv__spend">
        No monthly limit set · <Link to="/pm/settings/campaigns" className="cx-link">Set one <Icon name="arrow-right" size={12} /></Link>
      </span>
    );
  return (
    <span className="cx-rv__spend">
      {formatMoney(spent)} of {formatGbp(cap)} this month
      <ProgressBar label="Spent this month" isLabelHidden value={Math.min(spent, cap)} max={cap || 1} />
    </span>
  );
}

/** Campaigns overview: what needs you, what's worth a look, what came back, what goes out next. */
export function ThisWeek() {
  const r = useRecall();
  const { branchId } = useOutletContext<PmContext>();
  const home = useMock<PmHome>('pm-home', branchId);
  const navigate = useNavigate();
  const loading = r.state === 'loading';
  const d = r.data;
  const m = totalMoney(d?.campaigns ?? [], thisWeek(r.now));
  const cap = r.settings?.spendCapGbp ?? null;
  const asks = waiting(d);
  const stuck = (d?.campaigns ?? []).filter((c) => c.status === 'paused' && c.pausedBy === 'budget');
  const plan = d ? goingOut(d) : [];
  const ideas = d ? worthALook(r, home.data?.freeSlots && availableFrom(home.data.freeSlots, r.services), navigate) : [];
  const short = (n: number) => (n >= 10 ? formatGbp(n) : formatMoney(n));

  return (
    <RecallPage r={r} title="Campaigns overview" actions={<Button label="New campaign" variant="primary" icon={<Icon name="paper-plane" size={14} />} onClick={() => startCampaign()} />}>
      {!loading && asks.length + stuck.length > 0 && (
        <section className="cx-pt__card" aria-labelledby="rv-needs">
          <h2 id="rv-needs" className="cx-rv__h">Needs you</h2>
          <ul className="cx-rv__rows">
            {asks.map((c) => (
              <ActionRow key={c.id} actions={<Button label="Review and send" aria-label={`Review and send ${c.name}`} variant="primary" size="sm" onClick={() => reviewCampaign(c.id)} />}>
                <strong>{c.name}</strong> to {plural(c.approval?.patients ?? 0, 'patient')}
                <span>{firstName(c.createdBy)} is waiting for approval</span>
              </ActionRow>
            ))}
            {stuck.map((c) => (
              <ActionRow key={c.id} actions={<BudgetActions r={r} c={c} />}>
                <strong>{c.name}</strong> is paused
                <span>Its monthly budget of {formatMoney(c.budgetMonthlyGbp ?? 0)} is used</span>
              </ActionRow>
            ))}
          </ul>
        </section>
      )}

      {!loading && ideas.length > 0 && (
        <section className="cx-pt__card" aria-labelledby="rv-look">
          <h2 id="rv-look" className="cx-rv__h">Worth a look</h2>
          <ul className="cx-rv__rows">
            {ideas.map((x) => (
              <ActionRow key={x.id} actions={<Button label={x.action} variant="secondary" size="sm" onClick={x.run} />}>
                {x.text}
              </ActionRow>
            ))}
          </ul>
        </section>
      )}

      <div className="cx-pt__tiles cx-rv__tiles">
        <SummaryTile
          label="This week"
          loading={loading}
          value={`Cost ${short(m.spentGbp)} · brought in ${short(m.earnedGbp)}`}
          basis={`Brought in: patients who attended after a campaign message × each service’s price, Monday to today. Cost: texts at ${r.settings?.pricePence.sms ?? 4}p each${whatsappOn(r.settings) ? ` and WhatsApp at ${r.settings!.pricePence.whatsapp}p` : ''}. Email is free.`}
          sub={<SpendMeter cap={cap} spent={spentThisMonth(d?.campaigns ?? [], r.now)} />}
        />
        <SummaryTile label="Booked this week" loading={loading} value={formatCount(m.booked)} basis={`Booked after a campaign message, within ${r.settings?.countWithinDays ?? 14} days of it, online, by phone or in person.`} sub={`from ${plural(m.sent, 'message')}`} />
        <SummaryTile label="Attended this week" loading={loading} value={formatCount(m.attended)} basis="Patients who came to an appointment they booked after a campaign message, Monday to today." sub={`from ${plural(m.booked, 'booking')}`} />
      </div>

      <section className="cx-pt__card" aria-labelledby="rv-out">
        <div className="cx-rv__headrow">
          <h2 id="rv-out" className="cx-rv__h">Going out, next 7 days</h2>
          {!loading && plan.length > 0 && (
            <ExportCsv
              list="Going out"
              head={['Day', 'Campaign', 'Patients', 'Email', 'WhatsApp', 'Text', 'Cost (GBP)', 'Set by']}
              rows={() => plan.map((p) => [p.at.slice(0, 10), p.campaign.name, p.patients, p.email, p.whatsapp, p.sms, p.costGbp.toFixed(2), p.automatic ? 'Automatic' : p.campaign.createdBy])}
            />
          )}
        </div>
        {loading ? (
          <Skeleton height={120} />
        ) : plan.length === 0 ? (
          <div className="cx-rv__none">
            <p>Nothing going out this week.</p>
            <Button label="New campaign" variant="secondary" size="sm" onClick={() => startCampaign()} />
          </div>
        ) : (
          <div className="cx-ptable__wrap">
            <Table aria-label="Campaigns going out in the next 7 days" hasHover verticalAlign="middle">
              <TableHeader>
                <TableRow isHeaderRow>
                  <TableHeaderCell scope="col">Day</TableHeaderCell>
                  <TableHeaderCell scope="col">Campaign</TableHeaderCell>
                  <TableHeaderCell scope="col">Patients and cost</TableHeaderCell>
                  <TableHeaderCell scope="col">Set by</TableHeaderCell>
                  <TableHeaderCell scope="col"><span className="cx-visually-hidden">More actions</span></TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plan.map((p) => (
                  <TableRow key={`${p.at}-${p.campaignId}`}>
                    <TableCell className="cx-num">{new Date(p.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</TableCell>
                    <TableCell><Link to={`/pm/campaigns/all/${p.campaignId}`} className="cx-ptable__name">{p.campaign.name}</Link></TableCell>
                    <TableCell className="cx-num">{formatCount(p.patients)} · {channelCounts(p)} · {formatMoney(p.costGbp)}</TableCell>
                    <TableCell>{p.automatic ? 'Automatic' : firstName(p.campaign.createdBy)}</TableCell>
                    <TableCell className="cx-table__num"><MoreMenu label={`More for ${p.campaign.name}`} variant="ghost" size="sm" items={[{ label: 'Pause this campaign', icon: <Icon name="pause" size={14} />, onClick: () => pause(r, p.campaign) }]} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </RecallPage>
  );
}
