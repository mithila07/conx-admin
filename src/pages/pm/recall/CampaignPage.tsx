import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextArea } from '@astryxdesign/core/TextArea';
import type { PatientsPage, RecallCampaign, RecallChannel } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { errorStatus } from '../../../components/astryx/status';
import { Tabs } from '../../../components/patients/Tabs';
import { Icon } from '../../../components/ui/Icon';
import { SettingsCog } from '../../../components/ui/SettingsLink';
import { EmptyView, Skeleton } from '../../../components/ui/States';
import { ASKS, askOf } from '../../../lib/asks';
import { campaignToast } from '../../../lib/campaignNav';
import { audienceQuery, campaignLines, countByChannel, readOf, type PatientLine } from '../../../lib/campaignPatients';
import { CAMPAIGN_TEMPLATES, templateOf, wordsOf } from '../../../lib/campaignTemplates';
import { formatCount, formatMoney, plural } from '../../../lib/format';
import { CHANNEL, campaignMoney, serviceFacts, canSendInvites, channelWords, costOf, inOrder, logRecall, patchCampaign, sentWords, smsSegments, thisWeek, useRecallChanges } from '../../../lib/recall';
import { useMock } from '../../../lib/useMock';
import { Preview } from './NewCampaign';
import { BudgetActions, HistoryModal, InviteMenu, InviteStatus, followUpFor, pause, restart } from './parts';
import { ExcludedPanel, PatientTable } from './PatientTable';
import { Fact, PurposeTag, RecallPage, firstName, fmtDay, fmtDayTime, purposeWords, useRecall, type Recall } from './shared';

const ME = 'Aisha Patel';
type People = ReturnType<typeof campaignLines>;

/** One campaign: how it's doing, who it's for, what it says and what came back (campaigns-rework-plan.md 3.3). */
export function CampaignPage() {
  const { id } = useParams();
  const r = useRecall();
  const { edits } = useRecallChanges();
  const records = useMock<PatientsPage>('patients', r.branchId);
  const [params, setParams] = useSearchParams();
  const [history, setHistory] = useState(false);
  const c = r.data?.campaigns.find((x) => x.id === id);
  const loading = r.state === 'loading' || !r.services || !r.settings || records.state === 'loading';
  const people = useMemo(() => (c && !loading ? campaignLines(r, c, edits, records.data?.rows ?? []) : null), [c, loading, edits, r.data, r.rows, r.settings]); // eslint-disable-line react-hooks/exhaustive-deps
  const tab = params.get('tab') ?? 'overview';
  const open = (t: string) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });
  const back = <Link to="/pm/campaigns/all" className="cx-link cx-rv__back"><Icon name="angle-small-left" size={14} /> All campaigns</Link>;

  if (loading || !c || !people)
    return (
      <RecallPage r={r} title="Campaign" back={back}>
        <div className="cx-pt__card">
          {loading ? <><Skeleton width="40%" height={22} /><Skeleton height={220} style={{ marginTop: 16 }} /></> : <EmptyView icon="paper-plane" title="We can’t find that campaign" body="It may have been removed." />}
        </div>
      </RecallPage>
    );

  const live = ['always-on', 'sending', 'scheduled'].includes(c.status);
  const order = c.order ?? inOrder(c.channels);
  const a = people.audience;
  const books = serviceFacts(r, c.serviceId)?.name;
  const since = c.when.kind === 'always-on' ? (c.status === 'draft' || c.status === 'needs-approval' ? 'not started' : `since ${fmtDay(c.createdAt)}`) : c.sent ? `sent ${fmtDay(c.when.at)}` : c.status === 'scheduled' ? `goes ${fmtDayTime(c.when.at)}` : 'not sent';
  return (
    <div className="cx-pt cx-rv cx-cp">
      <title>{`${c.name} · Campaigns · ConX admin`}</title>
      {back}
      <header className="cx-cp__head">
        <div>
          <div className="cx-cp__name">
            <h1 className="cx-page-header__title">{c.name}</h1>
            <InviteStatus c={c} />
          </div>
          <p className="cx-rv__muted cx-num">
            Audience: {a && a.kind !== 'picked' ? <Link className="cx-link" to={`/pm/campaigns/audiences/${a.id}`}>{a.name}</Link> : (a?.name ?? 'not chosen')}
            {c.when.kind === 'always-on' ? ', live' : ''}{books ? ` · books ${books}` : ''} · {channelWords(order, order)} · {since}
          </p>
        </div>
        <div className="cx-cp__do">
          {live && <Button label="Pause" variant="secondary" icon={<Icon name="pause" size={13} />} onClick={() => pause(r, c)} />}
          {c.status === 'paused' && c.pausedBy !== 'budget' && <Button label="Start again" variant="secondary" icon={<Icon name="play" size={13} />} onClick={() => restart(r, c)} />}
          <InviteMenu r={r} c={c} onHistory={() => setHistory(true)} withExport />
        </div>
      </header>

      {c.status === 'needs-approval' && <Approval r={r} c={c} people={people} />}

      <Tabs
        label={c.name}
        controls="cp-panel"
        current={tab}
        onChange={open}
        items={[
          { id: 'overview', label: 'Overview' },
          { id: 'audience', label: 'Audience', count: people.included.length },
          { id: 'message', label: 'Message' },
          { id: 'results', label: 'Results' },
        ]}
      />
      <div id="cp-panel" role="tabpanel" aria-label={tab} className="cx-cp__panel">
        {tab === 'audience' ? <AudienceTab r={r} c={c} people={people} /> : tab === 'message' ? <MessageTab r={r} c={c} order={order} /> : tab === 'results' ? <ResultsTab r={r} c={c} lines={people.included} /> : <Overview r={r} c={c} onTab={open} />}
      </div>
      {history && r.data && <HistoryModal data={r.data} c={c} onClose={() => setHistory(false)} />}
    </div>
  );
}

/** Someone else's campaign, waiting: approve it as it stands, or send it back with a note. */
function Approval({ r, c, people }: { r: Recall; c: RecallCampaign; people: People }) {
  const [back, setBack] = useState(false);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const going = people.included;
  const order = c.order ?? inOrder(c.channels);
  const later = c.when.kind === 'once' && new Date(c.when.at) > r.now ? c.when.at : null;
  const automatic = c.when.kind === 'always-on';
  const now = !automatic && !later;
  const ask = askOf(c);
  const free = ask ? going.length : c.serviceId ? (r.rows.find((o) => o.serviceId === c.serviceId)?.freeSlots.fortnight ?? r.data!.freeSlots.fortnight) : r.data!.freeSlots.fortnight;
  const n = c.paced && free > 0 ? Math.min(free, going.length) : going.length;
  const split = countByChannel(going.slice(0, n), order);
  const segments = smsSegments(wordsOf(r, c).sms.body).segments;
  const costs = costOf(split, r.settings!.pricePence, segments);
  const allowed = canSendInvites();
  const approve = () => {
    patchCampaign(c.id, {
      status: automatic ? 'always-on' : later ? 'scheduled' : 'sending',
      audienceQuery: audienceQuery(c), audienceSize: going.length, slotsFor: ask ? null : Math.min(going.length, free),
      ...(now ? { sent: n, spentGbp: costs.total, byChannel: order.map((ch) => ({ channel: ch, sent: split[ch], delivered: 0, tapped: 0, booked: 0, spentGbp: costs[ch], ...(ch === 'email' ? { opened: 0 } : {}) })), weeks: [{ week: thisWeek(r.now).from, sent: n, booked: 0, attended: 0, spentGbp: costs.total }] } : {}),
    });
    logRecall({ at: r.now.toISOString(), campaignId: c.id, text: `Approved by ${firstName(ME)}${now ? `. Sent to ${plural(n, 'patient')}: ${sentWords(split)}` : ''}` });
    campaignToast(now ? `Approved. Sending to ${plural(n, 'patient')}.` : automatic ? 'Approved. It sends on its own from now on.' : `Approved. It goes ${fmtDayTime(later!)}.`);
  };
  const sendBack = () => {
    setTried(true);
    if (!note.trim()) return;
    patchCampaign(c.id, { status: 'draft', approval: { ...c.approval!, note: note.trim() } });
    logRecall({ at: r.now.toISOString(), campaignId: c.id, text: `Sent back to ${firstName(c.createdBy)} with a note` });
    campaignToast(`Sent back to ${firstName(c.createdBy)}. Nothing was sent.`);
  };
  return (
    <>
      <Banner
        status="info"
        title={`${c.createdBy === ME ? 'You asked' : `${c.createdBy} is asking you`} ${c.createdBy === ME ? 'for approval' : 'to approve this'}`}
        description={`${c.approval?.reason ?? 'Needs approval'}. It goes to ${plural(going.length, 'patient')}${n < going.length ? `, ${formatCount(n)} first` : ''}, and costs about ${formatMoney(costs.total)}. ${ask ? '' : `${plural(free, 'available appointment')} in the next 14 days. `}Untick anyone under Audience before you send.`}
        endContent={
          allowed ? (
            <span className="cx-rv__rowact">
              <Button label="Send back with a note" variant="secondary" size="sm" onClick={() => setBack(true)} />
              <Button label="Approve and send" variant="primary" size="sm" isDisabled={!going.length} onClick={approve} />
            </span>
          ) : undefined
        }
      />
      <Modal
        isOpen={back}
        onClose={() => setBack(false)}
        title="Send it back"
        subtitle={c.name}
        width={480}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onClick={() => setBack(false)} />
            <Button label="Send back" variant="primary" onClick={sendBack} />
          </>
        }
      >
        <TextArea label={`Note to ${firstName(c.createdBy)}`} rows={3} value={note} onChange={setNote} status={errorStatus(tried && !note.trim() ? 'Say what to change.' : undefined)} />
      </Modal>
    </>
  );
}

function Overview({ r, c, onTab }: { r: Recall; c: RecallCampaign; onTab: (t: string) => void }) {
  const navigate = useNavigate();
  const m = campaignMoney(c);
  const ask = askOf(c);
  const f = followUpFor(c);
  const reads = c.byChannel.flatMap((b) => readOf(b) ?? []);
  const sent = c.sent > 0;
  const v = (n: number) => (sent ? formatCount(n) : '–');
  const next: { text: ReactNode; action?: ReactNode } =
    c.status === 'draft' ? { text: c.approval?.note ? `Sent back: ${c.approval.note}` : 'This is a draft. Nothing has been sent.', action: <Button label="Finish and send" variant="primary" onClick={() => navigate(`/pm/campaigns/new?draft=${c.id}`)} /> }
    : c.status === 'needs-approval' ? { text: 'Check who it goes to, then approve it above.', action: <Button label="See the audience" variant="secondary" onClick={() => onTab('audience')} /> }
    : c.status === 'paused' && c.pausedBy === 'budget' ? { text: `Its monthly budget of ${formatMoney(c.budgetMonthlyGbp ?? 0)} is used, so it has stopped.`, action: <BudgetActions r={r} c={c} /> }
    : f.can ? { text: `${formatCount(f.n)} patients haven’t booked. They can have one more message.`, action: <Button label={f.label} variant="primary" onClick={f.open} /> }
    : c.followedUp ? { text: 'The follow-up has been sent. Patients get no more than 2 messages, so there’s nothing more to do.' }
    : sent && c.reminderIfNotBookedDays ? { text: `${formatCount(c.sent - c.booked)} haven’t ${ask ? 'replied' : 'booked'} yet. They get one more message after ${c.reminderIfNotBookedDays} days, automatically.` }
    : { text: c.status === 'scheduled' && c.when.kind === 'once' ? `Nothing to do. It goes ${fmtDayTime(c.when.at)}.` : 'Nothing to do. Results show here as patients reply.' };
  return (
    <section className="cx-pt__card cx-rv__card" aria-label="How it’s doing">
      <div className="cx-rv__facts cx-cp__facts is-large">
        <Fact label="Sent">{v(c.sent)}</Fact>
        <Fact label="Delivered">{v(c.delivered)}</Fact>
        <Fact label="Opened or read" sub={c.channels.includes('sms') ? 'Texts can’t tell us' : undefined}>{sent && reads.length ? formatCount(reads.reduce((x, y) => x + y, 0)) : '–'}</Fact>
        <Fact label="Clicked">{v(c.tapped)}</Fact>
        <Fact label={ask ? ASKS[ask].done : 'Booked'}>{v(c.booked)}</Fact>
        {!ask && <Fact label="Attended">{v(c.attended)}</Fact>}
        <Fact label="Cost">{sent ? formatMoney(m.spentGbp) : '–'}</Fact>
        {!ask && <Fact label="Brought in">{sent ? formatMoney(m.earnedGbp) : '–'}</Fact>}
      </div>
      {c.slotsFor && sent ? <p className="cx-num cx-rv__slots">Booked {formatCount(c.booked)} of the {formatCount(c.slotsFor)} available appointments it was sent for</p> : null}
      <div className="cx-cp__next">
        <p><strong>What to do next</strong>{next.text}</p>
        {next.action}
      </div>
    </section>
  );
}

function AudienceTab({ r, c, people }: { r: Recall; c: RecallCampaign; people: People }) {
  const before = c.sent === 0 && ['draft', 'needs-approval', 'scheduled'].includes(c.status);
  const out = new Set(c.excludedIds ?? []);
  const autoIds = new Set(people.auto.map((x) => x.line.id));
  const mine = people.manual.filter((l) => !autoIds.has(l.id));
  const pickable = before ? [...people.included, ...mine] : people.included;
  const exclude = (ids: string[], gone: boolean) => {
    const next = new Set(out);
    ids.forEach((i) => (gone ? next.add(i) : next.delete(i)));
    const size = pickable.filter((l) => !next.has(l.id)).length;
    patchCampaign(c.id, { excludedIds: [...next], audienceSize: size, ...(c.approval ? { approval: { ...c.approval, patients: size } } : {}) });
  };
  const stop = (picked: PatientLine[], done: () => void) => {
    patchCampaign(c.id, { stoppedIds: [...new Set([...(c.stoppedIds ?? []), ...picked.map((l) => l.id)])] });
    logRecall({ at: r.now.toISOString(), campaignId: c.id, text: `${firstName(ME)} stopped further messages to ${plural(picked.length, 'patient')}` });
    campaignToast(`${plural(picked.length, 'patient')} will get nothing more from this campaign.`);
    done();
  };
  const more = !['finished'].includes(c.status);
  return (
    <section className="cx-pt__card" aria-label="Audience">
      {!before && <p className="cx-rv__muted cx-cp__note">It has been sent, so who it went to can’t be changed.{more && ' You can stop further messages to anyone.'}</p>}
      <PatientTable
        key={`${c.id}-${before}`}
        label={c.name}
        lines={pickable}
        withStatus={!before}
        stopped={new Set(c.stoppedIds ?? [])}
        {...(before ? { pick: { excluded: out, onChange: exclude } } : more ? { actions: (picked: PatientLine[], done: () => void) => <Button label="Stop further messages" variant="secondary" size="sm" icon={<Icon name="ban" size={13} />} onClick={() => stop(picked, done)} /> } : {})}
        onExport={() => logRecall({ at: r.now.toISOString(), campaignId: c.id, text: `${ME} exported the patients in this campaign` })}
        empty={{ title: c.sent ? 'Patients show here as messages go out' : 'No one in this campaign yet', body: before ? 'See why under Excluded.' : 'Check back after the next send.' }}
      />
      {!before && c.channels.includes('sms') && <p className="cx-rv__muted cx-cp__note">Texts have no read receipts, so Delivered is as far as a text shows until the patient clicks.</p>}
      <ExcludedPanel manual={mine} auto={people.auto} onAddBack={before ? (ids) => exclude(ids, false) : undefined} />
    </section>
  );
}

function MessageTab({ r, c, order }: { r: Recall; c: RecallCampaign; order: RecallChannel[] }) {
  const [on, setOn] = useState<RecallChannel>(order[0]);
  const channel = order.includes(on) ? on : order[0];
  const t = CAMPAIGN_TEMPLATES.find((x) => x.id === templateOf(c))!;
  const draft = c.status === 'draft';
  return (
    <section className="cx-pt__card cx-cp__msg" aria-label="Message">
      <div>
        <h2 className="cx-rv__h">{t.name}</h2>
        <p className="cx-rv__muted">{t.help}.</p>
        <PurposeTag purpose={c.purpose} ask={askOf(c)} />
        <p className="cx-rv__muted">{purposeWords(c.purpose, askOf(c)).help}</p>
        {draft ? <Button label="Edit the message" variant="secondary" href={`/pm/campaigns/new?draft=${c.id}&step=message`} /> : <p className="cx-rv__muted">{c.sent ? 'This is what patients got.' : 'This is what patients will get.'} The wording can be changed only while it’s a draft.</p>}
      </div>
      <div className="cx-nc__preview">
        {order.length > 1 && (
          <SegmentedControl label="Preview" value={channel} onChange={(v) => setOn(v as RecallChannel)}>
            {order.map((x) => <SegmentedControlItem key={x} value={x} label={CHANNEL[x].label} icon={<Icon name={CHANNEL[x].icon} size={14} />} />)}
          </SegmentedControl>
        )}
        <Preview r={r} channel={channel} words={wordsOf(r, c)} serviceId={c.serviceId} purpose={c.purpose} ask={askOf(c)} />
      </div>
    </section>
  );
}

function ResultsTab({ r, c, lines }: { r: Recall; c: RecallCampaign; lines: PatientLine[] }) {
  const days = r.settings?.countWithinDays ?? 14;
  const ask = askOf(c);
  const booked = useMemo(() => lines.filter((l) => l.bookedFor), [lines]);
  const order = c.order ?? inOrder(c.channels);
  const rows = [...c.byChannel].sort((a, b) => order.indexOf(a.channel) - order.indexOf(b.channel));
  if (!c.sent)
    return <section className="cx-pt__card"><EmptyView icon="chart-histogram" title="No results yet" body="They show here once the campaign has been sent." compact /></section>;
  return (
    <>
      <section className="cx-pt__card" aria-labelledby="cp-by">
        <h2 id="cp-by" className="cx-rv__h">By channel</h2>
        <SettingsCog to="campaigns" name="Campaigns" reason="How many days a booking counts for" corner />
        <div className="cx-ptable__wrap">
          <Table aria-label="Results by channel" className="cx-rv__table">
            <TableHeader>
              <TableRow isHeaderRow>
                <TableHeaderCell scope="col">Channel</TableHeaderCell>
                {['Sent', 'Delivered', 'Opened or read', 'Clicked', ask ? ASKS[ask].done : 'Booked', 'Cost', ask ? 'Cost each' : 'Cost per booking'].map((h) => <TableHeaderCell key={h} scope="col" className="cx-table__num">{h}</TableHeaderCell>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((b) => {
                const read = readOf(b);
                return (
                  <TableRow key={b.channel}>
                    <TableCell><strong className="cx-rv__ch"><Icon name={CHANNEL[b.channel].icon} size={14} />{CHANNEL[b.channel].label}</strong></TableCell>
                    {[formatCount(b.sent), formatCount(b.delivered), read === undefined ? 'Not known' : formatCount(read), formatCount(b.tapped), formatCount(b.booked), b.spentGbp ? formatMoney(b.spentGbp) : 'Free', !b.booked ? '–' : b.spentGbp ? formatMoney(b.spentGbp / b.booked) : 'Free'].map((x, i) => <TableCell key={i} className="cx-table__num"><span className="cx-num">{x}</span></TableCell>)}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <p className="cx-rv__muted cx-cp__note">{ask ? `Counts replies within ${days} days of the message.` : `Counts bookings made within ${days} days of the message, online, by phone or in person.`} Texts can’t tell us when they’re opened.</p>
      </section>
      {!ask && <section className="cx-pt__card" aria-labelledby="cp-book">
        <h2 id="cp-book" className="cx-rv__h">Bookings</h2>
        <PatientTable label={`${c.name} bookings`} lines={booked} withStatus booking onExport={() => logRecall({ at: r.now.toISOString(), campaignId: c.id, text: `${ME} exported the bookings from this campaign` })} empty={{ title: 'No bookings yet', body: 'They show here as patients book.' }} />
      </section>}
    </>
  );
}
