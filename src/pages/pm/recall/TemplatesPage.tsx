import { Icon } from '../../../components/ui/Icon';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { RecallChannel, RecallPurpose } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { Skeleton } from '../../../components/ui/States';
import { ASKS, isAsk } from '../../../lib/asks';
import { CAMPAIGN_TEMPLATES, templateOf, templateWords, type CampaignTemplate } from '../../../lib/campaignTemplates';
import { formatMoney } from '../../../lib/format';
import { CHANNEL, isSensitive, plainService, whatsappOn } from '../../../lib/recall';
import { Preview } from './NewCampaign';
import { RecallPage, useRecall, type Recall } from './shared';

const USED_FOR: Record<CampaignTemplate['fits'], string> = { any: 'Any campaign', 'follow-up': 'Follow-ups', private: 'Sensitive services', 'sick-notes': 'Sick notes', nominate: 'NHS prescriptions', details: 'Incomplete records' };

/** The wording campaigns can start from, whether WhatsApp has approved it, and where it's used. */
export function TemplatesPage() {
  const r = useRecall();
  const [open, setOpen] = useState<CampaignTemplate | null>(null);
  const loading = r.state === 'loading' || !r.settings;
  const wa = whatsappOn(r.settings);
  const campaigns = (r.data?.campaigns ?? []).filter((c) => c.status !== 'draft');
  return (
    <RecallPage r={r} title="Templates" subtitle="Ready wording for campaigns, by email, WhatsApp and text">
      <section className="cx-pt__card" aria-labelledby="tp-h">
        <h2 id="tp-h" className="cx-rv__h">Campaign templates</h2>
        <p className="cx-rv__muted">Each one fills in the service, price and booking link. You can edit the email and text in a campaign. WhatsApp only sends wording it has approved.</p>
        <div className="cx-ptable__wrap" aria-busy={loading}>
          <Table aria-label="Campaign templates" hasHover verticalAlign="top" className="cx-rv__table">
            <TableHeader>
              <TableRow isHeaderRow>
                <TableHeaderCell scope="col">Template</TableHeaderCell>
                <TableHeaderCell scope="col">For</TableHeaderCell>
                <TableHeaderCell scope="col">Email</TableHeaderCell>
                <TableHeaderCell scope="col">WhatsApp</TableHeaderCell>
                <TableHeaderCell scope="col">Text</TableHeaderCell>
                <TableHeaderCell scope="col">Used in</TableHeaderCell>
                <TableHeaderCell scope="col"><span className="cx-visually-hidden">What to do</span></TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading
                ? CAMPAIGN_TEMPLATES.map((t) => <TableRow key={t.id}>{[180, 90, 60, 70, 60, 130, 70].map((w, i) => <TableCell key={i}><Skeleton width={w} height={14} /></TableCell>)}</TableRow>)
                : CAMPAIGN_TEMPLATES.map((t) => {
                    const used = campaigns.filter((c) => templateOf(c) === t.id);
                    return (
                      <TableRow key={t.id}>
                        <TableCell>
                          <span className="cx-ptable__cell">
                            <strong>{t.name}</strong>
                            <span className="cx-ptable__sub cx-rv__wrap">{t.help}</span>
                          </span>
                        </TableCell>
                        <TableCell>{USED_FOR[t.fits]}</TableCell>
                        <TableCell><StatusBadge tone="success" label="Ready" /></TableCell>
                        <TableCell>{wa ? <StatusBadge tone="success" label="Approved" /> : <StatusBadge tone="neutral" label="Off" />}</TableCell>
                        <TableCell><StatusBadge tone="success" label="Ready" /></TableCell>
                        <TableCell>
                          {used.length === 0 ? <span className="cx-rv__muted">No campaigns yet</span> : (
                            <span className="cx-ptable__cell">
                              <Link to={`/pm/campaigns/all/${used[0].id}`} className="cx-link cx-rv__wrap">{used[0].name}</Link>
                              {used.length > 1 && <span className="cx-ptable__sub cx-num">and {used.length - 1} more</span>}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="cx-rv__do"><Button label="Preview" aria-label={`Preview ${t.name}`} variant="secondary" size="sm" onClick={() => setOpen(t)} /></TableCell>
                      </TableRow>
                    );
                  })}
            </TableBody>
          </Table>
        </div>
        <p className="cx-rv__muted cx-cp__note">Booking confirmations and reminders are separate. <SettingsLink to="message-templates">Message templates</SettingsLink></p>
      </section>
      {open && <PreviewModal r={r} t={open} onClose={() => setOpen(null)} />}
    </RecallPage>
  );
}

function PreviewModal({ r, t, onClose }: { r: Recall; t: CampaignTemplate; onClose: () => void }) {
  const choices = r.rows.filter((o) => o.offered && (t.fits === 'private' ? isSensitive(o.serviceId) : !isSensitive(o.serviceId)));
  const [serviceId, setServiceId] = useState(choices[0]?.serviceId ?? '');
  const [channel, setChannel] = useState<RecallChannel>('email');
  const o = choices.find((x) => x.serviceId === serviceId);
  const ask = isAsk(t.fits) ? t.fits : null;
  const purpose: RecallPurpose = ask ? ASKS[ask].purpose : (o?.purpose ?? 'care');
  const channels: RecallChannel[] = whatsappOn(r.settings) ? ['email', 'whatsapp', 'sms'] : ['email', 'sms'];
  return (
    <Modal isOpen onClose={onClose} title={t.name} subtitle={t.help} width={640} footer={<Button label="Close" variant="secondary" onClick={onClose} />}>
      <div className="cx-rv cx-nc__preview">
        <div className="cx-tp__pick">
          {!ask && choices.length > 0 && <Selector label="Show it for" value={serviceId} onChange={setServiceId} options={choices.map((x) => ({ value: x.serviceId, label: x.name }))} />}
          <SegmentedControl label="Preview" value={channel} onChange={(v) => setChannel(v as RecallChannel)}>
            {channels.map((x) => <SegmentedControlItem key={x} value={x} label={CHANNEL[x].label} icon={<Icon name={CHANNEL[x].icon} size={14} />} />)}
          </SegmentedControl>
        </div>
        <Preview r={r} channel={channel} words={templateWords(t.id, { purpose, word: plainService(o?.name ?? 'appointment'), kind: o?.kind, price: o ? formatMoney(o.price) : undefined })} serviceId={ask ? null : serviceId} purpose={purpose} ask={ask} />
      </div>
    </Modal>
  );
}
