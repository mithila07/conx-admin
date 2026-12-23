import { Banner } from '@astryxdesign/core/Banner';
import { Thumbnail } from '@astryxdesign/core/Thumbnail';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import { errorStatus } from '../../../components/astryx/status';
import { Link, useNavigate } from 'react-router-dom';
import { hoursText } from '../../../lib/appointments';
import type { DayId, HoursDay, OpeningHours, PharmacyDetails } from '../../../types/contract';
import { HoursRow, hoursError, type HoursValue } from '../../../components/settings/HoursRow';
import { Icon } from '../../../components/ui/Icon';
import { TODAY, day, text, useSetting, weekdayDay, weekdayOf } from '../../../lib/settings';
import { Block, Frame, type PageProps } from './frame';

/* ---------------- Pharmacy details ---------------- */

/** Only the contact fields can be changed here, so only they are checked. */
function detailErrors(v: PharmacyDetails) {
  const e: Partial<Record<keyof PharmacyDetails, string>> = {};
  if (!/^[\d +()]{10,}$/.test(v.phone.trim())) e.phone = 'Enter a phone number, like 01632 960142.';
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = 'Enter an email address, like hello@pharmacy.co.uk.';
  if (v.website && !/^https?:\/\/\S+\.\S+$/.test(v.website.trim())) e.website = 'Start with https://';
  return e;
}

/** Details held by ConX: shown as plain facts, never as fields. */
function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="cx-set__preview">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className="cx-num">{value || 'Not set'}</dd>
        </div>
      ))}
    </dl>
  );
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
            <p className="cx-set__help">
              You can change the contact details here. If anything else is wrong,{' '}
              <Link to="/pm/help" className="cx-link">
                contact support
              </Link>
              .
            </p>

            <Block heading="Pharmacy" help="The names used on messages, receipts and your booking page.">
              <Facts
                rows={[
                  ['Trading name', v.tradingName],
                  ['Legal name', v.legalName],
                  ['ODS code', v.odsCode],
                  ['GPhC premises number', v.gphcNumber],
                ]}
              />
            </Block>

            <Block heading="Address">
              <Facts rows={[['Address line 1', v.address1], ...(v.address2 ? ([['Address line 2', v.address2]] as [string, string][]) : []), ['Town or city', v.town], ['Postcode', v.postcode]]} />
            </Block>

            <Block heading="Contact" help="Patients see these on booking confirmations and your website.">
              <div className="cx-set__grid">
                <TextInput label="Phone" {...field('phone')} />
                <TextInput type="email" label="Email" {...field('email')} />
                <TextInput type="url" label="Website (optional)" {...field('website')} />
              </div>
            </Block>

            <Block heading="Logo" help="Shown on patient messages and the booking page.">
              {v.logoName ? (
                <div className="cx-set__logofile">
                  <Thumbnail alt="" />
                  <span>{v.logoName}</span>
                </div>
              ) : (
                <p className="cx-set__help">No logo yet. Messages show the pharmacy name on its own.</p>
              )}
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

/** A bank holiday has one opening time. */
const holidayHours = (b: OpeningHours['bankHolidays'][number]): HoursValue => ({ open: b.open, times: [{ start: b.start ?? '10:00', end: b.end ?? '16:00' }] });

/** The hours that apply on a date: a special day, then a bank holiday, then the weekly hours. */
function hoursOn(v: OpeningHours, date: string): HoursValue {
  const sp = v.closures.find((c) => c.date === date);
  if (sp) return sp.open && sp.times?.length ? { open: true, times: sp.times } : { open: false, times: [] };
  const bh = v.bankHolidays.find((b) => b.date === date);
  if (bh) return holidayHours(bh);
  const d = v.week.find((w) => w.day === weekdayOf(date)) as HoursDay;
  return d;
}

const outside = (v: OpeningHours) =>
  v.booked.filter((b) => {
    const h = hoursOn(v, b.date);
    return !h.open || !h.times.some((t) => b.time >= t.start && b.time < t.end);
  });

/** A special day's hours: closed all day, or open at different times. */
const specialHours = (c: OpeningHours['closures'][number]): HoursValue => ({ open: !!c.open, times: c.times?.length ? c.times : [{ start: '10:00', end: '16:00' }] });

export function OpeningHoursPage({ def, branchId }: PageProps) {
  const s = useSetting<OpeningHours>(def.id, branchId);
  const navigate = useNavigate();
  const out = s.value && s.dirty ? outside(s.value) : [];
  const errors = s.value
    ? s.value.week.filter((d) => hoursError(d)).length +
      s.value.bankHolidays.filter((b) => hoursError(holidayHours(b))).length +
      s.value.closures.filter((c) => !c.date || !c.reason.trim() || (c.open && hoursError(specialHours(c)))).length +
      (out.length ? 1 : 0)
    : 0;

  return (
    <Frame def={def} s={s} errors={errors}>
      {(v) => {
        const setHours = (fn: (x: OpeningHours) => OpeningHours) => s.set(fn);
        const setDay = (id: DayId, next: Partial<HoursDay>) => setHours((x) => ({ ...x, week: x.week.map((d) => (d.day === id ? { ...d, ...next } : d)) }));
        const mon = v.week[0];
        return (
          <>
            {out.length > 0 && (
              <Banner
                status="error"
                title={`${out.length} ${out.length === 1 ? 'booking falls' : 'bookings fall'} outside these hours. Move ${out.length === 1 ? 'it' : 'them'} first.`}
                description={
                  <>
                    <ul className="cx-set__list">
                      {out.map((b, i) => (
                        <li key={i} className="cx-num cx-hours__clash">
                          <span>
                            {weekdayDay(b.date)}, {b.time} · {b.service}
                          </span>
                          <Button label="Move" variant="secondary" size="sm" onClick={() => navigate('/pm/appointments?view=list')} />
                        </li>
                      ))}
                    </ul>
                    These hours can’t be saved while bookings sit outside them. Move them to another time in Appointments, then save.
                  </>
                }
              />
            )}

            <Block heading="Weekly hours" help="When patients can book. If you close for part of the day, add another time: for example 09:00 to 13:00, then 14:00 to 18:00. Up to 4 times a day.">
              <div className="cx-hours__list">
                {v.week.map((d) => (
                  <HoursRow key={d.day} label={DAYS[d.day]} value={d} onChange={(next) => setDay(d.day, next)} />
                ))}
              </div>
              <div>
                <Button
                  label="Copy Monday to all weekdays"
                  variant="ghost"
                  icon={<Icon name="copy-alt" size={14} />}
                  onClick={() => setHours((x) => ({ ...x, week: x.week.map((d) => (WEEKDAYS.includes(d.day) ? { ...d, open: mon.open, times: mon.times.map((t) => ({ ...t })) } : d)) }))}
                />
              </div>
            </Block>

            <Block heading="Bank holidays" help="England and Wales bank holidays for the next 12 months. The dates come from GOV.UK and update by themselves. Closed unless you choose to open.">
              <div className="cx-hours__list">
                {v.bankHolidays.map((b, i) => (
                  <HoursRow
                    key={b.date}
                    label={b.name}
                    sub={weekdayDay(b.date)}
                    allowMore={false}
                    value={holidayHours(b)}
                    onChange={(n) => setHours((x) => ({ ...x, bankHolidays: x.bankHolidays.map((y, j) => (j === i ? { ...y, open: n.open, ...n.times[0] } : y)) }))}
                  />
                ))}
              </div>
            </Block>

            <Block heading="Special days" help="One date with different hours, or closed all day, such as a stocktake or training day.">
              {v.closures.length === 0 && <p className="cx-set__help">No special days planned.</p>}
              {v.closures.map((c, i) => {
                const setSpecial = (p: Partial<OpeningHours['closures'][number]>) => setHours((x) => ({ ...x, closures: x.closures.map((y, j) => (j === i ? { ...y, ...p } : y)) }));
                return (
                  <div key={i} className="cx-set__special">
                    <div className="cx-set__row">
                      <DateInput
                        label="Date"
                        value={(c.date || undefined) as never}
                        status={errorStatus(c.date ? undefined : 'Choose a date.')}
                        onChange={(e) => setSpecial({ date: text(e ?? '') })}
                      />
                      <TextInput
                        label="Reason"
                        description="Shown to patients on the booking page."
                        value={c.reason}
                        status={errorStatus(c.reason.trim() ? undefined : 'Say why, in a few words.')}
                        onChange={(e) => setSpecial({ reason: text(e) })}
                      />
                      <Button
                        label={`Remove special day ${i + 1}`}
                        isIconOnly
                        variant="ghost"
                        icon={<Icon name="trash" size={14} />}
                        onClick={() => setHours((x) => ({ ...x, closures: x.closures.filter((_, j) => j !== i) }))}
                      />
                    </div>
                    <HoursRow label="Hours that day" value={specialHours(c)} onChange={(n) => setSpecial({ open: n.open, times: n.times })} />
                  </div>
                );
              })}
              <div>
                <Button
                  label="Add a special day"
                  variant="secondary"
                  icon={<Icon name="plus" size={14} />}
                  onClick={() => setHours((x) => ({ ...x, closures: [...x.closures, { date: '', reason: '', open: false }] }))}
                />
              </div>
            </Block>

            <Block heading="How patients see it" help="The week as it appears on your booking page, with these changes.">
              <dl className="cx-set__preview">
                {v.week.map((d) => (
                  <div key={d.day}>
                    <dt>{DAYS[d.day]}</dt>
                    <dd className="cx-num">{d.open ? d.times.map((t) => `${t.start} to ${t.end}`).join(' and ') : 'Closed'}</dd>
                  </div>
                ))}
              </dl>
              {[...v.bankHolidays.filter((b) => b.date >= TODAY).slice(0, 1), ...v.closures.filter((c) => c.date >= TODAY).slice(0, 1)].length > 0 && (
                <p className="cx-set__help">
                  <Icon name="calendar" size={12} /> Next changes:{' '}
                  {[
                    ...v.closures
                      .filter((c) => c.date >= TODAY)
                      .map((c) => ({
                        date: c.date,
                        line: c.open ? `${day(c.date)}, ${hoursText(specialHours(c))} (${c.reason || 'no reason given'})` : `closed ${day(c.date)} (${c.reason || 'no reason given'})`,
                      })),
                    ...v.bankHolidays.filter((b) => b.date >= TODAY).map((b) => ({ date: b.date, line: b.open ? `${b.name}, ${b.start} to ${b.end}` : `closed ${b.name}` })),
                  ]
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .slice(0, 3)
                    .map((x) => x.line)
                    .join(' · ')}
                  .
                </p>
              )}
            </Block>

            <p className="cx-set__note">
              How you run the rota and the usual shift are in{' '}
              <Link to="/pm/settings/rota-setup" className="cx-link">
                Rota setup
              </Link>
              .
            </p>
          </>
        );
      }}
    </Frame>
  );
}
