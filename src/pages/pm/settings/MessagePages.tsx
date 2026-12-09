import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList';
import { Banner } from '@astryxdesign/core/Banner';
import { Icon } from '../../../components/ui/Icon';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { errorStatus } from '../../../components/astryx/status';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { ConsultationPrices, MessageTemplate, MessageTemplates, NotificationSettings, PlanAndProducts, SettingFile } from '../../../types/contract';
import { EmptyView } from '../../../components/ui/States';
import { TODAY, day, text, ticked, useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { Block, Dialog, Frame, type PageProps } from './frame';
import { Selector } from '@astryxdesign/core/Selector';

/* ---------------- Notifications ---------------- */

export function NotificationsPage({ def, branchId }: PageProps) {
  const s = useSetting<NotificationSettings>(def.id, branchId);
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <Frame def={def} s={s}>
      {(v) => {
        const row = v.rows.find((r) => r.id === preview) ?? null;
        const silent = v.rows.filter((r) => !r.email && !r.sms);
        const tick = (id: string, channel: 'email' | 'sms', on: boolean) => s.set((x) => ({ ...x, rows: x.rows.map((r) => (r.id === id ? { ...r, [channel]: on } : r)) }));
        return (
          <>
            {silent.length > 0 && (
              <Banner status="warning" title={`Patients get nothing for: ${silent.map((r) => r.moment.toLowerCase()).join(', ')}`} description="Tick email or SMS, or your team will need to tell patients themselves." />
            )}
            <div className="cx-set__card is-flush">
              <div className="cx-set__toolbar">
                <p className="cx-set__help">Tick how patients are told at each moment. Email is free.</p>
              </div>
              <Table verticalAlign="top">
                <TableHeader>
<TableRow isHeaderRow>
                  <TableHeaderCell scope="col">When</TableHeaderCell>
                  <TableHeaderCell scope="col">Email</TableHeaderCell>
                  <TableHeaderCell scope="col">SMS</TableHeaderCell>
                  <TableHeaderCell scope="col">
                    <span className="cx-visually-hidden">Preview</span>
                  </TableHeaderCell>
                </TableRow>
</TableHeader>
                <TableBody>
                  {v.rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        <span className="cx-set__strong">{r.moment}</span>
                      </TableCell>
                      <TableCell>
                        <CheckboxInput label={`${r.moment} by email`} isLabelHidden value={r.email} onChange={(e) => tick(r.id, 'email', ticked(e))} />
                      </TableCell>
                      <TableCell>
                        <CheckboxInput label={`${r.moment} by SMS`} isLabelHidden value={r.sms} onChange={(e) => tick(r.id, 'sms', ticked(e))} />
                      </TableCell>
                      <TableCell>
                        <Button label="Preview" aria-label={`Preview the ${r.moment.toLowerCase()} message`} variant="ghost" onClick={() => setPreview(r.id)} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p className="cx-set__tablenote cx-num">
                SMS is billed to your account at {v.smsPricePence}p a message. {v.rows.filter((r) => r.sms).length} of {v.rows.length} moments send one.
              </p>
            </div>

            <Dialog open={row !== null} onClose={() => setPreview(null)} heading={row ? `${row.moment}: what the patient gets` : 'Preview'} footer={
<>
<Button label="Close" variant="primary" onClick={() => setPreview(null)} />
</>
}>
              {row && (
                <div className="cx-set__form">
                  <div className="cx-set__message">{row.preview}</div>
                  <p className="cx-set__help">A sample patient and booking. The wording is the same by email and SMS; Healthya sets it.</p>
                </div>
              )}
            </Dialog>
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Message templates ---------------- */

const MERGE = ['patient first name', 'pharmacy name', 'booking date', 'booking link'] as const;
const SAMPLE: Record<(typeof MERGE)[number], string> = { 'patient first name': 'Sam', 'pharmacy name': 'Riverside Pharmacy', 'booking date': 'Tue 15 Dec', 'booking link': 'conx.example/b/7KQ2' };
const fill = (s: string, pharmacy: string) => s.replace(/\{\{(.+?)\}\}/g, (_, k: string) => (k === 'pharmacy name' ? pharmacy : (SAMPLE[k as keyof typeof SAMPLE] ?? `{{${k}}}`)));
const CHANNEL = { email: 'Email', sms: 'SMS' } as const;

type TDraft = { id: string | null; name: string; channel: 'email' | 'sms'; services: string[]; subject: string; body: string };
const BLANK: TDraft = { id: null, name: '', channel: 'sms', services: [], subject: '', body: '' };

export function MessageTemplatesPage({ def, branchId, branch }: PageProps) {
  const s = useSetting<MessageTemplates>(def.id, branchId);
  const prices = useMock<SettingFile<ConsultationPrices>>('settings/consultation-prices', branchId);
  const services = prices.data?.value.rows.map((r) => r.service) ?? [];
  const [d, setD] = useState<TDraft | null>(null);
  const [tried, setTried] = useState(false);
  const [del, setDel] = useState<MessageTemplate | null>(null);

  const err = d
    ? {
        name: d.name.trim() ? undefined : 'Give the template a name.',
        subject: d.channel === 'email' && !d.subject.trim() ? 'Enter a subject for the email.' : undefined,
        body: !d.body.trim() ? 'Write the message.' : d.channel === 'sms' && fill(d.body, branch).length > 320 ? 'An SMS can be up to 320 characters.' : undefined,
      }
    : {};
  const bad = Object.values(err).some(Boolean);
  const open = (t: TDraft) => {
    setTried(false);
    setD(t);
  };

  const table = (rows: MessageTemplate[], own: boolean) => (
    <Table verticalAlign="top">
      <TableHeader>
<TableRow isHeaderRow>
        <TableHeaderCell scope="col">Name</TableHeaderCell>
        <TableHeaderCell scope="col">Type</TableHeaderCell>
        <TableHeaderCell scope="col">Services</TableHeaderCell>
        <TableHeaderCell scope="col">Last edited</TableHeaderCell>
        <TableHeaderCell scope="col">
          <span className="cx-visually-hidden">Actions</span>
        </TableHeaderCell>
      </TableRow>
</TableHeader>
      <TableBody>
        {rows.map((t) => {
          return (
            <TableRow key={t.id}>
              <TableCell>
                {own ? (
                  <button type="button" className="cx-link cx-set__strong" onClick={() => open({ id: t.id, name: t.name, channel: t.channel, services: t.services, subject: t.subject, body: t.body })}>
                    {t.name}
                  </button>
                ) : (
                  <span className="cx-set__strong">{t.name}</span>
                )}
              </TableCell>
              <TableCell>
                <Badge variant="neutral" label={`${CHANNEL[t.channel]}`} />
              </TableCell>
              <TableCell>{t.services.length ? t.services.join(', ') : 'Any service'}</TableCell>
              <TableCell>
                <span className="cx-num">{day(t.edited)}</span>
              </TableCell>
              <TableCell>
                {own ? (
                  <>
                    <MoreMenu label={`More actions for ${t.name}`} variant="ghost" size="sm" items={[
{ label: 'Edit', onClick: () => open({ id: t.id, name: t.name, channel: t.channel, services: t.services, subject: t.subject, body: t.body }) },
{ label: 'Delete', variant: 'destructive', onClick: () => setDel(t) },
]} />
                  </>
                ) : (
                  <Button label="Copy to edit" aria-label={`Copy ${t.name} to edit`} variant="ghost" onClick={() => open({ id: null, name: `${t.name} (copy)`, channel: t.channel, services: t.services, subject: t.subject, body: t.body })} />
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );

  return (
    <Frame
      def={def}
      s={s}
      actions={
        <Button label="Create template" variant="primary" icon={<Icon name="plus" size={14} />} onClick={() => open(BLANK)} />
      }
    >
      {(v, { empty, toast }) => {
        const own = empty ? [] : v.own;
        const save = () => {
          if (!d) return;
          if (bad) return setTried(true);
          const row: MessageTemplate = { id: d.id ?? `t${Date.now()}`, name: d.name.trim(), channel: d.channel, services: d.services, subject: d.channel === 'email' ? d.subject.trim() : '', body: d.body.trim(), edited: TODAY };
          s.commit((x) => ({ ...x, own: d.id ? x.own.map((t) => (t.id === d.id ? row : t)) : [row, ...x.own] }), `${d.id ? 'Changed' : 'Created'} ${row.name}`);
          setD(null);
          toast(`${row.name} saved`);
        };
        return (
          <>
            <div className="cx-set__card is-flush">
              <div className="cx-set__toolbar">
                <p className="cx-set__cardtitle">Your templates</p>
              </div>
              {own.length === 0 ? (
                <EmptyView compact icon="envelope" title="No templates of your own yet" body="Create one, or copy a Healthya template below and change the wording." action={<Button label="Create template" variant="primary" onClick={() => open(BLANK)} />} />
              ) : (
                table(own, true)
              )}
            </div>

            <div className="cx-set__card is-flush">
              <div className="cx-set__toolbar">
                <p className="cx-set__cardtitle">Healthya templates</p>
                <p className="cx-set__help">Shared with every pharmacy. Copy one to change it.</p>
              </div>
              {table(v.shared, false)}
            </div>

            <Dialog open={d !== null} onClose={() => setD(null)} heading={d?.id ? 'Edit template' : 'Create template'} size="large" footer={
<>
<Button label="Cancel" variant="secondary" onClick={() => setD(null)} />
<Button label="Save template" variant="primary" onClick={save} />
</>
}>
              {d && (
                <div className="cx-set__split">
                  <div className="cx-set__form">
                    <TextInput label="Name" description="Only your team sees this." value={d.name} status={errorStatus(tried ? err.name : undefined)} onChange={(e) => setD((x) => x && { ...x, name: text(e) })} />
                    <Selector label="Sent by" value={d.channel} onChange={(v) => setD((x) => x && { ...x, channel: v as TDraft['channel'] })} options={[
                        { value: 'sms', label: 'SMS' },
                        { value: 'email', label: 'Email' },
                      ]} />
                    {d.channel === 'email' && <TextInput label="Subject" value={d.subject} status={errorStatus(tried ? err.subject : undefined)} onChange={(e) => setD((x) => x && { ...x, subject: text(e) })} />}
                    <TextArea label="Message" rows={5} value={d.body} status={errorStatus(tried ? err.body : undefined)} onChange={(e) => setD((x) => x && { ...x, body: text(e) })} />
                    <div className="cx-set__merge" role="group" aria-label="Add a merge field to the message">
                      <span className="cx-set__help">Add:</span>
                      {MERGE.map((m) => (
                        <Button label={`${m}`} variant="ghost" key={m} onClick={() => setD((x) => x && { ...x, body: `${x.body}${x.body && !x.body.endsWith(' ') ? ' ' : ''}{{${m}}}` })} />
                      ))}
                    </div>
                    <CheckboxList label="Services it is for" description="Tick none and it can be used for any service." value={d.services} onChange={(values) => setD((x) => x && { ...x, services: values })}>
                      {services.map((n) => (
                        <CheckboxListItem key={n} value={n} label={`${n}`} />
                      ))}
                    </CheckboxList>
                  </div>
                  <div className="cx-set__previewpane" aria-live="polite">
                    <p className="cx-set__strong">What the patient gets</p>
                    {d.channel === 'email' && <p className="cx-set__subject">{fill(d.subject, branch) || 'Subject'}</p>}
                    <div className="cx-set__message">{fill(d.body, branch) || 'Your message shows here as you write it.'}</div>
                    <p className="cx-set__help cx-num">
                      Shown with a sample patient and booking.
                      {d.channel === 'sms' && ` ${fill(d.body, branch).length} of 320 characters.`}
                    </p>
                  </div>
                </div>
              )}
            </Dialog>

            <Dialog open={del !== null} onClose={() => setDel(null)} heading={`Delete ${del?.name ?? ''}?`} footer={
<>
<Button label="Keep it" variant="secondary" onClick={() => setDel(null)} />
<Button label="Delete template" variant="destructive" onClick={() => {
                  if (del) {
                    s.commit((x) => ({ ...x, own: x.own.filter((t) => t.id !== del.id) }), `Deleted ${del.name}`);
                    toast(`${del.name} deleted`);
                  }
                  setDel(null);
                }} />
</>
}>
              <p className="cx-set__dialogtext">Your team won't be able to send it any more. Messages already sent stay in Communications.</p>
            </Dialog>
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Plan and products ---------------- */

const PRODUCT = {
  'in-use': { tone: 'success', label: 'In use', icon: 'check' },
  requested: { tone: 'info', label: 'Requested', icon: 'clock' },
  'not-in-use': { tone: 'neutral', label: 'Not in use', icon: undefined },
} as const;

export function PlanPage({ def, branchId }: PageProps) {
  const s = useSetting<PlanAndProducts>(def.id, branchId);
  return (
    <Frame def={def} s={s} readOnlyNote={<Banner status="info" title="The account owner manages billing. You can see what this pharmacy uses." />}>
      {(v) => (
        <>
          <Block heading="Plan">
            <dl className="cx-set__preview">
              <div>
                <dt>Plan</dt>
                <dd>{v.plan}</dd>
              </div>
              <div>
                <dt>Next invoice</dt>
                <dd className="cx-num">{day(v.nextInvoice)}</dd>
              </div>
              <div>
                <dt>Account owner</dt>
                <dd>{v.accountOwner}</dd>
              </div>
            </dl>
            <div>
              <Button label="Manage billing" variant="secondary" icon={<Icon name="arrow-up-right-from-square" size={14} />} isDisabled />
              <p className="cx-set__help">Only {v.accountOwner}, the account owner, can open Billing.</p>
            </div>
          </Block>

          <div className="cx-set__card is-flush">
            <div className="cx-set__toolbar">
              <p className="cx-set__cardtitle">Healthya products</p>
              <p className="cx-set__help">What this pharmacy uses today.</p>
            </div>
            <Table verticalAlign="top">
              <TableHeader>
<TableRow isHeaderRow>
                <TableHeaderCell scope="col">Product</TableHeaderCell>
                <TableHeaderCell scope="col">What it does</TableHeaderCell>
                <TableHeaderCell scope="col">Status</TableHeaderCell>
              </TableRow>
</TableHeader>
              <TableBody>
                {v.products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <span className="cx-set__strong">{p.name}</span>
                    </TableCell>
                    <TableCell>{p.line}</TableCell>
                    <TableCell>
                      <Badge
                        variant={PRODUCT[p.state].tone}
                        label={PRODUCT[p.state].label}
                        icon={PRODUCT[p.state].icon ? <Icon name={PRODUCT[p.state].icon!} size={12} /> : undefined}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="cx-set__tablenote">
              To ask for a product, use the products bar on <Link to="/pm/home" className="cx-link">Home</Link>.
            </p>
          </div>
        </>
      )}
    </Frame>
  );
}
