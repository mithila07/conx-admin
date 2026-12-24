import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import type { RecallCampaign } from '../../../types/contract';
import { EmptyView, Skeleton } from '../../../components/ui/States';
import { Icon } from '../../../components/ui/Icon';
import { plural } from '../../../lib/format';
import { channelWords } from '../../../lib/recall';
import { openInvite } from '../../../lib/inviteSheet';
import { BudgetActions, HistoryModal, InviteMenu, InviteStatus, Numbers, followUpFor, restart } from './parts';
import { PurposeTag, RecallPage, firstName, fmtDay, fmtDayTime, useRecall, type Recall } from './shared';

const FILTERS: { id: string; label: string; has: RecallCampaign['status'][]; none: string }[] = [
  { id: 'approval', label: 'Needs approval', has: ['needs-approval'], none: 'Nothing is waiting for your OK.' },
  { id: 'sending', label: 'Sending', has: ['always-on', 'sending', 'paused'], none: 'Nothing is sending right now.' },
  { id: 'scheduled', label: 'Scheduled', has: ['scheduled'], none: 'Nothing is set for a later date.' },
  { id: 'finished', label: 'Finished', has: ['finished'], none: 'No invites have finished yet.' },
  { id: 'drafts', label: 'Drafts', has: ['draft'], none: 'No drafts.' },
];

/** Everything sent, sending or set up, one card each. With create, the invite sheet opens over it. */
export function InvitesPage({ create }: { create?: boolean }) {
  const r = useRecall();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [history, setHistory] = useState<RecallCampaign | 'all' | null>(null);
  const loading = r.state === 'loading';
  const all = r.data?.campaigns ?? [];
  const f = FILTERS.find((x) => x.id === params.get('show'));
  const shown = f ? all.filter((c) => f.has.includes(c.status)) : [...all].sort((a, b) => FILTERS.findIndex((x) => x.has.includes(a.status)) - FILTERS.findIndex((x) => x.has.includes(b.status)));

  useEffect(() => {
    if (create) openInvite(params.toString());
  }, [create]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <RecallPage r={r} title="Invites" actions={<Button label="Invite patients" variant="primary" icon={<Icon name="paper-plane" size={14} />} onClick={() => openInvite()} />}>
      <div className="cx-rv__bar">
        <div className="cx-rv__chips" role="group" aria-label="Show">
          {[{ id: '', label: 'All', has: null }, ...FILTERS].map((x) => {
            const n = x.has ? all.filter((c) => x.has.includes(c.status)).length : all.length;
            const on = (f?.id ?? '') === x.id;
            return (
              <button key={x.id} type="button" aria-pressed={on} className={`cx-rv__chip ${on ? 'is-on' : ''}`} onClick={() => setParams(x.id ? { show: x.id } : {}, { replace: true })}>
                {x.label} <span className="cx-num">{loading ? '' : n}</span>
              </button>
            );
          })}
        </div>
        <Button label="What Recall did" variant="ghost" size="sm" icon={<Icon name="time-past" size={14} />} onClick={() => setHistory('all')} />
      </div>
      {loading ? (
        <div className="cx-rv__cards">
          {[0, 1, 2].map((i) => (
            <div key={i} className="cx-pt__card"><Skeleton width="40%" height={18} /><Skeleton height={56} style={{ marginTop: 12 }} /></div>
          ))}
        </div>
      ) : all.length === 0 ? (
        <div className="cx-pt__card">
          <EmptyView icon="paper-plane" title="No invites yet" body="Start with who’s due." action={<Button label="Who’s due" variant="secondary" onClick={() => navigate('/pm/recall/due')} />} />
        </div>
      ) : shown.length === 0 ? (
        <div className="cx-pt__card"><p className="cx-rv__muted">{f?.none}</p></div>
      ) : (
        <ul className="cx-rv__cards">
          {shown.map((c) => (
            <InviteCard key={c.id} r={r} c={c} onHistory={() => setHistory(c)} />
          ))}
        </ul>
      )}
      {history && r.data && <HistoryModal data={r.data} c={history === 'all' ? undefined : history} onClose={() => setHistory(null)} />}
    </RecallPage>
  );
}

function InviteCard({ r, c, onHistory }: { r: Recall; c: RecallCampaign; onHistory: () => void }) {
  const f = followUpFor(c);
  const how = channelWords(c.channels);
  const set = c.status === 'needs-approval' || c.status === 'draft';
  const line =
    c.status === 'needs-approval' ? `Made by ${c.createdBy} on ${fmtDay(c.createdAt)} · ${how}`
    : c.status === 'draft' ? `Started by ${c.createdBy} on ${fmtDay(c.createdAt)} · not sent`
    : c.status === 'scheduled' && c.when.kind === 'once' ? `Goes out ${fmtDayTime(c.when.at)} · set by ${firstName(c.createdBy)} · ${how}`
    : c.when.kind === 'always-on' ? `Every day since ${fmtDay(c.createdAt)}, set by ${firstName(c.createdBy)} · ${how}`
    : `Sent ${fmtDay(c.when.at)} by ${firstName(c.createdBy)} · ${how}`;
  return (
    <li className="cx-pt__card cx-rv__card">
      <div className="cx-rv__cardtop">
        <h2>{set || c.status === 'scheduled' ? c.name : <Link to={`/pm/recall/invites/${c.id}`}>{c.name}</Link>}</h2>
        <PurposeTag purpose={c.purpose} />
        <span className="cx-rv__push"><InviteStatus c={c} /></span>
      </div>
      <p className="cx-rv__muted cx-num">{line}</p>
      {c.sent > 0 && <Numbers c={c} />}
      {c.sent > 0 && c.slotsFor ? <p className="cx-num">Booked {c.booked} of the {c.slotsFor} free slots it was sent for</p> : null}
      {c.status === 'needs-approval' && <p className="cx-num">To {plural(c.approval?.patients ?? 0, 'patient')}. {c.approval?.reason}, so it needs your OK.</p>}
      {c.status === 'scheduled' && c.slotsFor && <p className="cx-num">To {plural(c.slotsFor, 'patient')}, one for each free slot.</p>}
      {c.status === 'draft' && c.approval?.note && <p className="cx-rv__note"><strong>Sent back:</strong> {c.approval.note}</p>}
      <div className="cx-rv__cardact">
        {c.status === 'needs-approval' && <Button label="Check and send" variant="primary" size="sm" onClick={() => openInvite({ review: c.id })} />}
        {c.status === 'draft' && <Button label="Finish it" variant="secondary" size="sm" onClick={() => openInvite({ draft: c.id })} />}
        {c.status === 'paused' && (c.pausedBy === 'budget' ? <BudgetActions r={r} c={c} /> : <Button label="Start again" variant="secondary" size="sm" onClick={() => restart(r, c)} />)}
        {f.can && <Button label={f.label} variant="secondary" size="sm" onClick={f.open} />}
        <InviteMenu r={r} c={c} onHistory={onHistory} />
      </div>
    </li>
  );
}
