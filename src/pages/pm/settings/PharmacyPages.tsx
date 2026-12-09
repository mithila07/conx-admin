import { Banner } from '@astryxdesign/core/Banner';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Thumbnail } from '@astryxdesign/core/Thumbnail';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import { errorStatus } from '../../../components/astryx/status';
import { Link, useNavigate } from 'react-router-dom';
import type { DayId, HoursDay, OpeningHours, PharmacyDetails } from '../../../types/contract';
import { HoursRow, hoursError } from '../../../components/settings/HoursRow';
import { Icon } from '../../../components/ui/Icon';
import { TODAY, day, text, useSetting, weekdayDay, weekdayOf } from '../../../lib/settings';
import { Block, Frame, type PageProps } from './frame';

/* ---------------- Pharmacy details ---------------- */

const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;

function detailErrors(v: PharmacyDetails) {
  const e: Partial<Record<keyof PharmacyDetails, string>> = {};
  if (!v.tradingName.trim()) e.tradingName = 'Enter the name patients know the pharmacy by.';
  if (v.gphcNumber && !/^\d{7}$/.test(v.gphcNumber)) e.gphcNumber = 'A GPhC premises number has 7 digits.';
  if (!v.address1.trim()) e.address1 = 'Enter the first line of the address.';
  if (!POSTCODE.test(v.postcode.trim())) e.postcode = 'Enter a full UK postcode, like NB1 2LD.';
  if (!/^[\d +()]{10,}$/.test(v.phone.trim())) e.phone = 'Enter a phone number, like 01632 960142.';
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = 'Enter an email address, like hello@pharmacy.co.uk.';
  if (v.website && !/^https?:\/\/\S+\.\S+$/.test(v.website.trim())) e.website = 'Start with https://';
  return e;
}

export function PharmacyDetailsPage({ def, branchId }: PageProps) {
  const s = useSetting<PharmacyDetails>(def.id, branchId);
  const errors = s.value ? detailErrors(s.value) : {};

  return (
    <Frame def={def} s={s} errors={Object.keys(errors).length}>
      {(v) => {
        const field = (k: keyof PharmacyDetails) => ({
          value: (v[k] as string) ?? '',
          status: errorStatus(errors[k]),
          onChange: (value: string) => s.set((x) => ({ ...x, [k]: text(value) })),
        });
        return (
          <>
            <Block heading="Pharmacy" help="The names used on messages, receipts and your booking page.">
              <div className="cx-set__grid">
                <TextInput label="Trading name" description="The name patients know you by." {...field('tradingName')} />
                <TextInput label="Legal name" description="The registered company or owner." {...field('legalName')} />
                <TextInput label="GPhC premises number" description="7 digits, from the GPhC register." {...field('gphcNumber')} />
              </div>
            </Block>

            <Block heading="Address">
              <div className="cx-set__grid">
                <TextInput label="Address line 1" {...field('address1')} />
                <TextInput label="Address line 2 (optional)" {...field('address2')} />
                <TextInput label="Town or city" {...field('town')} />
                <TextInput label="Postcode" {...field('postcode')} />
              </div>
            </Block>

            <Block heading="Contact" help="Patients see these on booking confirmations and your website.">
              <div className="cx-set__grid">
                <TextInput label="Phone" {...field('phone')} />
                <TextInput type="email" label="Email" {...field('email')} />
                <TextInput type="url" label="Website (optional)" {...field('website')} />
              </div>
            </Block>

            <Block heading="Logo" help="Shown on patient messages and the booking page. PNG or SVG, at least 400 pixels wide.">
              <div className="cx-set__logo">
                {v.logoName ? (
                  <div className="cx-set__logofile">
                    <Thumbnail alt="" />
                    <span>{v.logoName}</span>
                    <Button label="Remove" variant="ghost" onClick={() => s.set((x) => ({ ...x, logoName: null }))} />
                  </div>
                ) : (
                  <p className="cx-set__help">No logo yet. Messages show the pharmacy name on its own.</p>
                )}
                <FileInput
                  label="Upload a logo"
                  mode="dropzone"
                  accept="image/png,image/svg+xml"
                  value={null}
                  onChange={(files) => {
                    const f = Array.isArray(files) ? files[0] : files;
                    if (f) s.set((x) => ({ ...x, logoName: f.name }));
                  }}
                />
              </div>
            </Block>
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Opening hours ---------------- */

const DAYS: Record<DayId, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const WEEKDAYS: DayId[] = ['tue', 'wed', 'thu', 'fri'];

/** The hours that apply on a date: a closure, then a bank holiday, then the weekly hours. */
function hoursOn(v: OpeningHours, date: string): { open: boolean; start: string; end: string; breaks: { start: string; end: string }[] } {
  if (v.closures.some((c) => c.date === date)) return { open: false, start: '', end: '', breaks: [] };
  const bh = v.bankHolidays.find((b) => b.date === date);
  if (bh) return { open: bh.open, start: bh.start ?? '09:00', end: bh.end ?? '17:00', breaks: [] };
  const d = v.week.find((w) => w.day === weekdayOf(date)) as HoursDay;
  return d;
}

const outside = (v: OpeningHours) =>
  v.booked.filter((b) => {
    const h = hoursOn(v, b.date);
    return !h.open || b.time < h.start || b.time >= h.end || h.breaks.some((x) => b.time >= x.start && b.time < x.end);
  });

export function OpeningHoursPage({ def, branchId }: PageProps) {
  const s = useSetting<OpeningHours>(def.id, branchId);
  const navigate = useNavigate();
  const v = s.value;
  const errors = v
    ? v.week.filter((d) => hoursError(d)).length +
      v.bankHolidays.filter((b) => hoursError({ open: b.open, start: b.start ?? '09:00', end: b.end ?? '17:00' })).length +
      v.closures.filter((c) => !c.date || !c.reason.trim()).length
    : 0;

  return (
    <Frame def={def} s={s} errors={errors}>
      {(v) => {
        const setDay = (id: DayId, next: Partial<HoursDay>) => s.set((x) => ({ ...x, week: x.week.map((d) => (d.day === id ? { ...d, ...next } : d)) }));
        const mon = v.week[0];
        const out = s.dirty ? outside(v) : [];
        return (
          <>
            {out.length > 0 && (
              <Banner
                status="warning"
                title={`${out.length} booked ${out.length === 1 ? 'appointment falls' : 'appointments fall'} outside these hours`}
                description={
                  <>
                    <ul className="cx-set__list">
                      {out.map((b, i) => (
                        <li key={i} className="cx-num">
                          {weekdayDay(b.date)}, {b.time} · {b.service}
                        </li>
                      ))}
                    </ul>
                    They stay booked. Move or cancel them in Appointments before you save, or keep them as they are.
                  </>
                }
                endContent={<Button label="Open Appointments" variant="secondary" size="sm" onClick={() => navigate('/pm/appointments')} />}
              />
            )}

            <Block heading="Weekly hours" help="Patients can book inside these hours, outside any breaks.">
              <div className="cx-hours__list">
                {v.week.map((d) => (
                  <HoursRow key={d.day} label={DAYS[d.day]} value={d} onChange={(next) => setDay(d.day, next)} />
                ))}
              </div>
              <div>
                <Button label="Copy Monday to all weekdays" variant="ghost" icon={<Icon name="copy-alt" size={14} />} onClick={() => s.set((x) => ({ ...x, week: x.week.map((d) => (WEEKDAYS.includes(d.day) ? { ...d, open: mon.open, start: mon.start, end: mon.end, breaks: mon.breaks.map((b) => ({ ...b })) } : d)) }))} />
              </div>
            </Block>

            <Block heading="Bank holidays" help="England and Wales bank holidays for the next 12 months. These replace the weekly hours on the day.">
              <div className="cx-hours__list">
                {v.bankHolidays.map((b, i) => (
                  <HoursRow
                    key={b.date}
                    label={b.name}
                    sub={weekdayDay(b.date)}
                    allowBreaks={false}
                    value={{ open: b.open, start: b.start ?? '10:00', end: b.end ?? '16:00' }}
                    onChange={(n) => s.set((x) => ({ ...x, bankHolidays: x.bankHolidays.map((y, j) => (j === i ? { ...y, open: n.open, start: n.start, end: n.end } : y)) }))}
                  />
                ))}
              </div>
            </Block>

            <Block heading="Closures" help="One-off dates the pharmacy is closed all day, such as a stocktake or training day.">
              {v.closures.length === 0 && <p className="cx-set__help">No closures planned.</p>}
              {v.closures.map((c, i) => (
                <div key={i} className="cx-set__row">
                  <DateInput label="Date" value={(c.date || undefined) as never} status={errorStatus(c.date ? undefined : 'Choose a date.')} onChange={(e) => s.set((x) => ({ ...x, closures: x.closures.map((y, j) => (j === i ? { ...y, date: text(e ?? '') } : y)) }))} />
                  <TextInput label="Reason" description="Shown to patients on the booking page." value={c.reason} status={errorStatus(c.reason.trim() ? undefined : 'Say why, in a few words.')} onChange={(e) => s.set((x) => ({ ...x, closures: x.closures.map((y, j) => (j === i ? { ...y, reason: text(e) } : y)) }))} />
                  <Button label={`Remove closure ${i + 1}`} isIconOnly variant="ghost" icon={<Icon name="trash" size={14} />} onClick={() => s.set((x) => ({ ...x, closures: x.closures.filter((_, j) => j !== i) }))} />
                </div>
              ))}
              <div>
                <Button label="Add a closure" variant="secondary" icon={<Icon name="plus" size={14} />} onClick={() => s.set((x) => ({ ...x, closures: [...x.closures, { date: '', reason: '' }] }))} />
              </div>
            </Block>

            <Block heading="How patients see it" help="The week as it appears on your booking page, with these changes.">
              <dl className="cx-set__preview">
                {v.week.map((d) => (
                  <div key={d.day}>
                    <dt>{DAYS[d.day]}</dt>
                    <dd className="cx-num">
                      {d.open ? (
                        <>
                          {d.start} to {d.end}
                          {d.breaks.length > 0 && <span> · closed {d.breaks.map((b) => `${b.start} to ${b.end}`).join(' and ')}</span>}
                        </>
                      ) : (
                        'Closed'
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              {[...v.bankHolidays.filter((b) => b.date >= TODAY).slice(0, 1), ...v.closures.filter((c) => c.date >= TODAY).slice(0, 1)].length > 0 && (
                <p className="cx-set__help">
                  <Icon name="calendar" size={12} /> Next changes:{' '}
                  {[
                    ...v.closures.filter((c) => c.date >= TODAY).map((c) => ({ date: c.date, line: `closed ${day(c.date)} (${c.reason || 'no reason given'})` })),
                    ...v.bankHolidays.filter((b) => b.date >= TODAY).map((b) => ({ date: b.date, line: b.open ? `${b.name}, ${b.start} to ${b.end}` : `closed ${b.name}` })),
                  ]
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .slice(0, 3)
                    .map((x) => x.line)
                    .join(' · ')}
                  .
                </p>
              )}
              <p className="cx-set__help">
                The weekly rota is in <Link to="/pm/appointments" className="cx-link">Appointments</Link>, not here.
              </p>
            </Block>
          </>
        );
      }}
    </Frame>
  );
}
