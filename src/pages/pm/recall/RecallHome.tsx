import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Modal } from '../../../components/astryx/Modal';
import { FundingBadge } from '../../../components/data/FundingBadge';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { SummaryTile, Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { PeriodControl, type PeriodValue } from '../../../components/shell/PeriodControl';
import { Icon } from '../../../components/ui/Icon';
import { Basis } from '../../../components/ui/Money';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatCount, formatMoney, plural } from '../../../lib/format';
import { PRESET_LABELS, formatRange, inSentence, presetRange } from '../../../lib/period';
import { previousRange } from '../../../lib/appointments';
import { recallState, requestRecall } from '../../../lib/addons';
import { CAMPAIGN_STATUS, CHANNEL, asOfText, campaignMoney, returnText, spentThisMonth, totalMoney, type OpportunityRow } from '../../../lib/recall';
import { RecallTabs, fmtDay, useRecall } from './shared';
import '../patients.css';
import './recall.css';

/** Recall home: what money is waiting, and one step to invite those patients (recall-design.md 4.1). */
export function RecallHome() {
  const r = useRecall();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<PeriodValue>({ period: presetRange('last-30'), compare: 'previous-period' });
  const [toast, setToast] = useState<ToastData | null>(null);
  const [lookup, setLookup] = useState(false);
  const [product, setProduct] = useState(recallState());
  const active = product === 'in-use';
  const loading = r.state === 'loading';

  useEffect(() => {
    document.title = 'Recall · ConX admin';
  }, []);

  const offered = r.rows.filter((o) => o.offered);
  const waiting = offered.reduce((n, o) => n + o.value, 0);
  const campaigns = r.data?.campaigns ?? [];
  const m = totalMoney(campaigns, period.period);
  const prev = totalMoney(campaigns, previousRange(period.period));
  const periodLabel = period.period.preset === 'custom' ? formatRange(period.period) : PRESET_LABELS[period.period.preset];
  const ret = returnText(m.earnedGbp, m.spentGbp);
  const cap = r.settings?.spendCapGbp ?? null;
  const month = spentThisMonth(campaigns, r.now);
  const running = campaigns.filter((c) => c.status === 'always-on' || c.status === 'sending');
  const busy = (o: OpportunityRow) => campaigns.find((c) => c.serviceId === o.serviceId && ['always-on', 'sending', 'scheduled'].includes(c.status));
  // The biggest opportunity nobody is working on yet: one clear next step
  const top = useMemo(() => offered.filter((o) => !busy(o) && o.contactable > 0).sort((a, b) => b.value - a.value)[0], [offered, campaigns]); // eslint-disable-line react-hooks/exhaustive-deps
  const pastRate = (serviceId: string) => {
    const cs = campaigns.filter((c) => c.serviceId === serviceId && c.sent >= 50);
    return cs.length ? cs.reduce((n, c) => n + c.booked, 0) / cs.reduce((n, c) => n + c.sent, 0) : null;
  };
  const allRate = (() => {
    const cs = campaigns.filter((c) => c.sent >= 50);
    return cs.length ? cs.reduce((n, c) => n + c.booked, 0) / cs.reduce((n, c) => n + c.sent, 0) : null;
  })();
  const invite = (serviceId: string) => navigate(`/pm/recall/campaigns/new?service=${encodeURIComponent(serviceId)}`);

  const request = () => {
    requestRecall();
    setProduct('requested');
    setToast({ text: 'Recall requested. Healthya will call you within 2 working days. Nothing is added to your bill until the account owner agrees.' });
  };

  return (
    <div className="cx-pt cx-rc">
      <PageHeader
        title="Recall"
        subtitle={`${r.branch} · ${r.data ? asOfText(r.data.asOf) : 'Invite patients who are due a service'}`}
        period={active ? <PeriodControl value={period} onChange={setPeriod} presets={['last-7', 'last-30', 'this-month']} compareOptions={[]} /> : undefined}
        actions={
          active ? (
            <>
              <Button label="New campaign" variant="primary" icon={<Icon name="plus" size={14} />} onClick={() => navigate('/pm/recall/campaigns/new')} />
              <MoreMenu
                label="More for Recall"
                variant="secondary"
                items={[
                  { label: 'Recall settings', href: '/pm/settings/recall', icon: <Icon name="settings" size={14} /> },
                  { label: 'Message templates', href: '/pm/settings/message-templates', icon: <Icon name="envelope" size={14} /> },
                ]}
              />
            </>
          ) : null
        }
      />
      {active && <RecallTabs />}

      {r.state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Recall" onRetry={r.retry} />
        </div>
      ) : r.state === 'empty' ? (
        <div className="cx-pt__card">
          <EmptyView icon="megaphone" title="No patients are due a service yet" body="Patients appear here when a service they had is due again, worked out from your bookings each morning. Services need a due-back interval to count." action={<SettingsLink to="services">Services</SettingsLink>} />
        </div>
      ) : (
        <>
          {!active && (
            <section className="cx-rc__pitch" aria-labelledby="cx-rc-pitch">
              <div>
                <p className="cx-rc__eyebrow">Waiting at {r.branch}</p>
                <h2 id="cx-rc-pitch" className="cx-rc__pitchvalue cx-num">
                  {loading ? <Skeleton width={200} height={32} /> : formatMoney(waiting)}
                </h2>
                <p className="cx-rc__pitchtext">
                  from {loading ? '…' : formatCount(offered.reduce((n, o) => n + o.contactable, 0))} patients due a service you offer, if they all booked. Recall invites them for you, and shows what each invite earned.
                </p>
              </div>
              <div className="cx-rc__pitchact">
                {product === 'requested' ? (
                  <p className="cx-rc__requested">
                    <Icon name="check" size={14} /> Requested. Healthya will call you within 2 working days.
                  </p>
                ) : (
                  <Button label="Request Recall" variant="primary" size="lg" onClick={request} />
                )}
                <Link to="/pm/account/products" className="cx-link">
                  About Healthya products
                </Link>
              </div>
            </section>
          )}

          {active && (
            <div className="cx-pt__tiles">
              <SummaryTile
                label="Waiting"
                loading={loading}
                value={formatMoney(waiting)}
                basis="Patients due and contactable × each service’s price (your private price, or the NHS fee). If everyone booked."
                sub={<span className="cx-num">{plural(offered.reduce((n, o) => n + o.contactable, 0), 'patient')} you can contact, {offered.length} services</span>}
              />
              <SummaryTile
                label={`Booked from Recall, ${inSentence(periodLabel)}`}
                loading={loading}
                value={formatMoney(m.bookedGbp)}
                basis={`Appointments booked from an invite, online or matched by NHS number when the patient phoned or walked in, within ${r.settings?.countWithinDays ?? 14} days of the invite. At each service’s price.`}
                sub={
                  <span className="cx-num">
                    {plural(m.booked, 'booking')} · {formatMoney(prev.bookedGbp)} the 30 days before
                  </span>
                }
              />
              <SummaryTile
                label={`Earned, ${inSentence(periodLabel)}`}
                loading={loading}
                value={formatMoney(m.earnedGbp)}
                basis="Those appointments the patient attended and paid for (or the NHS paid)."
                sub={<span className="cx-num">{plural(m.attended, 'appointment')} attended</span>}
              />
              <SummaryTile
                label={`Spent, ${inSentence(periodLabel)}`}
                loading={loading}
                value={formatMoney(m.spentGbp)}
                basis={`What the invites cost: SMS at ${r.settings?.pricePence.sms ?? 4}p a message, email free. Return is earned ÷ spent.`}
                sub={
                  <>
                    <span className="cx-num cx-rc__return">{ret ?? 'Nothing spent'}</span>
                    {cap !== null && (
                      <span className="cx-num">
                        {formatMoney(month)} of your {formatMoney(cap)} monthly cap
                      </span>
                    )}
                  </>
                }
              />
            </div>
          )}

          {active && top && !loading && (
            <section className="cx-rc__next" aria-labelledby="cx-rc-next">
              <span className="cx-rc__nexticon" aria-hidden="true">
                <Icon name="bullseye-arrow" size={20} />
              </span>
              <div className="cx-rc__nextbody">
                <p className="cx-rc__eyebrow">Your biggest opportunity not yet running</p>
                <h2 id="cx-rc-next" className="cx-rc__nexttitle">
                  <span className="cx-num">{formatCount(top.contactable)}</span> patients you can contact are due {top.name.toLowerCase()}.{' '}
                  <Basis basis={`${formatCount(top.contactable)} patients × your price of ${formatMoney(top.price)}. If they all book.`} label={`${formatMoney(top.value)}. How it was worked out`}>
                    <span className="cx-num cx-rc__nextvalue">{formatMoney(top.value)}</span>
                  </Basis>{' '}
                  if they all book.
                </h2>
                <p className="cx-rc__nextwhy">
                  {top.rule}.{' '}
                  {(pastRate(top.serviceId) ?? allRate) !== null &&
                    `Your invites book ${Math.round((pastRate(top.serviceId) ?? allRate)! * 100)}% of patients${pastRate(top.serviceId) === null ? ' on average' : ' for this service'}, so expect about ${formatCount(Math.round(top.contactable * (pastRate(top.serviceId) ?? allRate)!))} bookings, ${formatMoney(Math.round(top.contactable * (pastRate(top.serviceId) ?? allRate)!) * top.price)}.`}
                </p>
              </div>
              <Button label={`Invite ${formatCount(top.contactable)} patients`} variant="primary" onClick={() => invite(top.serviceId)} />
            </section>
          )}

          <section className="cx-pt__card" aria-labelledby="cx-rc-opps">
            <header className="cx-rc__cardhead">
              <div>
                <h2 id="cx-rc-opps" className="cx-rc__cardtitle">
                  Patients due a service
                </h2>
                <p className="cx-rc__cardhelp">Due in the next 30 days or overdue. Highest £ first. {active ? 'Invite starts a campaign with the service filled in.' : ''}</p>
              </div>
            </header>
            <div className="cx-ptable__wrap" aria-busy={loading}>
              <Table aria-label="Patients due a service" hasHover verticalAlign="top" className="cx-rc__opps">
                <TableHeader>
                  <TableRow isHeaderRow>
                    <TableHeaderCell scope="col">Service</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">
                      Due now
                    </TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">
                      Can contact
                    </TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">
                      Value
                    </TableHeaderCell>
                    {active && (
                      <TableHeaderCell scope="col" className="cx-table__num">
                        Booked from Recall this month
                      </TableHeaderCell>
                    )}
                    {active && <TableHeaderCell scope="col">Campaign</TableHeaderCell>}
                    {active && (
                      <TableHeaderCell scope="col">
                        <span className="cx-visually-hidden">Action</span>
                      </TableHeaderCell>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading
                    ? Array.from({ length: 6 }, (_, i) => (
                        <TableRow key={i}>
                          {[180, 50, 50, 70, ...(active ? [70, 90, 70] : [])].map((w, j) => (
                            <TableCell key={j}>
                              <Skeleton width={w} height={12} />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))
                    : r.rows.map((o) => {
                        const c = busy(o);
                        return (
                          <TableRow key={o.serviceId} className={o.offered ? '' : 'cx-rc__off'}>
                            <TableCell>
                              <span className="cx-ptable__cell">
                                <span className="cx-rc__svc">
                                  <span className="cx-set__strong">{o.name}</span>
                                  <FundingBadge funding={o.funding} />
                                </span>
                                <span className="cx-ptable__sub">{o.rule}</span>
                              </span>
                            </TableCell>
                            <TableCell className="cx-table__num">
                              <span className="cx-num">{formatCount(o.dueNow)}</span>
                            </TableCell>
                            <TableCell className="cx-table__num">
                              <Basis
                                basis={`${formatCount(o.dueNow)} due, less ${Object.values(o.excluded).reduce((n, x) => n + x, 0)}: ${formatCount(o.excluded.noContact)} with no mobile or email, ${formatCount(o.excluded.optedOut)} opted out, ${formatCount(o.excluded.alreadyBooked)} already booked, ${formatCount(o.excluded.contactedRecently)} contacted in the last 7 days, ${formatCount(o.excluded.notForMe)} said “Not for me”, ${formatCount(o.excluded.deceased)} deceased.`}
                                label={`${o.name}: ${formatCount(o.contactable)} you can contact. Who was left out`}
                              >
                                <span className="cx-num">{formatCount(o.contactable)}</span>
                              </Basis>
                            </TableCell>
                            <TableCell className="cx-table__num">
                              <Basis basis={`${formatCount(o.contactable)} × ${formatMoney(o.price)}, your ${o.funding === 'nhs' ? 'NHS fee' : 'price'}. If they all book.`} label={`${o.name}: ${formatMoney(o.value)}. How it was worked out`}>
                                <span className="cx-num cx-set__strong">{formatMoney(o.value)}</span>
                              </Basis>
                            </TableCell>
                            {active && (
                              <TableCell className="cx-table__num">
                                <span className="cx-ptable__cell is-num cx-num">
                                  <span>{o.bookedThisMonth}</span>
                                  {o.bookedThisMonth > 0 && <span className="cx-ptable__sub">{formatMoney(o.bookedThisMonth * o.price)}</span>}
                                </span>
                              </TableCell>
                            )}
                            {active && (
                              <TableCell>
                                {c ? (
                                  <Link to={`/pm/recall/campaigns/${c.id}`} className="cx-rc__camplink">
                                    <StatusBadge tone={CAMPAIGN_STATUS[c.status].tone} label={c.status === 'scheduled' && c.when.kind === 'once' ? `Scheduled ${fmtDay(c.when.at)}` : CAMPAIGN_STATUS[c.status].label} />
                                    <span className="cx-visually-hidden">: {c.name}</span>
                                  </Link>
                                ) : (
                                  <span className="cx-set__muted">Not running</span>
                                )}
                              </TableCell>
                            )}
                            {active && (
                              <TableCell>
                                {!o.offered ? (
                                  <SettingsLink to={`services/${o.serviceId}#ready`} reason="Not offered here">
                                    Switch on this service
                                  </SettingsLink>
                                ) : c ? (
                                  <Link to={`/pm/recall/campaigns/${c.id}`} className="cx-link">
                                    Results
                                  </Link>
                                ) : (
                                  <Button label="Invite" aria-label={`Invite ${formatCount(o.contactable)} patients due ${o.name}`} variant="secondary" size="sm" onClick={() => invite(o.serviceId)} isDisabled={o.contactable === 0} />
                                )}
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })}
                </TableBody>
              </Table>
            </div>
          </section>

          <div className="cx-rc__pair">
            <section className="cx-pt__card cx-rc__reach" aria-labelledby="cx-rc-reach">
              <h2 id="cx-rc-reach" className="cx-rc__cardtitle">
                Who you can reach
              </h2>
              <p className="cx-rc__cardhelp">Patients with a contact detail who agreed to be contacted that way.</p>
              <ul className="cx-rc__channels">
                {(r.data?.reach ?? []).map((c) => {
                  const max = Math.max(...(r.data?.reach ?? []).map((x) => x.reachable), 1);
                  return (
                    <li key={c.channel} className="cx-rc__channel">
                      <span className="cx-rc__chname">
                        <Icon name={CHANNEL[c.channel].icon} size={14} /> {CHANNEL[c.channel].label}
                      </span>
                      <span className="cx-rc__bar" aria-hidden="true">
                        <span style={{ width: `${(c.reachable / max) * 100}%` }} />
                      </span>
                      <span className="cx-num cx-rc__chn">{formatCount(c.reachable)}</span>
                    </li>
                  );
                })}
              </ul>
              {r.data && r.data.noContact > 0 && (
                <div className="cx-rc__nocontact">
                  <p>
                    <span className="cx-num cx-set__strong">{formatCount(r.data.noContact)}</span> patients have no mobile or email, so Recall can’t reach them.
                  </p>
                  <div className="cx-rc__nocontactact">
                    <Button label="Find mobiles from NHS records" variant="secondary" size="sm" onClick={() => setLookup(true)} />
                    <Link to="/pm/patients?contact=no-mobile" className="cx-link">
                      See who has no mobile <Icon name="arrow-right" size={11} />
                    </Link>
                  </div>
                </div>
              )}
            </section>

            {active && (
              <section className="cx-pt__card cx-rc__running" aria-labelledby="cx-rc-running">
                <header className="cx-rc__cardhead">
                  <h2 id="cx-rc-running" className="cx-rc__cardtitle">
                    Running now
                  </h2>
                  <Link to="/pm/recall/campaigns" className="cx-link">
                    All campaigns <Icon name="arrow-right" size={11} />
                  </Link>
                </header>
                {running.length === 0 ? (
                  <p className="cx-rc__cardhelp">Nothing is running. Always-on campaigns invite each patient as they become due, so you set them up once.</p>
                ) : (
                  <ul className="cx-rc__runlist">
                    {running.map((c) => {
                      const cm = campaignMoney(c);
                      return (
                        <li key={c.id}>
                          <Link to={`/pm/recall/campaigns/${c.id}`} className="cx-rc__run">
                            <span className="cx-rc__runname">
                              <span className="cx-set__strong">{c.name}</span>
                              <StatusBadge tone={CAMPAIGN_STATUS[c.status].tone} label={CAMPAIGN_STATUS[c.status].label} />
                            </span>
                            <span className="cx-rc__runnums cx-num">
                              {formatCount(c.sent)} sent · {formatCount(c.booked)} booked · <strong>{formatMoney(cm.earnedGbp)} earned</strong>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}
          </div>
        </>
      )}

      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>Sample data for design review. All names and figures are made up. Who is due comes from your bookings and each service’s due-back interval; values use each service’s own price.</span>
        </SampleDataNote>
      </footer>

      <Modal
        isOpen={lookup}
        onClose={() => setLookup(false)}
        title="Find mobiles from NHS records"
        footer={
          <>
            <Button label="Cancel" variant="secondary" onClick={() => setLookup(false)} />
            <Button
              label={`Look up ${formatCount(r.data?.noContact ?? 0)} patients`}
              variant="primary"
              onClick={() => {
                setLookup(false);
                setToast({ text: `Looking up ${formatCount(r.data?.noContact ?? 0)} patients on NHS records. Numbers found are added as “From NHS records”, usually within an hour.` });
              }}
            />
          </>
        }
      >
        <p className="cx-rc__modaltext">
          We check each patient’s NHS record for a mobile number. Numbers found are added to the patient as “From NHS records”, and the patient can be invited once they’ve agreed to messages. Nothing is sent to patients now.
        </p>
      </Modal>
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
