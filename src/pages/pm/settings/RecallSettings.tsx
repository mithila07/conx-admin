import { Selector } from '@astryxdesign/core/Selector';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { RecallSettings } from '../../../types/contract';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { errorStatus } from '../../../components/astryx/status';
import { TIMES, useSetting } from '../../../lib/settings';
import { Block, Frame, type PageProps } from './frame';

/** Recall settings: four things a manager sets. Everything else is a fixed default Healthya controls. */
export function RecallSettingsPage({ def, branchId }: PageProps) {
  const s = useSetting<RecallSettings>(def.id, branchId);
  const v = s.value;
  const senderError = v ? (!v.senderName.trim() ? 'Enter a sender name.' : v.senderName.length > 11 ? 'Up to 11 characters: networks cut longer names.' : !/^[A-Za-z0-9 &.-]+$/.test(v.senderName) ? 'Letters, numbers, spaces and & . - only.' : !/[A-Za-z]/.test(v.senderName) ? 'Include at least one letter.' : null) : null;
  const capError = v && !(v.cap.messages >= 1) ? 'At least 1.' : null;
  const errors = [senderError, capError].filter(Boolean).length;

  return (
    <Frame def={def} s={s} errors={errors}>
      {(v) => (
        <>
          {/* Four items (pharmacy counter pass 5.4). Counting bookings, purposes and channel order are fixed defaults Healthya controls. */}
          <Block heading="Sender name" help="Who patients see the text is from.">
            <div className="cx-set__grid">
              <TextInput label="Sender name" description={`${v.senderName.length} of 11 characters`} value={v.senderName} status={errorStatus(senderError ?? undefined)} onChange={(senderName) => s.set((x) => ({ ...x, senderName }))} />
            </div>
          </Block>

          <Block heading="Don’t text between">
            <div className="cx-set__grid is-four">
              <Selector label="From" value={v.quiet.from} onChange={(from) => s.set((x) => ({ ...x, quiet: { ...x.quiet, from } }))} options={TIMES.map((t) => ({ value: t, label: t }))} />
              <Selector label="Until" value={v.quiet.to} onChange={(to) => s.set((x) => ({ ...x, quiet: { ...x.quiet, to } }))} options={TIMES.map((t) => ({ value: t, label: t }))} />
            </div>
          </Block>

          <Block heading="Spend up to, a month on texts" help={`Texts are ${v.pricePence.sms}p each. Email is free.`}>
            <div className="cx-set__grid is-four">
              <MoneyInput label="A month" value={v.spendCapGbp} onChange={(n) => s.set((x) => ({ ...x, spendCapGbp: n }))} description={v.spendCapGbp ? `About ${Math.floor((v.spendCapGbp * 100) / v.pricePence.sms).toLocaleString('en-GB')} texts` : 'Empty means no limit'} />
            </div>
          </Block>

          <Block heading="Most texts a patient gets a month">
            <div className="cx-set__grid is-four">
              <NumberInput label="Texts a month" value={v.cap.messages} min={1} max={10} onChange={(n) => s.set((x) => ({ ...x, cap: { messages: Number(n) || 1, days: 30 } }))} status={errorStatus(capError ?? undefined)} />
            </div>
          </Block>
        </>
      )}
    </Frame>
  );
}
