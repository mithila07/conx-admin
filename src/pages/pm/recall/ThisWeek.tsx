import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useOutletContext, useNavigate } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { PatientsPage, PmHome } from '../../../types/contract';
import { SummaryTile } from '../../../components/patients/bits';
import { WeekBarChart } from '../../../components/data/charts';
import { ExportCsv } from '../../../components/ui/ExportCsv';
import { Icon } from '../../../components/ui/Icon';
import { Basis } from '../../../components/ui/Money';
import { Skeleton } from '../../../components/ui/States';
import { Trend } from '../../../components/ui/Trend';
import { ASKS, askOf, type Ask } from '../../../lib/asks';
import { audienceFrom, canReach } from '../../../lib/campaignPatients';
import { formatCount, formatGbp, formatMoney, plural, trendOf } from '../../../lib/format';
import { availableFrom, fillInvite, type Available } from '../../../lib/freeSlots';
import { campaignToast, reviewCampaign, startCampaign } from '../../../lib/campaignNav';
import { AUTO_AT, CHANNEL, bookedByWeek, channelCounts, goingOut, liveFor, plainService, readyFor, spentThisMonth, thisWeek, totalMoney, waiting, whatsappOn } from '../../../lib/recall';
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

/** Notifications this person closed. Each id holds what it was about, so a new approval or another month shows again. */
const HIDDEN = 'conx.campaigns.dismissed';
const readHidden = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(HIDDEN) ?? '[]');
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};
type Notice = { id: string; status: 'info' | 'warning'; title: string; text: string; action: ReactNode };

const pct = (n: number, of: number) => `${of ? Math.round((n / of) * 100) : 0}%`;

type Part = { id: string; label: string; n: number };

/** One gap in the patient data, split into its parts, and the campaign that asks patients to fill it. */
function AskCard({ r, ask, title, text, parts, action }: { r: Recall; ask: Ask; title: string; text: string; parts: Part[]; action: (n: number) => string }) {
  const can = useMemo(() => {
    const a = r.data && audienceFrom(r, new URLSearchParams({ source: ask }), {});
    return a ? canReach(a).length : 0;
  }, [r.data, r.branch, ask]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = r.data?.campaigns.find((c) => askOf(c) === ask && c.status !== 'draft');
  const draft = r.data?.campaigns.find((c) => askOf(c) === ask && c.status === 'draft');
  const total = parts.reduce((n, p) => n + p.n, 0);
  return (
    <section className="cx-pt__card cx-ov__ask" aria-labelledby={`ov-${ask}`}>
      <h2 id={`ov-${ask}`} className="cx-rv__h">{title}</h2>
      <p className="cx-rv__muted">{text}</p>
      <span className="cx-rv__reachbar" aria-hidden="true">
        {parts.filter((p) => p.n > 0).map((p) => <span key={p.id} className={`is-${p.id}`} style={{ flexGrow: p.n }} />)}
      </span>
      <ul className="cx-ov__parts cx-num">
        {parts.map((p) => (
          <li key={p.id}>
            <span className={`cx-ov__key is-${p.id}`} aria-hidden="true" />
            <span>{p.label}</span>
            <strong>{formatCount(p.n)}</strong>
            <span className="cx-rv__muted">{pct(p.n, total)}</span>
          </li>
        ))}
      </ul>
      <div className="cx-ov__foot">
        {live ? (
          <>
            <p className="cx-rv__muted cx-num">{live.status === 'needs-approval' ? 'Waiting for approval' : live.status === 'scheduled' ? 'Set to go out' : live.status === 'paused' ? 'Paused' : `Sent to ${plural(live.sent, 'patient')}. ${ASKS[ask].done}: ${formatCount(live.booked)}`}</p>
            <Button label="See the campaign" variant="secondary" href={`/pm/campaigns/all/${live.id}`} />
          </>
        ) : (
          <>
            <p className="cx-rv__muted">{ask === 'nominate' ? 'Those who said yes to offers and can be reached' : 'Everyone who hasn’t opted out'}</p>
            <Button label={draft ? 'Finish the draft' : action(can)} variant="primary" isDisabled={!can} onClick={() => startCampaign(draft ? { draft: draft.id } : { source: ask })} />
          </>
        )}
      </div>
    </section>
  );
}

/** A name, a bar and a number: how a count splits, without an axis. */
function Bars({ rows, max }: { rows: { id: string; label: ReactNode; name: string; n: number; note?: string }[]; max: number }) {
  return (
    <ul className="cx-ov__bars cx-num">
      {rows.map((x) => (
        <li key={x.id}>
          <span>{x.label}</span>
          <ProgressBar label={x.name} isLabelHidden value={x.n} max={max || 1} />
          <strong>{formatCount(x.n)}</strong>
          {x.note && <span className="cx-rv__muted">{x.note}</span>}
        </li>
      ))}
    </ul>
  );
}

const Blank = () => <div className="cx-ov__blank" aria-busy="true"><Skeleton width="60%" height={18} /><Skeleton height={130} /></div>;

/** Campaigns overview: who your patients are to you, what to ask them, what campaigns brought back, what goes out next. */
export function ThisWeek() {
  const r = useRecall();
  const { branchId } = useOutletContext<PmContext>();
  const home = useMock<PmHome>('pm-home', branchId);
  const patients = useMock<PatientsPage>('patients', branchId);
  const navigate = useNavigate();
  const loading = r.state === 'loading';
  const d = r.data;
  const m = totalMoney(d?.campaigns ?? [], thisWeek(r.now));
  const cap = r.settings?.spendCapGbp ?? null;
  const asks = waiting(d);
  const stuck = (d?.campaigns ?? []).filter((c) => c.status === 'paused' && c.pausedBy === 'budget');
  const [hidden, setHidden] = useState(readHidden);
  const box = useRef<HTMLElement>(null);
  const notices: Notice[] = [
    ...asks.map((c): Notice => ({
      id: `${c.id}|${c.approval?.at ?? ''}`, status: 'info', title: `${c.name} is waiting for your approval`,
      text: `${c.createdBy === 'Aisha Patel' ? 'You' : firstName(c.createdBy)} made it for ${plural(c.approval?.patients ?? 0, 'patient')}. Nothing is sent until you approve it.`,
      action: <Button label="Review and send" aria-label={`Review and send ${c.name}`} variant="secondary" size="sm" onClick={() => reviewCampaign(c.id)} />,
    })),
    ...stuck.map((c): Notice => ({
      id: `${c.id}|budget|${c.budgetMonthlyGbp}|${r.now.toISOString().slice(0, 7)}`, status: 'warning', title: `${c.name} is paused`,
      text: `It has used its ${formatMoney(c.budgetMonthlyGbp ?? 0)} budget for this month. Raise it, or carry on by email, which is free.`,
      action: <BudgetActions r={r} c={c} />,
    })),
  ].filter((x) => !hidden.includes(x.id));
  const hide = (id: string) => {
    const next = [...hidden, id];
    localStorage.setItem(HIDDEN, JSON.stringify(next));
    setHidden(next);
    campaignToast('Dismissed. You can still find it in All campaigns.');
    // The close button has gone, so keep the keyboard where it was
    if (notices.length > 1) box.current?.focus({ preventScroll: true });
  };
  const plan = d ? goingOut(d) : [];
  const ideas = d ? worthALook(r, home.data?.freeSlots && availableFrom(home.data.freeSlots, r.services), navigate) : [];
  const k = d?.contacts;
  const registered = k ? k.ready + k.missing + k.checking : 0;
  const thin = d ? d.contactOnly.mobile + d.contactOnly.email + d.contactOnly.both : 0;
  const nom = d?.nomination;
  const cant = k ? k.missing + k.checking : 0;
  const eligible = r.rows.filter((o) => o.offered).sort((a, b) => b.dueNow - a.dueNow).slice(0, 5);
  const weeks = bookedByWeek(d?.campaigns ?? [], r.now);
  const active = patients.data?.health.activeIn12Months;
  const short = (n: number) => (n >= 10 ? formatGbp(n) : formatMoney(n));

  return (
    <RecallPage r={r} title="Campaigns overview" actions={<Button label="New campaign" variant="primary" icon={<Icon name="paper-plane" size={14} />} onClick={() => startCampaign()} />}>
      {!loading && notices.length > 0 && (
        <section ref={box} tabIndex={-1} className="cx-ov__notices" aria-label="Notifications">
          {notices.map((x) => (
            <Banner key={x.id} status={x.status} title={x.title} description={x.text} endContent={<span className="cx-rv__rowact">{x.action}</span>} isDismissable onDismiss={() => hide(x.id)} />
          ))}
        </section>
      )}

      <div className="cx-pt__tiles">
        <SummaryTile label="Registered patients" loading={loading} value={formatCount(registered)} sub={active ? `${formatCount(active)} used a service in the last 12 months` : 'At this branch today'} />
        <SummaryTile
          label="Nominated you for NHS prescriptions"
          loading={loading}
          value={formatCount(nom?.here ?? 0)}
          basis="Patients whose NHS prescriptions are sent here electronically (EPS nomination), as of today."
          sub={nom && <><span>{pct(nom.here, registered)} of registered patients</span><Trend t={trendOf(nom.here, nom.hereLastMonth)} vs="last month" className="cx-ptile__delta" /></>}
        />
        <SummaryTile label="Checked with NHS records" loading={loading} value={formatCount(registered - (k?.checking ?? 0))} basis={`Name, date of birth and NHS number matched with NHS records (PDS). ${formatCount(k?.checking ?? 0)} registered patients don’t match, and ${formatCount(thin)} records don’t have enough details to check.`} sub={<span>{pct(registered - (k?.checking ?? 0), registered + thin)} of all {formatCount(registered + thin)} records</span>} />
        <SummaryTile label="Can get your messages" loading={loading} value={formatCount(k?.ready ?? 0)} basis="Registered patients with a mobile or email, consent recorded, and details that match NHS records." sub={<span>{pct(k?.ready ?? 0, registered)} of registered patients</span>} />
      </div>

      <div className="cx-ov__two">
        {loading || !d || !nom ? <><div className="cx-pt__card"><Blank /></div><div className="cx-pt__card"><Blank /></div></> : (
          <>
            <AskCard
              r={r}
              ask="nominate"
              title={`${formatCount(nom.none)} patients haven’t chosen a pharmacy for NHS prescriptions`}
              text="Ask if they’d like theirs sent to you. It’s always the patient’s choice."
              parts={[{ id: 'here', label: 'Chose you', n: nom.here }, { id: 'none', label: 'No choice yet', n: nom.none }, { id: 'elsewhere', label: 'Chose another pharmacy', n: nom.elsewhere }]}
              action={(n) => `Ask ${plural(n, 'patient')}`}
            />
            <AskCard
              r={r}
              ask="details"
              title={`${formatCount(thin)} records have only a phone number or email`}
              text="Ask for their name, date of birth and address, so they can be checked with NHS records (PDS)."
              parts={[{ id: 'mobile', label: 'Only a mobile', n: d.contactOnly.mobile }, { id: 'both', label: 'Mobile and email', n: d.contactOnly.both }, { id: 'email', label: 'Only an email', n: d.contactOnly.email }]}
              action={(n) => `Ask ${formatCount(n)} for their details`}
            />
          </>
        )}
      </div>

      <div className="cx-ov__three">
        <section className="cx-pt__card cx-ov__card" aria-labelledby="ov-reach">
          <h2 id="ov-reach" className="cx-rv__h">How you can reach patients</h2>
          {loading || !d ? <Blank /> : (
            <>
              <p className="cx-rv__muted">Share of registered patients. Some can be reached in two ways.</p>
              <Bars max={registered} rows={[...[...d.reach].sort((x, y) => y.reachable - x.reachable).map((x) => ({ id: x.channel, label: CHANNEL[x.channel].label, name: CHANNEL[x.channel].label, n: x.reachable, note: pct(x.reachable, registered) })), { id: 'none', label: 'Can’t be reached', name: 'Can’t be reached', n: cant, note: pct(cant, registered) }]} />
              <Link to="/pm/patients/contacts?show=all" className="cx-link">Fix contacts <Icon name="arrow-right" size={12} /></Link>
            </>
          )}
        </section>

        <section className="cx-pt__card cx-ov__card" aria-labelledby="ov-eligible">
          <h2 id="ov-eligible" className="cx-rv__h">Eligible, not booked yet</h2>
          {loading ? <Blank /> : (
            <>
              <p className="cx-rv__muted">The 5 services with the most eligible patients today.</p>
              {eligible.length ? <Bars max={Math.max(...eligible.map((o) => o.dueNow))} rows={eligible.map((o) => ({ id: o.serviceId, label: <Link to={`/pm/campaigns/audiences/${o.serviceId}`} className="cx-ptable__name">{o.name}</Link>, name: o.name, n: o.dueNow - o.excluded.alreadyBooked }))} /> : <p>No one is eligible right now.</p>}
              <Link to="/pm/campaigns/audiences" className="cx-link">See all audiences <Icon name="arrow-right" size={12} /></Link>
            </>
          )}
        </section>

        <section className="cx-pt__card cx-ov__card" aria-labelledby="ov-booked">
          <h2 id="ov-booked" className="cx-rv__h">{loading ? 'Booked after a campaign' : `${plural(m.booked, 'booking')} from campaigns so far this week`}</h2>
          {loading ? <Blank /> : (
            <>
              <p className="cx-rv__muted">Bookings each week, last 6 weeks.</p>
              <div aria-hidden="true"><WeekBarChart data={weeks} valueLabel="Booked after a campaign" /></div>
              <table className="cx-visually-hidden">
                <caption>Bookings from campaigns each week</caption>
                <tbody>{weeks.map((w) => <tr key={w.label}><th scope="row">Week of {w.label}</th><td>{w.value}</td></tr>)}</tbody>
              </table>
              <div className="cx-ov__money">
                <p>
                  <Basis className="cx-num" basis={`Brought in: patients who attended after a campaign message × each service’s price, Monday to today. Cost: texts at ${r.settings?.pricePence.sms ?? 4}p each${whatsappOn(r.settings) ? ` and WhatsApp at ${r.settings!.pricePence.whatsapp}p` : ''}. Email is free.`}>
                    <strong>Cost {short(m.spentGbp)}, brought in {short(m.earnedGbp)}</strong>
                  </Basis>{' '}
                  this week
                </p>
                <SpendMeter cap={cap} spent={spentThisMonth(d?.campaigns ?? [], r.now)} />
              </div>
            </>
          )}
        </section>
      </div>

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

      <section className="cx-pt__card" aria-labelledby="rv-out">
        <div className="cx-rv__headrow">
          <h2 id="rv-out" className="cx-rv__h">Going out, next 7 days</h2>
          <span className="cx-rv__rowact">
          <Link to="/pm/campaigns/all" className="cx-link">See all campaigns <Icon name="arrow-right" size={12} /></Link>
          {!loading && plan.length > 0 && (
            <ExportCsv
              list="Going out"
              head={['Day', 'Campaign', 'Patients', 'Email', 'WhatsApp', 'Text', 'Cost (GBP)', 'Set by']}
              rows={() => plan.map((p) => [p.at.slice(0, 10), p.campaign.name, p.patients, p.email, p.whatsapp, p.sms, p.costGbp.toFixed(2), p.automatic ? 'Automatic' : p.campaign.createdBy])}
            />
          )}
          </span>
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
