import { ExportCsv } from '../../../components/ui/ExportCsv';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Basis } from '../../../components/ui/Money';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { EmptyView, Skeleton } from '../../../components/ui/States';
import { formatCount, formatGbp, formatMoney, plural } from '../../../lib/format';
import { openInvite } from '../../../lib/inviteSheet';
import { liveFor, monthFor, readinessWord, readyFor, type OpportunityRow } from '../../../lib/recall';
import { InviteStatus, RowLink } from './parts';
import { PurposeTag, RecallPage, fmtDay, useRecall, type Recall } from './shared';

/** The Patients list's name for a service, so "See who" opens the right people. */
const PATIENT_SERVICE: Record<string, string> = { weight: 'Weight management', 'flu-nhs': 'Flu vaccination', 'flu-private': 'Flu vaccination', 'bp-check': 'Blood pressure check', contraception: 'Contraception', 'travel-vacc': 'Travel vaccinations', 'ear-wax': 'Ear wax removal' };

function RowAction({ r, o }: { r: Recall; o: OpportunityRow }) {
  const navigate = useNavigate();
  const c = liveFor(r.data?.campaigns ?? [], o.serviceId);
  if (!o.offered) return <SettingsLink to={`services/${o.serviceId}#ready`} reason="Not offered here">Switch on</SettingsLink>;
  if (c)
    return (
      <span className="cx-rv__live">
        <InviteStatus c={c} />
        {c.status === 'needs-approval' ? <Button label="Check and send" variant="secondary" size="sm" onClick={() => openInvite({ review: c.id })} /> : <RowLink to={`/pm/recall/invites/${c.id}`}>{c.status === 'scheduled' ? 'See it' : 'Results'}</RowLink>}
      </span>
    );
  if (o.freeSlots.fortnight === 0) return <Button label="Add hours first" variant="secondary" size="sm" onClick={() => navigate('/pm/appointments?view=rota')} />;
  return <Button label="Invite" aria-label={`Invite patients ${readyFor(o.kind, o.name)}`} variant="primary" size="sm" isDisabled={o.canInvite === 0} onClick={() => openInvite({ service: o.serviceId })} />;
}

/** The top services on Patients: who to invite, what they could bring in, one action each. */
export function DueTop({ r, count = 3 }: { r: Recall; count?: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const rows = r.rows.filter((o) => o.offered).slice(0, count);
  const picked = rows.find((o) => o.serviceId === open);
  const most = Math.max(1, ...rows.map((o) => o.bookableGbp));
  if (r.state === 'loading')
    return <div className="cx-rv__top">{Array.from({ length: count }, (_, i) => <Skeleton key={i} height={56} />)}</div>;
  if (!rows.length) return <p className="cx-rv__muted">No one to invite right now. Patients appear here when they’re eligible or due.</p>;
  return (
    <>
      <ul className="cx-rv__top">
        {rows.map((o) => (
          <li key={o.serviceId}>
            <div className="cx-rv__topmain">
              <Button label={o.name} variant="ghost" size="sm" className="cx-rv__open" onClick={() => setOpen(o.serviceId)} aria-haspopup="dialog" />
              <span className="cx-rv__topfact cx-num">
                <strong>{plural(o.canInvite, 'patient')}</strong> to invite, {plural(o.freeSlots.fortnight, 'available appointment')}
              </span>
              <span className="cx-rv__topbar" aria-hidden="true"><span style={{ width: `${(o.bookableGbp / most) * 100}%` }} /></span>
            </div>
            <div className="cx-rv__topgbp">
              <span>up to</span>
              <Basis className="cx-num" basis={`${formatCount(Math.min(o.canInvite, o.freeSlots.fortnight))} available appointments in the next 14 days × your price of ${formatMoney(o.price)}, if every one is booked. Not every patient will book.`} label={`Up to ${formatGbp(o.bookableGbp)}. How it was worked out`}>
                {formatGbp(o.bookableGbp)}
              </Basis>
            </div>
            <div className="cx-rv__topdo"><RowAction r={r} o={o} /></div>
          </li>
        ))}
      </ul>
      {picked && <ServiceDrawer r={r} o={picked} onClose={() => setOpen(null)} />}
    </>
  );
}

/** The services table on Who's due: every service, most £ that can be booked first. */
export function DueTable({ r }: { r: Recall }) {
  const [open, setOpen] = useState<string | null>(null);
  const loading = r.state === 'loading';
  const rows = r.rows;
  const picked = r.rows.find((o) => o.serviceId === open);
  return (
    <>
      <div className="cx-ptable__wrap" aria-busy={loading}>
        <Table aria-label="Patients eligible or due, by service" hasHover verticalAlign="top" className="cx-rv__table">
          <TableHeader>
            <TableRow isHeaderRow>
              <TableHeaderCell scope="col">Service</TableHeaderCell>
              <TableHeaderCell scope="col" className="cx-table__num">Patients</TableHeaderCell>
              <TableHeaderCell scope="col" className="cx-table__num">Can invite</TableHeaderCell>
              <TableHeaderCell scope="col" className="cx-table__num">Available appointments (14 days)</TableHeaderCell>
              <TableHeaderCell scope="col">So far this month</TableHeaderCell>
              <TableHeaderCell scope="col"><span className="cx-visually-hidden">What to do</span></TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: 6 }, (_, i) => (
                  <TableRow key={i}>
                    {[180, 50, 50, 50, 140, 80].map((w, j) => (
                      <TableCell key={j}><Skeleton width={w} height={14} /></TableCell>
                    ))}
                  </TableRow>
                ))
              : rows.map((o) => {
                  const m = monthFor(r.data?.campaigns ?? [], o.serviceId, r.now);
                  return (
                    <TableRow key={o.serviceId} className={o.offered ? '' : 'is-off'}>
                      <TableCell>
                        <span className="cx-ptable__cell">
                          <Button label={o.name} variant="ghost" size="sm" className="cx-rv__open" onClick={() => setOpen(o.serviceId)} aria-haspopup="dialog" />
                          <span className="cx-ptable__sub cx-rv__wrap">{o.rule}</span>
                        </span>
                      </TableCell>
                      <TableCell className="cx-table__num"><span className="cx-num">{readinessWord(o.kind, o.dueNow)}</span></TableCell>
                      <TableCell className="cx-table__num">
                        <Basis basis={`${readinessWord(o.kind, o.dueNow)}, less: ${o.leftOut.map((x) => `${formatCount(x.n)} ${x.label.replace(/^./, (c) => c.toLowerCase())}`).join(', ')}.`} label={`${o.name}: ${formatCount(o.canInvite)} can be invited. Who is left out`}>
                          <strong className="cx-num">{formatCount(o.canInvite)}</strong>
                        </Basis>
                      </TableCell>
                      <TableCell className="cx-table__num"><span className="cx-num">{o.offered ? o.freeSlots.fortnight : '–'}</span></TableCell>
                      <TableCell>
                        {m.sent ? <span className="cx-num">Invited {m.sent} · booked {m.booked} · came in {m.attended}</span> : <span className="cx-rv__muted">No campaigns yet</span>}
                      </TableCell>
                      <TableCell className="cx-rv__do"><RowAction r={r} o={o} /></TableCell>
                    </TableRow>
                  );
                })}
          </TableBody>
        </Table>
      </div>
      {picked && <ServiceDrawer r={r} o={picked} onClose={() => setOpen(null)} />}
    </>
  );
}

/** One row per service, most £ that can be booked first. */
export function WhosDue() {
  const r = useRecall();
  const loading = r.state === 'loading';
  return (
    <RecallPage r={r} title="Who’s due">
      <section className="cx-pt__card" aria-labelledby="rv-due">
        <div className="cx-rv__headrow">
          <h2 id="rv-due" className="cx-rv__h">Patients you could invite</h2>
          {!loading && r.rows.length > 0 && (
            <ExportCsv
              list="Who’s due"
              head={['Service', 'Eligible or due', 'Patients', 'Can invite', 'Available appointments (14 days)', 'Could bring in, up to (GBP)']}
              rows={() => r.rows.map((o) => [o.name, o.kind === 'eligible' ? 'Eligible' : 'Due', o.dueNow, o.canInvite, o.freeSlots.fortnight, o.bookableGbp.toFixed(2)])}
            />
          )}
        </div>
        <p className="cx-rv__muted">Eligible means they meet the criteria. Due means it’s time to have it again. Most money you can book in the next 14 days first.</p>
        {!loading && r.rows.length === 0 ? (
          <EmptyView icon="calendar-clock" title="No one to invite right now" body="Due-back times are set on each service." action={<SettingsLink to="services">Open services</SettingsLink>} />
        ) : (
          <DueTable r={r} />
        )}
      </section>
    </RecallPage>
  );
}

function ServiceDrawer({ r, o, onClose }: { r: Recall; o: OpportunityRow; onClose: () => void }) {
  const navigate = useNavigate();
  const past = (r.data?.campaigns ?? []).filter((c) => c.serviceId === o.serviceId && c.sent > 0).slice(0, 3);
  const to = `/pm/patients?view=due-back${PATIENT_SERVICE[o.serviceId] ? `&service=${encodeURIComponent(PATIENT_SERVICE[o.serviceId])}` : ''}`;
  return (
    <Drawer isOpen onOpenChange={(v) => !v && onClose()} side="end" width={480} label={o.name} padding={0}>
      <div className="cx-rv cx-inv">
        <DrawerHeader title={o.name} subtitle={`${o.kind === 'eligible' ? 'Eligible' : 'Due'} because: ${o.rule.replace(/^./, (c) => c.toLowerCase())}`} onOpenChange={(v) => !v && onClose()} hasDivider />
        <div className="cx-inv__body">
          <section>
            <div className="cx-inv__hrow">
              <h3 className="cx-inv__h"><span className="cx-num">{formatCount(o.canInvite)}</span> of {readinessWord(o.kind, o.dueNow)} can be invited</h3>
              <PurposeTag purpose={o.purpose} />
            </div>
            <MetadataList aria-label="Left out" label={{ position: 'start', width: 240 }}>
              {o.leftOut.map((x) => (
                <MetadataListItem key={x.label} label={x.label}><span className="cx-num">{formatCount(x.n)}</span></MetadataListItem>
              ))}
            </MetadataList>
            <Button label="See who" variant="secondary" size="sm" onClick={() => navigate(to)} />
          </section>
          <section>
            <h3 className="cx-inv__h">Last campaigns</h3>
            {past.length === 0 ? (
              <p className="cx-rv__muted">No campaigns for this service yet.</p>
            ) : (
              <List density="balanced" hasDividers>
                {past.map((c) => (
                  <ListItem key={c.id} label={c.name} href={`/pm/recall/invites/${c.id}`} description={<span className="cx-num">Started {fmtDay(c.createdAt)} · invited {formatCount(c.sent)} · booked {c.booked} · {formatMoney(c.attended * c.priceGbp)}</span>} />
                ))}
              </List>
            )}
          </section>
          <SettingsLink to={`services/${o.serviceId}#follow-up`} reason="When patients are due back">{o.name}</SettingsLink>
        </div>
        <div className="cx-inv__foot"><p /><RowAction r={r} o={o} /></div>
      </div>
    </Drawer>
  );
}
