import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { RecallCampaign } from '../../../types/contract';
import { Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatCount, formatGbp, formatMoney } from '../../../lib/format';
import { campaignMoney, patchCampaign } from '../../../lib/recall';
import { InviteSheet } from './InviteSheet';
import { RecallTabs, fmtDay, useRecall } from './shared';
import '../patients.css';
import './recall.css';

const STEP: Record<RecallCampaign['patients'][number]['status'], string> = {
  sent: 'Texted',
  opened: 'Texted',
  tapped: 'Texted',
  'walk-in': 'Texted',
  'not-for-me': 'Said not for me',
  booked: 'Booked',
  'did-not-attend': 'Booked, no-show',
  attended: 'Came in',
};

const started = (c: RecallCampaign) => (c.when.kind === 'once' ? c.when.at : c.createdAt);
const statusWord = (c: RecallCampaign) =>
  c.status === 'always-on' ? 'sending automatically' : c.status === 'sending' ? 'sending now' : c.status === 'paused' ? 'paused' : c.status === 'scheduled' ? 'not sent yet' : c.status === 'draft' ? 'not sent' : `sent ${fmtDay(started(c))}`;

/** One invite's results, on one line, with one follow-up (pharmacy counter pass 5.3). */
function InviteCard({ c, onToast, withWho = true }: { c: RecallCampaign; onToast: (t: string) => void; withWho?: boolean }) {
  const m = campaignMoney(c);
  const notBooked = Math.max(0, c.sent - c.booked);
  const live = c.status === 'always-on' || c.status === 'sending';
  const pause = () => {
    patchCampaign(c.id, { status: c.status === 'paused' ? (c.when.kind === 'always-on' ? 'always-on' : 'sending') : 'paused' });
    onToast(c.status === 'paused' ? `${c.name} started again.` : `${c.name} paused. Nothing more is sent.`);
  };
  const stop = () => {
    patchCampaign(c.id, { status: 'finished' });
    onToast(`${c.name} stopped. Nothing more is sent.`);
  };
  return (
    <article className="cx-sent">
      <h3 className="cx-sent__name">
        {c.name} <span className="cx-sent__when">· {statusWord(c)}</span>
      </h3>
      <dl className="cx-sent__nums">
        {[
          ['Texted', formatCount(c.sent)],
          ['Booked', formatCount(c.booked)],
          ['Came in', formatCount(c.attended)],
          ['Cost', formatMoney(m.spentGbp)],
          ['Brought in', formatGbp(m.earnedGbp)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className="cx-num">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="cx-sent__acts">
        {notBooked > 0 && c.status !== 'draft' && (
          <Button label={`Text the ${formatCount(notBooked)} who didn’t book`} variant="secondary" size="sm" href={`?invite=sent:${c.id}`} />
        )}
        {withWho && (
          <Link to={`/pm/recall/sent/${c.id}`} className="cx-link">
            See who
          </Link>
        )}
        {(live || c.status === 'paused') && (
          <MoreMenu
            label={`More for ${c.name}`}
            variant="ghost"
            items={[
              { label: c.status === 'paused' ? 'Start again' : 'Pause', onClick: pause },
              { label: 'Stop', onClick: stop },
            ]}
          />
        )}
      </div>
    </article>
  );
}

/** Sent: every invite, newest first. */
export function SentPage() {
  const r = useRecall();
  const location = useLocation();
  const [toast, setToast] = useState<ToastData | null>(null);
  useEffect(() => {
    document.title = 'Sent · Recall · ConX admin';
  }, []);
  useEffect(() => {
    const t = (location.state as { toast?: string } | null)?.toast;
    if (t) setToast({ text: t });
  }, [location.state]);
  const all = [...(r.data?.campaigns ?? [])].filter((c) => c.status !== 'draft').sort((a, b) => started(b).localeCompare(started(a)));

  return (
    <div className="cx-pt cx-rc">
      <PageHeader title="Recall" actions={null} />
      <RecallTabs />
      {r.state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Sent invites" onRetry={r.retry} />
        </div>
      ) : r.state === 'loading' ? (
        <div className="cx-sent__list">
          {[0, 1, 2].map((k) => (
            <Skeleton key={k} height={120} />
          ))}
        </div>
      ) : all.length === 0 ? (
        <div className="cx-pt__card">
          <EmptyView icon="paper-plane" title="Nothing sent yet" body="Invites appear here once you text patients from Who’s due." />
        </div>
      ) : (
        <div className="cx-sent__list">
          {all.map((c) => (
            <InviteCard key={c.id} c={c} onToast={(text) => setToast({ text })} />
          ))}
        </div>
      )}
      <SampleDataNote>Sample data for design review. Nothing is sent from this review build.</SampleDataNote>
      <InviteSheet />
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}

/** One invite: the same card, then who was invited and how far each got. */
export function SentDetail() {
  const r = useRecall();
  const { id } = useParams();
  const [toast, setToast] = useState<ToastData | null>(null);
  const c = r.data?.campaigns.find((x) => x.id === id);
  useEffect(() => {
    document.title = `${c?.name ?? 'Invite'} · Recall · ConX admin`;
  }, [c?.name]);

  return (
    <div className="cx-pt cx-rc">
      <p className="cx-rc__back">
        <Link to="/pm/recall/sent" className="cx-link">
          <Icon name="angle-small-left" size={14} /> Sent
        </Link>
      </p>
      <PageHeader title={c?.name ?? 'Invite'} actions={null} />
      {r.state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="This invite" onRetry={r.retry} />
        </div>
      ) : r.state === 'loading' ? (
        <Skeleton height={200} />
      ) : !c ? (
        <div className="cx-pt__card">
          <EmptyView icon="search" title="This invite isn’t here" body="It may have been removed." action={<Link to="/pm/recall/sent" className="cx-link">Back to Sent</Link>} />
        </div>
      ) : (
        <>
          <InviteCard c={c} onToast={(text) => setToast({ text })} withWho={false} />
          <section className="cx-pt__card" aria-label="Who was invited">
            {c.patients.length === 0 ? (
              <EmptyView icon="users" title="No one invited yet" body="Patients appear here as invites go out." />
            ) : (
              <Table aria-label="Who was invited">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Patient</TableHeaderCell>
                    <TableHeaderCell>Where they got to</TableHeaderCell>
                    <TableHeaderCell>Brought in</TableHeaderCell>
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
                      <TableCell>{STEP[p.status]}</TableCell>
                      <TableCell>
                        <span className="cx-num">{p.gbp ? formatMoney(p.gbp) : '–'}</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
        </>
      )}
      <InviteSheet />
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
