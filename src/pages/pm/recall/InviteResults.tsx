import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { EmptyView, Skeleton } from '../../../components/ui/States';
import { ExportCsv } from '../../../components/ui/ExportCsv';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { formatCount, formatMoney } from '../../../lib/format';
import { CHANNEL, CHANNEL_ORDER, PATIENT_STATUS } from '../../../lib/recall';
import { BudgetActions, HistoryModal, InviteMenu, InviteStatus, Numbers, followUpFor } from './parts';
import { PurposeTag, RecallPage, fmtDay, fmtDayTime, useRecall } from './shared';

/** One invite: five numbers, how patients were reached, who they are, and one follow-up. */
export function InviteResults() {
  const { id } = useParams();
  const r = useRecall();
  const [history, setHistory] = useState(false);
  const [more, setMore] = useState(false);
  const c = r.data?.campaigns.find((x) => x.id === id);
  const f = c ? followUpFor(c) : null;
  const people = c ? (more ? c.patients : c.patients.slice(0, 10)) : [];
  const days = r.settings?.countWithinDays ?? 14;
  return (
    <RecallPage r={r} title={c?.name ?? 'Campaign'}>
      <Link to="/pm/recall/invites" className="cx-link cx-rv__back"><Icon name="angle-small-left" size={14} /> Campaigns</Link>
      {r.state === 'loading' ? (
        <div className="cx-pt__card"><Skeleton width="40%" height={22} /><Skeleton height={72} style={{ marginTop: 16 }} /></div>
      ) : !c ? (
        <div className="cx-pt__card"><EmptyView icon="paper-plane" title="We can’t find that campaign" body="It may have been removed." /></div>
      ) : (
        <>
          <section className="cx-pt__card cx-rv__card">
            <div className="cx-rv__cardtop">
              <h2>{c.name}</h2>
              <PurposeTag purpose={c.purpose} />
              <span className="cx-rv__push"><InviteStatus c={c} /></span>
              <InviteMenu r={r} c={c} onHistory={() => setHistory(true)} />
            </div>
            <p className="cx-rv__muted">{c.when.kind === 'always-on' ? `Sending automatically since ${fmtDay(c.createdAt)}` : `${c.sent ? 'Sent' : 'Set for'} ${fmtDayTime(c.when.at)}`} · {c.createdBy}</p>
            <Numbers c={c} large />
            {c.slotsFor && c.sent > 0 ? <p className="cx-num cx-rv__slots">Booked {formatCount(c.booked)} of the {formatCount(c.slotsFor)} available appointments it was sent for</p> : null}
            <div className="cx-rv__cardact">
              {c.status === 'paused' && c.pausedBy === 'budget' && <BudgetActions r={r} c={c} />}
              {f?.can && <Button label={f.label} variant="primary" onClick={f.open} />}
              {c.followedUp && <p className="cx-rv__muted">The follow-up has been sent. Patients get no more than 2 messages.</p>}
              {!f?.can && !c.followedUp && c.reminderIfNotBookedDays && <p className="cx-rv__muted">Patients who don’t book get one more message after {c.reminderIfNotBookedDays} days, automatically.</p>}
            </div>
          </section>

          <section className="cx-pt__card" aria-labelledby="rv-how">
            <h2 id="rv-how" className="cx-rv__h">By how we reached them</h2>
            <ul className="cx-rv__how cx-num">
              {[...c.byChannel].sort((a, b) => CHANNEL_ORDER.indexOf(a.channel) - CHANNEL_ORDER.indexOf(b.channel)).map((b) => (
                <li key={b.channel}><strong>{CHANNEL[b.channel].label}</strong> {formatCount(b.sent)} sent{b.channel === 'email' && b.opened !== undefined ? ` · ${formatCount(b.opened)} opened` : ''} · {formatCount(b.tapped)} tapped the link · booked {formatCount(b.booked)} · {b.spentGbp ? formatMoney(b.spentGbp) : 'free'}</li>
              ))}
            </ul>
            <p className="cx-rv__muted">Text messages can’t tell us when they’re opened.</p>
            <p className="cx-rv__muted">Counts bookings made after the invite, within {days} days, online, by phone or in person. <SettingsLink to="recall">Recall settings</SettingsLink></p>
          </section>

          <section className="cx-pt__card" aria-labelledby="rv-who">
            <div className="cx-rv__headrow">
              <h2 id="rv-who" className="cx-rv__h">Who</h2>
              {c.patients.length > 0 && (
                <ExportCsv
                  list={`${c.name} patients`}
                  head={['Patient', 'Reached by', 'Where they are', 'Appointment']}
                  rows={() => c.patients.map((p) => [p.name, CHANNEL[p.channel].label, p.status === 'opened' && p.channel === 'email' ? 'Opened' : PATIENT_STATUS[p.status].label, p.bookedFor?.replace('T', ' ').slice(0, 16) ?? ''])}
                />
              )}
            </div>
            {c.patients.length === 0 ? (
              <p className="cx-rv__muted">{c.sent ? 'Patients show here as invites arrive.' : 'No one has been invited yet.'}</p>
            ) : (
              <>
                <div className="cx-ptable__wrap">
                  <Table aria-label="Patients invited" className="cx-rv__table">
                    <TableHeader>
                      <TableRow isHeaderRow>
                        <TableHeaderCell scope="col">Patient</TableHeaderCell>
                        <TableHeaderCell scope="col">Reached by</TableHeaderCell>
                        <TableHeaderCell scope="col">Where they are</TableHeaderCell>
                        <TableHeaderCell scope="col">Appointment</TableHeaderCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {people.map((p) => (
                        <TableRow key={`${p.patientId}-${p.name}`}>
                          <TableCell><Link className="cx-link" to={`/pm/patients/${p.patientId}`}>{p.name}</Link></TableCell>
                          <TableCell>{CHANNEL[p.channel].label}</TableCell>
                          <TableCell><StatusBadge {...(p.status === 'opened' && p.channel === 'email' ? { tone: 'neutral' as const, label: 'Opened' } : PATIENT_STATUS[p.status])} /></TableCell>
                          <TableCell className="cx-num">{p.bookedFor ? fmtDayTime(p.bookedFor) : '–'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="cx-rv__tablefoot">
                  <span className="cx-rv__muted cx-num">Showing {people.length} of {formatCount(c.sent)}. This sample holds the {c.patients.length} most recent.</span>
                  {c.patients.length > 10 && <Button label={more ? 'Show fewer' : 'Show more'} variant="ghost" size="sm" onClick={() => setMore(!more)} />}
                </div>
              </>
            )}
          </section>
          {history && r.data && <HistoryModal data={r.data} c={c} onClose={() => setHistory(false)} />}
        </>
      )}
    </RecallPage>
  );
}
