import { Link, useOutletContext, useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { PmHome } from '../../../types/contract';
import { SummaryTile } from '../../../components/patients/bits';
import { Icon } from '../../../components/ui/Icon';
import { Skeleton } from '../../../components/ui/States';
import { formatCount, formatGbp, formatMoney, plural } from '../../../lib/format';
import { availableFrom, fillInvite, type Available } from '../../../lib/freeSlots';
import { openInvite } from '../../../lib/inviteSheet';
import { AUTO_AT, goingOut, liveFor, plainService, readyFor, spentThisMonth, thisWeek, totalMoney, waiting, whatsappOn } from '../../../lib/recall';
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
      out.push({ id: 'quiet', text: `${free.quietest.label} is quiet, so Recall will invite ${plural(Math.min(free.quietest.free, free.fill.due), 'patient')} ${readyFor(free.fill.kind, free.fill.service)} at the next ${AUTO_AT} send.`, action: 'Change this', run: () => go('/pm/settings/recall') });
    else out.push({ id: 'quiet', text: `${free.quietest.label} is quiet: ${free.quietest.free} available appointments, and ${free.fill.due} patients are ${readyFor(free.fill.kind, free.fill.service)}.`, action: 'Invite patients to these times', run: () => openInvite(q) });
  }
  for (const c of d.campaigns) {
    if (c.status === 'finished' && c.followUp.notBooked >= 20 && !c.followedUp && c.reminderIfNotBookedDays === null)
      out.push({ id: c.id, text: `${c.followUp.notBooked} patients tapped the ${plainService(c.name)} invite but didn’t book.`, action: 'Send one reminder', run: () => openInvite({ from: c.id }) });
  }
  for (const s of SEASONS) {
    const o = r.rows.find((x) => x.serviceId === s.serviceId && x.offered);
    const start = new Date(r.now.getFullYear(), s.month - 1, s.day);
    if (start < r.now) start.setFullYear(start.getFullYear() + 1);
    if (o && (start.getTime() - r.now.getTime()) / 864e5 <= 30 && !liveFor(d.campaigns, s.serviceId))
      out.push({ id: s.serviceId, text: `${s.name} starts ${fmtDay(start.toISOString())}, and there’s no invite set up.`, action: 'Set it up', run: () => openInvite({ service: s.serviceId }) });
  }
  const due = r.rows.filter((o) => o.offered);
  const gap = due.reduce((n, o) => n + o.excluded.noContact, 0);
  const all = due.reduce((n, o) => n + o.dueNow, 0);
  if (all && gap / all > 0.1) out.push({ id: 'contacts', text: `${formatCount(gap)} patients you could invite can’t be reached.`, action: 'Fix contacts', run: () => go('/pm/recall/contacts') });
  return out.slice(0, 3);
}

/** Recall's first page: what came back, what needs you, what goes out next. */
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
    <RecallPage r={r} title="This week" actions={<Button label="Invite patients" variant="primary" icon={<Icon name="paper-plane" size={14} />} onClick={() => openInvite()} />}>
      <div className="cx-pt__tiles cx-rv__tiles">
        <SummaryTile label="Brought in this week" loading={loading} value={short(m.earnedGbp)} basis="Patients who came in from an invite × each service’s price, Monday to today." sub={`${plural(m.attended, 'patient')} came in`} />
        <SummaryTile label="Booked this week" loading={loading} value={formatCount(m.booked)} basis={`Booked after an invite, within ${r.settings?.countWithinDays ?? 14} days of it, online, by phone or in person.`} sub={`from ${plural(m.sent, 'invite')}`} />
        <SummaryTile label="Cost this week" loading={loading} value={short(m.spentGbp)} basis={`Texts at ${r.settings?.pricePence.sms ?? 4}p each${whatsappOn(r.settings) ? ` and WhatsApp at ${r.settings!.pricePence.whatsapp}p` : ''}. Email is free.`} sub={cap !== null ? `${formatMoney(spentThisMonth(d?.campaigns ?? [], r.now))} of ${formatGbp(cap)} this month` : 'No monthly budget set'} />
      </div>

      {!loading && asks.length + stuck.length > 0 && (
        <section className="cx-pt__card" aria-labelledby="rv-needs">
          <h2 id="rv-needs" className="cx-rv__h">Needs you</h2>
          <ul className="cx-rv__rows">
            {asks.map((c) => (
              <ActionRow key={c.id} actions={<Button label="Check and send" aria-label={`Check and send ${c.name}`} variant="primary" size="sm" onClick={() => openInvite({ review: c.id })} />}>
                <strong>{c.name}</strong> to {plural(c.approval?.patients ?? 0, 'patient')}
                <span>{firstName(c.createdBy)} is waiting for your OK</span>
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

      <section className="cx-pt__card" aria-labelledby="rv-out">
        <h2 id="rv-out" className="cx-rv__h">Going out, next 7 days</h2>
        {loading ? (
          <Skeleton height={120} />
        ) : plan.length === 0 ? (
          <div className="cx-rv__none">
            <p>Nothing going out this week.</p>
            <Button label="Invite patients" variant="secondary" size="sm" onClick={() => openInvite()} />
          </div>
        ) : (
          <div className="cx-ptable__wrap">
            <Table aria-label="Invites going out in the next 7 days" hasHover verticalAlign="middle">
              <TableHeader>
                <TableRow isHeaderRow>
                  <TableHeaderCell scope="col">Day</TableHeaderCell>
                  <TableHeaderCell scope="col">Invite</TableHeaderCell>
                  <TableHeaderCell scope="col" className="cx-table__num">Patients</TableHeaderCell>
                  <TableHeaderCell scope="col">Set by</TableHeaderCell>
                  <TableHeaderCell scope="col" className="cx-table__num">Cost</TableHeaderCell>
                  <TableHeaderCell scope="col"><span className="cx-visually-hidden">More actions</span></TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plan.map((p) => (
                  <TableRow key={`${p.at}-${p.campaignId}`}>
                    <TableCell className="cx-num">{new Date(p.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</TableCell>
                    <TableCell><Link to={`/pm/recall/invites/${p.campaignId}`} className="cx-ptable__name">{p.campaign.name}</Link></TableCell>
                    <TableCell className="cx-table__num"><span className="cx-num">{formatCount(p.patients)}</span></TableCell>
                    <TableCell>{p.automatic ? 'Automatic' : firstName(p.campaign.createdBy)}</TableCell>
                    <TableCell className="cx-table__num"><span className="cx-num">{formatMoney(p.costGbp)}</span></TableCell>
                    <TableCell className="cx-table__num"><MoreMenu label={`More for ${p.campaign.name}`} variant="ghost" items={[{ label: 'Pause this invite', icon: <Icon name="pause" size={14} />, onClick: () => pause(r, p.campaign) }]} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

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
    </RecallPage>
  );
}
