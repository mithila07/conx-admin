import { Link } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { RecallSettings } from '../../../types/contract';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { errorStatus } from '../../../components/astryx/status';
import { formatMoney } from '../../../lib/format';
import { TIMES, useSetting } from '../../../lib/settings';
import { SentenceRule } from '../../../components/settings/SentenceRule';
import { PURPOSE } from '../../../lib/recall';
import { Block, Frame, type PageProps } from './frame';

/** Recall settings (recall-design.md 7): one place for the rules every campaign follows. */
export function RecallSettingsPage({ def, branchId }: PageProps) {
  const s = useSetting<RecallSettings>(def.id, branchId);
  const v = s.value;
  const senderError = v ? (!v.senderName.trim() ? 'Enter a sender name.' : v.senderName.length > 11 ? 'Up to 11 characters: networks cut longer names.' : !/^[A-Za-z0-9 &.-]+$/.test(v.senderName) ? 'Letters, numbers, spaces and & . - only.' : !/[A-Za-z]/.test(v.senderName) ? 'Include at least one letter.' : null) : null;
  const capError = v && !(v.cap.messages >= 1) ? 'At least 1.' : null;
  const daysError = v && !(v.cap.days >= 1) ? 'At least 1 day.' : null;
  const countError = v && !(v.countWithinDays >= 1 && v.countWithinDays <= 60) ? 'Between 1 and 60 days.' : null;
  const errors = [senderError, capError, daysError, countError].filter(Boolean).length;

  return (
    <Frame def={def} s={s} errors={errors}>
      {(v) => (
        <>
          <Block heading="Sender" help="Who patients see the message is from.">
            <div className="cx-set__grid">
              <TextInput label="SMS sender name" description={`${v.senderName.length} of 11 characters. Patients trust a name they know.`} value={v.senderName} status={errorStatus(senderError ?? undefined)} onChange={(senderName) => s.set((x) => ({ ...x, senderName }))} />
              <div className="cx-set__fact">
                <span className="cx-set__label">WhatsApp</span>
                <span>Not available yet</span>
                <span className="cx-set__help">WhatsApp invites appear here once they have a price. Healthya sets the number up for you.</span>
              </div>
            </div>
          </Block>

          <Block heading="How often" help="Protects patients, and your pharmacy’s name, from too many messages.">
            <SentenceRule
              error={capError ?? daysError}
              parts={[
                'No more than',
                { label: 'Messages a patient', value: v.cap.messages, min: 1, max: 10, onChange: (n) => s.set((x) => ({ ...x, cap: { ...x.cap, messages: n } })) },
                'campaign messages a patient in',
                { label: 'Days', value: v.cap.days, min: 1, max: 60, onChange: (n) => s.set((x) => ({ ...x, cap: { ...x.cap, days: n } })) },
                'days.',
              ]}
            />
            <p className="cx-set__help">Patients over the limit are held back and invited later. Reminders before an appointment don’t count.</p>
            <div className="cx-set__grid is-four">
              <Selector label="Don’t text between" value={v.quiet.from} onChange={(from) => s.set((x) => ({ ...x, quiet: { ...x.quiet, from } }))} options={TIMES.map((t) => ({ value: t, label: t }))} />
              <Selector label="Until" value={v.quiet.to} onChange={(to) => s.set((x) => ({ ...x, quiet: { ...x.quiet, to } }))} options={TIMES.map((t) => ({ value: t, label: t }))} />
            </div>
            <p className="cx-set__help">
              Messages due between {v.quiet.from} and {v.quiet.to} are held until {v.quiet.to}.
            </p>
          </Block>

          <Block heading="Message prices" help="What each invite costs. Shown on Billing and usage.">
            <ul className="cx-set__plainlist">
              <li>
                <span className="cx-set__strong">SMS:</span> {v.pricePence.sms}p a message
              </li>
              <li>
                <span className="cx-set__strong">Email:</span> included, no extra charge
              </li>
              <li>
                <span className="cx-set__strong">WhatsApp:</span> not available yet
              </li>
            </ul>
          </Block>

          <Block heading="Account-wide monthly limit" help="Optional. Caps every campaign together. Each campaign also has its own monthly spend limit; when the limit is reached, each one does what it’s set to when its spend limit runs out. You’re emailed at 80%.">
            <Switch label="Limit what Recall spends each month" value={v.spendCapGbp !== null} onChange={(on) => s.set((x) => ({ ...x, spendCapGbp: on ? (x.spendCapGbp ?? 60) : null }))} />
            {v.spendCapGbp !== null && (
              <div className="cx-set__grid is-four">
                <MoneyInput label="Limit" value={v.spendCapGbp} onChange={(n) => s.set((x) => ({ ...x, spendCapGbp: n ?? 0 }))} />
              </div>
            )}
            <p className="cx-set__note cx-num">
              {v.spendCapGbp !== null
                ? `${formatMoney(v.spendCapGbp)} sends about ${Math.floor((v.spendCapGbp * 100) / v.pricePence.sms).toLocaleString('en-GB')} SMS invites a month (at ${v.pricePence.sms}p each). Email is free.`
                : 'No limit: each campaign stops at its own monthly spend limit.'}
            </p>
            {v.spendCapGbp === 0 && <Banner status="warning" title="A £0 limit stops every SMS invite." description="Only email invites will go out." />}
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

          <p className="cx-set__note">
            Campaigns themselves are in <Link to="/pm/recall/campaigns" className="cx-link">Recall</Link>. Templates are shared with <Link to="/pm/settings/message-templates" className="cx-link">Message templates</Link>.
          </p>
        </>
      )}
    </Frame>
  );
}
