import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { RecallSettings } from '../../../types/contract';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { errorStatus } from '../../../components/astryx/status';
import { formatMoney } from '../../../lib/format';
import { TIMES, useSetting } from '../../../lib/settings';
import { SentenceRule } from '../../../components/settings/SentenceRule';
import { APPROVAL_OVER, AUTO_AT, AUTO_MIN_SLOTS, PURPOSE, whatsappOn } from '../../../lib/recall';
import { Block, Dialog, Frame, type PageProps } from './frame';

/** Recall settings (recall-design.md 7): one place for the rules every invite follows. */
export function RecallSettingsPage({ def, branchId }: PageProps) {
  const s = useSetting<RecallSettings>(def.id, branchId);
  const v = s.value;
  const senderError = v ? (!v.senderName.trim() ? 'Enter a sender name.' : v.senderName.length > 11 ? 'Up to 11 characters: networks cut longer names.' : !/^[A-Za-z0-9 &.-]+$/.test(v.senderName) ? 'Letters, numbers, spaces and & . - only.' : !/[A-Za-z]/.test(v.senderName) ? 'Include at least one letter.' : null) : null;
  const daysError = v && !(v.coolOffDays >= 1 && v.coolOffDays <= 90) ? 'Between 1 and 90 days.' : null;
  const [asking, setAsking] = useState(false);
  const countError = v && !(v.countWithinDays >= 1 && v.countWithinDays <= 60) ? 'Between 1 and 60 days.' : null;
  const errors = [senderError, daysError, countError].filter(Boolean).length;

  return (
    <Frame def={def} s={s} errors={errors}>
      {(v) => (
        <>
          <Block heading="How we reach patients" help="Each patient gets one message, the cheapest way that reaches them: email first, then WhatsApp, then text.">
            <div className="cx-set__grid">
              <TextInput label="SMS sender name" description={`${v.senderName.length} of 11 characters. Patients trust a name they know.`} value={v.senderName} status={errorStatus(senderError ?? undefined)} onChange={(senderName) => s.set((x) => ({ ...x, senderName }))} />
            </div>
            {v.whatsapp.status === 'approved' ? (
              <>
                <Switch label="Send invites by WhatsApp" value={v.whatsapp.on} onChange={(on) => s.set((x) => ({ ...x, whatsapp: { ...x.whatsapp, on } }))} />
                <p className="cx-set__help">
                  {v.whatsapp.on ? `From ${v.whatsapp.number}, only to patients who said WhatsApp is fine. WhatsApp approves the wording, so you pick it rather than write it.` : 'Off. These patients get a text instead.'}
                </p>
              </>
            ) : (
              <p className="cx-set__help">WhatsApp: Healthya is setting your number up. Until then, invites go by email and text.</p>
            )}
          </Block>

          <Block heading="How often" help="Protects patients, and your pharmacy’s name, from too many messages.">
            <SentenceRule
              error={daysError}
              parts={['One invite and one follow-up, then no other invite for', { label: 'Days before another invite', value: v.coolOffDays, min: 1, max: 90, onChange: (n) => s.set((x) => ({ ...x, coolOffDays: n })) }, 'days.']}
            />
            <p className="cx-set__help">The follow-up goes after 3 days, a different way, and only if they haven’t booked. Reminders before an appointment don’t count.</p>
          </Block>

          <Block heading="When messages go out">
            <div className="cx-set__grid is-four">
              <Selector label="Don’t send between" value={v.quiet.from} onChange={(from) => s.set((x) => ({ ...x, quiet: { ...x.quiet, from } }))} options={TIMES.map((t) => ({ value: t, label: t }))} />
              <Selector label="Until" value={v.quiet.to} onChange={(to) => s.set((x) => ({ ...x, quiet: { ...x.quiet, to } }))} options={TIMES.map((t) => ({ value: t, label: t }))} />
            </div>
            <p className="cx-set__help">
              Texts and WhatsApp messages due between {v.quiet.from} and {v.quiet.to} wait until {v.quiet.to}. Emails can go at any time.
            </p>
            <p className="cx-set__help">
              Automatic campaigns go at {AUTO_AT} each day. If a service has fewer than {AUTO_MIN_SLOTS} available appointments, they wait and start again on their own.
            </p>
          </Block>

          <Block heading="Quiet times" help="Recall can invite patients who are eligible or due when a morning or afternoon has 6 or more available appointments.">
            <Switch label="Fill quiet times automatically" value={v.fillQuiet} onChange={(on) => (on ? setAsking(true) : s.set((x) => ({ ...x, fillQuiet: false })))} />
            <p className="cx-set__help">{v.fillQuiet ? `On. Recall invites one patient for each available appointment at the next ${AUTO_AT} send.` : 'Off. Recall suggests it on Home and This week, and waits for you.'}</p>
          </Block>

          <Block heading="When a campaign needs your OK" help="These rules are the same for every pharmacy. The campaign waits on This week until you approve it.">
            <ul className="cx-set__plainlist">
              <li>It goes to more than {APPROVAL_OVER} patients</li>
              <li>It would go over your monthly budget</li>
              <li>The person who made it can’t send the campaign themselves</li>
            </ul>
          </Block>

          <Block heading="Message prices" help="What each invite costs. Shown on Plan and billing.">
            <ul className="cx-set__plainlist">
              <li>
                <span className="cx-set__strong">Email:</span> free
              </li>
              {whatsappOn(v) && (
                <li>
                  <span className="cx-set__strong">WhatsApp:</span> {v.pricePence.whatsapp}p a message
                </li>
              )}
              <li>
                <span className="cx-set__strong">SMS:</span> {v.pricePence.sms}p a message. A long one counts as two
              </li>
            </ul>
          </Block>

          <Block heading="Monthly budget" help="Optional. Covers every campaign together. You’re emailed at 80%.">
            <Switch label="Limit what Recall spends each month" value={v.spendCapGbp !== null} onChange={(on) => s.set((x) => ({ ...x, spendCapGbp: on ? (x.spendCapGbp ?? 60) : null }))} />
            {v.spendCapGbp !== null && (
              <div className="cx-set__grid is-four">
                <MoneyInput label="Limit" value={v.spendCapGbp} onChange={(n) => s.set((x) => ({ ...x, spendCapGbp: n ?? 0 }))} />
              </div>
            )}
            <p className="cx-set__note cx-num">
              {v.spendCapGbp !== null
                ? `${formatMoney(v.spendCapGbp)} sends about ${Math.floor((v.spendCapGbp * 100) / v.pricePence.sms).toLocaleString('en-GB')} SMS invites a month (at ${v.pricePence.sms}p each). Email is free.`
                : 'No budget set.'}
            </p>
            {v.spendCapGbp === 0 && <Banner status="warning" title="A £0 limit stops paid invites." description="Only email invites will go out." />}
          </Block>

          <Block heading="Counting bookings" help="Which bookings a campaign gets credit for, in its results and on Recall’s money figures.">
            <SentenceRule
              error={countError}
              parts={['Count a booking if it’s made within', { label: 'Days after the invite', value: v.countWithinDays, min: 1, max: 60, onChange: (n) => s.set((x) => ({ ...x, countWithinDays: n })) }, 'days of the invite, online or by phone or in person (matched by NHS number).']}
            />
          </Block>

          <Block heading="Purposes" help="Who each kind of campaign may go to. Set by your data protection officer; you can’t change them here.">
            <ul className="cx-set__plainlist">
              {(['care', 'offer'] as const).map((p) => (
                <li key={p}>
                  <span className="cx-set__strong">{PURPOSE[p].label}.</span> {PURPOSE[p].help}
                </li>
              ))}
            </ul>
            <p className="cx-set__help">Opted-out and deceased patients, and anyone who said “Not for me” to a service, are never invited.</p>
          </Block>

          <Dialog
            open={asking}
            onClose={() => setAsking(false)}
            heading="Fill quiet times automatically?"
            size="small"
            footer={
              <>
                <Button label="Keep it off" variant="secondary" onClick={() => setAsking(false)} />
                <Button
                  label="Turn on"
                  variant="primary"
                  onClick={() => {
                    s.set((x) => ({ ...x, fillQuiet: true }));
                    setAsking(false);
                  }}
                />
              </>
            }
          >
            <p className="cx-set__dialogtext">Recall will send invites for quiet times without asking you first. It still keeps to your budget and hours, and starts after you save.</p>
          </Dialog>

          <p className="cx-set__note">
            The campaigns themselves are in <Link to="/pm/recall/invites" className="cx-link">Recall</Link>. Templates are shared with <Link to="/pm/settings/message-templates" className="cx-link">Message templates</Link>.
          </p>
        </>
      )}
    </Frame>
  );
}
