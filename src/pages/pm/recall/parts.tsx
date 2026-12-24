import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { List, ListItem } from '@astryxdesign/core/List';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import type { RecallCampaign, RecallData } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { Icon } from '../../../components/ui/Icon';
import { formatCount, formatMoney } from '../../../lib/format';
import { openInvite, recallToast } from '../../../lib/inviteSheet';
import { CAMPAIGN_STATUS, campaignMoney, logRecall, patchCampaign } from '../../../lib/recall';
import { Fact, fmtDayTime, type Recall } from './shared';

export const resumeStatus = (c: RecallCampaign): RecallCampaign['status'] => (c.when.kind === 'always-on' ? 'always-on' : c.sent ? 'sending' : 'scheduled');

/** Why an invite is where it is: "Paused: budget used", "Sending automatically". */
export function InviteStatus({ c }: { c: RecallCampaign }) {
  const s = CAMPAIGN_STATUS[c.status];
  return <StatusBadge tone={s.tone} label={c.status === 'paused' ? (c.pausedBy === 'budget' ? 'Paused: budget used' : 'Paused by you') : c.status === 'draft' && c.approval?.note ? 'Sent back' : s.label} />;
}

export function pause(r: Recall, c: RecallCampaign) {
  patchCampaign(c.id, { status: 'paused', pausedBy: 'you' });
  logRecall({ at: r.now.toISOString(), campaignId: c.id, text: 'Paused by Aisha' });
  recallToast(`${c.name} is paused. Nothing more goes out until you restart it.`);
}
export function restart(r: Recall, c: RecallCampaign, patch: Partial<RecallCampaign> = {}, what = 'Restarted by Aisha') {
  patchCampaign(c.id, { status: resumeStatus(c), pausedBy: undefined, ...patch });
  logRecall({ at: r.now.toISOString(), campaignId: c.id, text: what });
  recallToast(`${c.name} is sending again.`);
}

/** The two ways out of a used-up budget. */
export function BudgetActions({ r, c }: { r: Recall; c: RecallCampaign }) {
  const [open, setOpen] = useState(false);
  const now = c.budgetMonthlyGbp ?? 0;
  const [v, setV] = useState<number | null>(now + 5);
  const cap = r.settings?.spendCapGbp ?? null;
  const err = v === null || v <= now ? `More than ${formatMoney(now)}.` : cap !== null && v > cap ? `Your budget for every campaign is ${formatMoney(cap)} a month.` : undefined;
  return (
    <>
      <Button label="Raise budget" variant="secondary" size="sm" onClick={() => setOpen(true)} />
      <Button label="Email only" variant="secondary" size="sm" onClick={() => restart(r, c, { channels: ['email'], byChannel: [...c.byChannel.filter((b) => b.sent), ...(c.byChannel.some((b) => b.channel === 'email') ? [] : [{ channel: 'email' as const, sent: 0, delivered: 0, tapped: 0, booked: 0, spentGbp: 0 }])] }, 'Restarted by Aisha, by email only')} />
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Raise the monthly budget"
        subtitle={c.name}
        width={440}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onClick={() => setOpen(false)} />
            <Button label="Raise and restart" variant="primary" isDisabled={!!err} onClick={() => { setOpen(false); restart(r, c, { budgetMonthlyGbp: v }, `Budget raised to ${formatMoney(v ?? 0)} a month by Aisha`); }} />
          </>
        }
      >
        <MoneyInput label="Budget for this campaign, each month" description={`Now ${formatMoney(now)}. ${formatMoney(c.spentGbp)} used.`} value={v} onChange={setV} error={err} />
      </Modal>
    </>
  );
}

/** The one follow-up an invite may have: the other way of reaching them, to everyone who didn't book. */
export function followUpFor(c: RecallCampaign) {
  const n = c.sent - c.booked;
  const can = ['finished', 'paused'].includes(c.status) && c.reminderIfNotBookedDays === null && !c.followedUp && n > 0;
  const verb = !c.channels.includes('email') ? 'Email' : 'Text';
  return { can, n, label: `${verb} the ${formatCount(n)} who didn’t book`, open: () => openInvite({ from: c.id }) };
}

export function Numbers({ c, large }: { c: RecallCampaign; large?: boolean }) {
  const m = campaignMoney(c);
  return (
    <div className={`cx-rv__facts ${large ? 'is-large' : ''}`}>
      <Fact label="Invited">{formatCount(c.sent)}</Fact>
      <Fact label="Booked">{formatCount(c.booked)}</Fact>
      <Fact label="Came in">{formatCount(c.attended)}</Fact>
      <Fact label="Cost">{formatMoney(m.spentGbp)}</Fact>
      <Fact label="Brought in">{formatMoney(m.earnedGbp)}</Fact>
    </div>
  );
}

/** "What Recall did": a plain history, for one invite or for all of them. */
export function HistoryModal({ data, c, onClose }: { data: RecallData; c?: RecallCampaign; onClose: () => void }) {
  const rows = data.history.filter((h) => !c || h.campaignId === c.id);
  return (
    <Modal isOpen onClose={onClose} title="What Recall did" subtitle={c?.name} footer={<Button label="Close" variant="secondary" onClick={onClose} />}>
      {rows.length === 0 ? (
        <p className="cx-rv__muted">Nothing yet. Every send, pause and restart is listed here.</p>
      ) : (
        <List density="balanced" hasDividers aria-label="What Recall did, newest first">
          {rows.map((h, i) => {
            const of = !c && h.campaignId ? data.campaigns.find((x) => x.id === h.campaignId)?.name : undefined;
            return <ListItem key={`${h.at}-${i}`} label={h.text} description={<span className="cx-num">{fmtDayTime(h.at)}{of ? ` · ${of}` : ''}</span>} />;
          })}
        </List>
      )}
    </Modal>
  );
}

export function InviteMenu({ r, c, onHistory }: { r: Recall; c: RecallCampaign; onHistory: () => void }) {
  const live = ['always-on', 'sending', 'scheduled'].includes(c.status);
  return (
    <MoreMenu
      label={`More for ${c.name}`}
      variant="ghost"
      items={[
        ...(live ? [{ label: 'Pause', icon: <Icon name="pause" size={14} />, onClick: () => pause(r, c) }] : []),
        ...(c.status === 'paused' && c.pausedBy !== 'budget' ? [{ label: 'Start again', icon: <Icon name="play" size={14} />, onClick: () => restart(r, c) }] : []),
        { label: 'What Recall did', icon: <Icon name="time-past" size={14} />, onClick: onHistory },
      ]}
    />
  );
}

export const RowLink = ({ to, children }: { to: string; children: string }) => (
  <Link to={to} className="cx-link">
    {children}
  </Link>
);
