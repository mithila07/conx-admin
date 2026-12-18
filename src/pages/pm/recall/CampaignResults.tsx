import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { RecallCampaign } from '../../../types/contract';
import { TrendLineChart } from '../../../components/data/charts';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { SummaryTile, Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatCount, formatMoney, plural } from '../../../lib/format';
import { CAMPAIGN_STATUS, CHANNEL, MATCHED, PATIENT_STATUS, PURPOSE, campaignMoney, patchCampaign, returnText } from '../../../lib/recall';
import { fmtDay, fmtDayTime, useRecall } from './shared';
import '../patients.css';
import './recall.css';

const STAGES: { key: keyof Pick<RecallCampaign, 'sent' | 'delivered' | 'opened' | 'tapped' | 'booked' | 'attended'>; label: string; lost: string }[] = [
  { key: 'sent', label: 'Sent', lost: '' },
  { key: 'delivered', label: 'Delivered', lost: 'not delivered' },
  { key: 'opened', label: 'Opened', lost: 'didn’t open' },
  { key: 'tapped', label: 'Tapped the link', lost: 'didn’t tap' },
  { key: 'booked', label: 'Booked', lost: 'didn’t book' },
  { key: 'attended', label: 'Came in', lost: 'didn’t attend yet' },
];

/** SMS opens can't be measured, so Opened shows only when email is one of the channels (and then counts email). */
const stagesFor = (c: RecallCampaign) => (c.channels.includes('email') ? STAGES : STAGES.filter((s) => s.key !== 'opened'));

/** The title states the finding: when most bookings came, or the step that loses the most patients. */
function funnelFinding(c: RecallCampaign) {
  if (c.within48hPct !== null && c.within48hPct >= 50) return `${c.within48hPct}% of bookings came within 48 hours of the invite`;
  const st = stagesFor(c);
  let worst = { label: '', n: 0, from: 0 };
  for (let i = 1; i < st.length - 1; i++) {
    const from = c[st[i - 1].key];
    const lost = from - c[st[i].key];
    if (lost > worst.n) worst = { label: st[i].lost, n: lost, from };
  }
  return worst.n ? `Most patients are lost at one step: ${formatCount(worst.n)} of ${formatCount(worst.from)} ${worst.label}` : 'Every step is keeping patients';
}

const weekLabel = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** One campaign's results, money first (recall-design.md 4.3). */
export function CampaignResults() {
  const { id } = useParams();
  const r = useRecall();
  const navigate = useNavigate();
  const [toast, setToast] = useState<ToastData | null>(null);
  const location = useLocation();
  // A message from the page that sent the manager here (Send, Save as draft)
  useEffect(() => {
    const t = (location.state as { toast?: string } | null)?.toast;
    if (t) setToast({ text: t });
  }, [location.state]);
  const c = r.data?.campaigns.find((x) => x.id === id) ?? null;
  const loading = r.state === 'loading';

  useEffect(() => {
    document.title = `${c?.name ?? 'Campaign'} · Recall · ConX admin`;
  }, [c?.name]);

  if (r.state === 'error')
    return (
      <div className="cx-pt cx-rc">
        <div className="cx-pt__card">
          <ErrorView what="This campaign" onRetry={r.retry} />
        </div>
      </div>
    );
  if (!loading && !c)
    return (
      <div className="cx-pt cx-rc">
        <div className="cx-pt__card">
          <EmptyView icon="megaphone" title="This campaign doesn’t exist" body="It may have been a draft that was discarded." action={<Link to="/pm/recall/campaigns" className="cx-link">All campaigns</Link>} />
        </div>
      </div>
    );

  const svc = c?.serviceId ? r.services?.find((s) => s.id === c.serviceId) : undefined;
  const aud = c?.audienceId ? r.data?.audiences.find((a) => a.id === c.audienceId) : undefined;
  const m = c ? campaignMoney(c) : null;
  const ret = m ? returnText(m.earnedGbp, m.spentGbp) : null;
  const monthStart = `${r.now.toISOString().slice(0, 7)}-01`;
  const monthSpent = c ? campaignMoney(c, { from: monthStart, to: r.now.toISOString().slice(0, 10) }).spentGbp : 0;
  const running = c && ['always-on', 'sending', 'paused'].includes(c.status);
  const followUp = (segment: string) => navigate(`/pm/recall/campaigns/new?from=${c!.id}&segment=${segment}`);
  const pause = () => {
    if (!c) return;
    const paused = c.status !== 'paused';
    patchCampaign(c.id, { status: paused ? 'paused' : c.when.kind === 'always-on' ? 'always-on' : 'sending' });
    setToast({ text: paused ? 'Paused. Nothing more is sent until you resume it. Patients already invited can still book.' : 'Resumed. Patients due from today are invited again.' });
  };
  const notSent = c && c.sent === 0;

  return (
    <div className="cx-pt cx-rc">
      <Link to="/pm/recall/campaigns" className="cx-rc__back">
        <Icon name="angle-small-left" size={14} /> Campaigns
      </Link>
      <PageHeader
        title={c?.name ?? 'Campaign'}
        subtitle={
          c
            ? [CAMPAIGN_STATUS[c.status].label, PURPOSE[c.purpose].label, svc?.name ?? aud?.name ?? 'Chosen patients', c.when.kind === 'always-on' ? `invites ${c.when.daysBeforeDue} days before due` : `${c.status === 'scheduled' ? 'sends' : 'sent'} ${fmtDayTime(c.when.at)}`, `started ${fmtDay(c.createdAt)} by ${c.createdBy}`].join(' · ')
            : 'Loading'
        }
        actions={
          c ? (
            <>
              {running && <Button label={c.status === 'paused' ? 'Resume' : 'Pause'} variant="secondary" icon={<Icon name={c.status === 'paused' ? 'play' : 'pause'} size={14} />} onClick={pause} />}
              <MoreMenu
                label="More for this campaign"
                variant="secondary"
                items={[
                  { label: 'Duplicate', href: `/pm/recall/campaigns/new?from=${c.id}`, icon: <Icon name="copy-alt" size={14} /> },
                  ...(svc ? [{ label: `${svc.name} settings`, href: `/pm/settings/services/${svc.id}`, icon: <Icon name="settings" size={14} /> }] : []),
                  { label: 'Recall settings', href: '/pm/settings/recall', icon: <Icon name="settings" size={14} /> },
                ]}
              />
            </>
          ) : null
        }
      />

      {c?.status === 'paused' && <p className="cx-rc__pausednote">Paused: nothing is being sent. Patients already invited can still book from their link.</p>}

      {notSent ? (
        <div className="cx-pt__card">
          <EmptyView icon="time-add" title={c!.status === 'scheduled' && c!.when.kind === 'once' ? `Sends ${fmtDayTime(c!.when.at)}` : c!.status === 'always-on' || c!.status === 'sending' ? 'Sending now' : 'Not sent yet'} body="Results appear here as invites go out: who opened, who booked, and what it earned. Most bookings come within 48 hours." action={<Link to={`/pm/recall/campaigns/new?from=${c!.id}`} className="cx-link">Duplicate and change</Link>} />
        </div>
      ) : (
        <>
          <div className="cx-pt__tiles">
            <SummaryTile label="Booked" loading={loading} value={m ? formatMoney(m.bookedGbp) : ''} basis={`${formatCount(c?.booked ?? 0)} bookings × ${formatMoney(c?.priceGbp ?? 0)}, the price when they booked.`} sub={<span className="cx-num">{plural(c?.booked ?? 0, 'booking')}, {c && c.sent ? Math.round((c.booked / c.sent) * 100) : 0}% of patients invited</span>} />
            <SummaryTile label="Earned" loading={loading} value={m ? formatMoney(m.earnedGbp) : ''} basis="Bookings the patient attended and paid for (or the NHS paid)." sub={<span className="cx-num">{plural(c?.attended ?? 0, 'appointment')} attended</span>} />
            <SummaryTile
              label="Spent"
              loading={loading}
              value={m ? formatMoney(m.spentGbp) : ''}
              basis={`Messages sent, at ${r.settings?.pricePence.sms ?? 4}p an SMS. Email is free. SMS ${formatCount(c?.byChannel.find((x) => x.channel === 'sms')?.sent ?? 0)}, email ${formatCount(c?.byChannel.find((x) => x.channel === 'email')?.sent ?? 0)}.`}
              sub={
                <span className="cx-num">
                  {c?.budgetMonthlyGbp ? `${formatMoney(monthSpent)} of the ${formatMoney(c.budgetMonthlyGbp)} spend limit this month` : 'Email only, no spend limit needed'} · {c && c.booked ? formatMoney(c.spentGbp / c.booked) : '£0.00'} a booking
                </span>
              }
            />
            <SummaryTile label="Return" loading={loading} value={ret ? ret.replace(' back for every £1', '') : '–'} basis="Earned ÷ spent." sub={<span>{ret?.startsWith('£') ? 'back for every £1 spent' : 'Bookings earn when patients attend'}</span>} />
          </div>

          <div className="cx-rc__pair is-wide">
            <section className="cx-pt__card" aria-labelledby="cx-rc-funnel">
              <h2 id="cx-rc-funnel" className="cx-rc__cardtitle">
                {c ? funnelFinding(c) : <Skeleton width={260} height={16} />}
              </h2>
              <p className="cx-rc__cardhelp">From invite to appointment. Each bar is a share of patients invited.</p>
              {c && (
                <ol className="cx-rc__funnel">
                  {stagesFor(c).map((s, i, st) => {
                    const n = c[s.key];
                    const prev = i ? c[st[i - 1].key] : n;
                    return (
                      <li key={s.key} className="cx-rc__fstep">
                        <span className="cx-rc__flabel">{s.label}</span>
                        <span className="cx-rc__fbar" aria-hidden="true">
                          <span style={{ width: `${c.sent ? (n / c.sent) * 100 : 0}%` }} />
                        </span>
                        <span className="cx-num cx-rc__fn">{formatCount(n)}</span>
                        <span className="cx-num cx-rc__fdrop">{i > 0 && prev > 0 ? `${Math.round((n / prev) * 100)}% of the step before` : ''}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
              {c && (c.answers.walkIn > 0 || c.answers.notForMe > 0) && (
                <p className="cx-rc__answers">
                  Patients who answered without booking: <span className="cx-num cx-set__strong">{formatCount(c.answers.walkIn)}</span> said they’ll walk in,{' '}
                  <span className="cx-num cx-set__strong">{formatCount(c.answers.notForMe)}</span> said “Not for me” and won’t be invited for {svc ? svc.name.toLowerCase() : 'this'} again.
                </p>
              )}
              <p className="cx-rc__counting">
                Counted if booked within {r.settings?.countWithinDays ?? 14} days of the invite, online or by phone or in person (matched by NHS number).{' '}
                <SettingsLink to="recall">Recall settings</SettingsLink>
              </p>
            </section>

            <section className="cx-pt__card cx-rc__follow" aria-labelledby="cx-rc-follow">
              <h2 id="cx-rc-follow" className="cx-rc__cardtitle">
                Follow up
              </h2>
              <p className="cx-rc__cardhelp">A second invite is cheap and often books as many again. Each starts a new campaign for that group, with the same service and purpose.</p>
              {c && (
                <ul className="cx-rc__followlist">
                  {[
                    { seg: 'not-opened', label: c.channels.includes('email') ? 'Didn’t open or tap' : 'Didn’t tap the link', n: c.followUp.notOpened, help: 'Try another channel' },
                    { seg: 'not-booked', label: 'Tapped, not booked', n: c.followUp.notBooked, help: 'A reminder with a different time' },
                    { seg: 'not-attended', label: 'Booked, didn’t attend', n: c.followUp.notAttended, help: 'Invite them to rebook' },
                  ].map((f) => (
                    <li key={f.seg}>
                      <button type="button" className="cx-rc__followbtn" disabled={f.n === 0} onClick={() => followUp(f.seg)}>
                        <span className="cx-num cx-rc__follown">{formatCount(f.n)}</span>
                        <span className="cx-rc__followtext">
                          <span className="cx-set__strong">{f.label}</span>
                          <span className="cx-set__muted">{f.n === 0 ? 'No one' : f.help}</span>
                        </span>
                        {f.n > 0 && <Icon name="arrow-right" size={14} />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="cx-rc__pair">
            <section className="cx-pt__card" aria-labelledby="cx-rc-channels">
              <h2 id="cx-rc-channels" className="cx-rc__cardtitle">
                {c && c.byChannel.length > 1 ? `${CHANNEL[[...c.byChannel].sort((a, b) => b.booked / (b.sent || 1) - a.booked / (a.sent || 1))[0].channel].label} books the most patients for each invite` : 'By channel'}
              </h2>
              <p className="cx-rc__cardhelp">Each patient gets one invite, on the first channel they can receive.</p>
              {c && (
                <Table aria-label="Results by channel" verticalAlign="top">
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell scope="col">Channel</TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">Sent</TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">Booked</TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">Spent</TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {c.byChannel.map((b) => (
                      <TableRow key={b.channel}>
                        <TableCell>
                          <span className="cx-rc__chname">
                            <Icon name={CHANNEL[b.channel].icon} size={14} /> {CHANNEL[b.channel].label}
                          </span>
                        </TableCell>
                        <TableCell className="cx-table__num">
                          <span className="cx-num">{formatCount(b.sent)}</span>
                        </TableCell>
                        <TableCell className="cx-table__num">
                          <span className="cx-num">
                            {formatCount(b.booked)} · {b.sent ? Math.round((b.booked / b.sent) * 100) : 0}%
                          </span>
                        </TableCell>
                        <TableCell className="cx-table__num">
                          <span className="cx-num">{formatMoney(b.spentGbp)}</span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </section>
            <section className="cx-pt__card" aria-labelledby="cx-rc-weeks">
              <h2 id="cx-rc-weeks" className="cx-rc__cardtitle">
                {c && c.weeks.length > 2 ? (c.weeks[c.weeks.length - 2].booked < c.weeks[0].booked ? 'Bookings settle after the first weeks, as the due list empties' : 'Bookings are holding up week on week') : 'Bookings each week'}
              </h2>
              <p className="cx-rc__cardhelp">Bookings from this campaign, by week they were made.</p>
              {c && <TrendLineChart data={c.weeks.map((w) => ({ label: weekLabel(w.week), value: w.booked }))} valueLabel="Bookings" height={200} />}
            </section>
          </div>

          <section className="cx-pt__card" aria-labelledby="cx-rc-patients">
            <header className="cx-rc__cardhead">
              <div>
                <h2 id="cx-rc-patients" className="cx-rc__cardtitle">
                  Patients
                </h2>
                <p className="cx-rc__cardhelp">
                  The latest {c?.patients.length ?? 0} of {formatCount(c?.sent ?? 0)} invited. Bookings also show in Appointments with the source Recall.
                </p>
              </div>
              <Link to={`/pm/appointments?view=list&through=recall`} className="cx-link">
                Recall bookings in Appointments <Icon name="arrow-right" size={11} />
              </Link>
            </header>
            {c && (
              <div className="cx-ptable__wrap">
                <Table aria-label="Patients invited" hasHover verticalAlign="top">
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell scope="col">Patient</TableHeaderCell>
                      <TableHeaderCell scope="col">Invited by</TableHeaderCell>
                      <TableHeaderCell scope="col">Status</TableHeaderCell>
                      <TableHeaderCell scope="col">Booked for</TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">Earned</TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {c.patients.map((p) => (
                      <TableRow key={p.patientId}>
                        <TableCell>
                          <Link to={`/pm/patients/${p.patientId}`} className="cx-link">
                            {p.name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <span className="cx-rc__chname">
                            <Icon name={CHANNEL[p.channel].icon} size={13} /> {CHANNEL[p.channel].label}
                          </span>
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={PATIENT_STATUS[p.status].tone} label={PATIENT_STATUS[p.status].label} />
                        </TableCell>
                        <TableCell>
                          <span className="cx-ptable__cell">
                            <span className="cx-num">{p.bookedFor ? fmtDayTime(p.bookedFor) : '–'}</span>
                            {p.matched && <span className="cx-ptable__sub">{MATCHED[p.matched]}</span>}
                          </span>
                        </TableCell>
                        <TableCell className="cx-table__num">
                          <span className="cx-num">{p.gbp ? formatMoney(p.gbp) : '–'}</span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
        </>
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
