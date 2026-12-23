import { Badge } from '@astryxdesign/core/Badge';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Link } from 'react-router-dom';
import { roleNames } from '../../../lib/users';
import type { PharmacyDetails, SettingsUser, SickNoteSettings } from '../../../types/contract';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { money, num, useSetting } from '../../../lib/settings';
import { WEBSITE_URL } from '../sicknotes/SickNotesPage';
import { Averages, Block, Frame, type PageProps } from './frame';

/**
 * The add-on's own settings (sick-notes-design.md section 6), at Settings › Services › Sick notes.
 * It edits its own setting; the services list links here.
 */
export function SickNoteSettingsPage({ def, branchId, branch }: PageProps) {
  const s = useSetting<SickNoteSettings>('sick-notes', branchId);
  const users = useSetting<SettingsUser[]>('users-and-roles', branchId);
  const pharmacy = useSetting<PharmacyDetails>('pharmacy-details', branchId);
  const page = { ...def, id: 'services', title: 'Sick notes', effect: 'Changes show on your website within a few minutes. Requests already made carry on as they are.' };
  const people = (users.value ?? []).filter((u) => u.status === 'active' && !u.healthyaSupport);
  const p = pharmacy.value;

  return (
    <Frame
      def={page}
      s={s}
      title="Sick notes"
      summary={`Private notes requested on your website and reviewed by Healthya doctors. Your team’s time isn’t needed. These settings apply to ${branch} only.`}
      titleExtra={<Badge variant="neutral" label="Add-on" />}
      back={{ to: '/pm/settings/services', label: 'All services' }}
      errors={s.value ? s.value.types.filter((t) => t.on && !(t.priceGbp > 0)).length : 0}
    >
      {(v, ctx) => {
        const up = (fn: (x: SickNoteSettings) => SickNoteSettings) => s.set(fn);
        const prices = v.types.filter((t) => t.on && t.priceGbp > 0).map((t) => t.priceGbp);
        return (
          <>
            <Block heading="Offer sick notes" help="Off hides sick notes from your website. Requests already made carry on and are reviewed as usual.">
              <Switch label="Offer sick notes at this branch" value={v.offered} isDisabled={ctx.readOnly} onChange={(on: boolean) => up((x) => ({ ...x, offered: on }))} />
            </Block>

            <section id="sn-types" className="cx-set__card is-flush" aria-labelledby="sn-types-h">
              <div className="cx-set__toolbar">
                <h3 id="sn-types-h" className="cx-set__blocktitle">
                  Note types and prices
                </h3>
              </div>
              <p className="cx-set__help cx-set__inset">Tick the notes patients can ask for. Every note says it’s a private note, not an NHS fit note.</p>
              <Table verticalAlign="top" aria-label="Note types and prices">
                <TableHeader>
                  <TableRow isHeaderRow>
                    <TableHeaderCell scope="col">Offered</TableHeaderCell>
                    <TableHeaderCell scope="col">Note type</TableHeaderCell>
                    <TableHeaderCell scope="col">Price</TableHeaderCell>
                    <TableHeaderCell scope="col">Averages</TableHeaderCell>
                    <TableHeaderCell scope="col">You earn</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {v.types.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        <CheckboxInput label={`Offer ${t.label.toLowerCase()}`} isLabelHidden value={t.on} isDisabled={ctx.readOnly} onChange={(on: boolean) => up((x) => ({ ...x, types: x.types.map((y) => (y.id === t.id ? { ...y, on } : y)) }))} />
                      </TableCell>
                      <TableCell>
                        <span className="cx-set__strong">{t.label}</span>
                        <span className="cx-set__sub">{t.help}</span>
                      </TableCell>
                      <TableCell>
                        <span id={t.id === 'work' ? 'sn-price' : undefined} className="cx-set__cellfield is-money" data-invalid={t.on && !(t.priceGbp > 0) ? '' : undefined}>
                          <MoneyInput
                            label={`Price for ${t.label.toLowerCase()}`}
                            isLabelHidden
                            min={0}
                            isDisabled={ctx.readOnly || !t.on}
                            value={Number.isNaN(t.priceGbp) ? null : t.priceGbp}
                            error={t.on && !(t.priceGbp > 0) ? 'Enter a price above £0.' : undefined}
                            onChange={(e) => up((x) => ({ ...x, types: x.types.map((y) => (y.id === t.id ? { ...y, priceGbp: num(e) } : y)) }))}
                          />
                        </span>
                      </TableCell>
                      <TableCell>
                        <Averages group={money(t.groupAverageGbp)} national={money(t.nationalAverageGbp)} />
                      </TableCell>
                      <TableCell>
                        <span className="cx-num">{t.priceGbp > 0 ? money((t.priceGbp * v.sharePct) / 100) : '—'}</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p className="cx-set__tablenote cx-num">You earn {v.sharePct}% of each issued note. The rest is Healthya’s fee for the doctor’s review. Averages are for the last 3 months: the group is the pharmacies on your account, national is every pharmacy on ConX.</p>
            </section>

            <Block heading="Payment" help="Set by Healthya, so it’s the same for every pharmacy.">
              <p className="cx-set__readonly">Patients pay online when they request. Declined requests are refunded automatically.</p>
            </Block>

            <Block heading="On your website" help="Your WebX site reads these straight away.">
              <Switch label="Show sick notes on your website" value={v.website.show} isDisabled={ctx.readOnly || !v.offered} onChange={(show: boolean) => up((x) => ({ ...x, website: { ...x.website, show } }))} />
              <Switch label="Feature sick notes on your home page" value={v.website.featured} isDisabled={ctx.readOnly || !v.offered || !v.website.show} onChange={(featured: boolean) => up((x) => ({ ...x, website: { ...x.website, featured } }))} />
              <div className="cx-sns__preview" aria-label="What patients see on your website">
                <span className="cx-sns__tag">Preview</span>
                <p className="cx-sns__h">Sick notes from {branch}</p>
                <p className="cx-sns__p">
                  Reviewed by a doctor, usually the same day. {prices.length ? `From ${money(Math.min(...prices))}. ` : ''}A private note, not an NHS fit note.
                </p>
                <a href={WEBSITE_URL} target="_blank" rel="noreferrer" className="cx-link">
                  View on your website
                </a>
              </div>
            </Block>

            <Block heading="Team alerts" help="Optional. Who is emailed when a note is issued or declined.">
              {people.length === 0 ? (
                <p className="cx-set__help">No active team members yet.</p>
              ) : (
                <Table verticalAlign="middle" aria-label="Who is emailed">
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell scope="col">Person</TableHeaderCell>
                      <TableHeaderCell scope="col">Note issued</TableHeaderCell>
                      <TableHeaderCell scope="col">Note declined</TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {people.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <span className="cx-set__strong">{u.name}</span>
                          <span className="cx-set__sub">{roleNames(u)}</span>
                        </TableCell>
                        {(['issued', 'declined'] as const).map((k) => (
                          <TableCell key={k}>
                            <CheckboxInput
                              label={`Email ${u.name} when a note is ${k}`}
                              isLabelHidden
                              value={v.alerts[k].includes(u.id)}
                              isDisabled={ctx.readOnly}
                              onChange={(on: boolean) => up((x) => ({ ...x, alerts: { ...x.alerts, [k]: on ? [...x.alerts[k], u.id] : x.alerts[k].filter((i) => i !== u.id) } }))}
                            />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Block>

            <Block heading="Letterhead" help="The pharmacy details printed on every note. You can’t edit the note itself.">
              {p ? (
                <address className="cx-sns__letter">
                  <strong>{p.tradingName}</strong>
                  <span>
                    {p.address1}
                    {p.address2 ? `, ${p.address2}` : ''}, {p.town} {p.postcode}
                  </span>
                  <span className="cx-num">
                    {p.phone} · {p.email}
                  </span>
                  <span className="cx-num">GPhC {p.gphcNumber}</span>
                </address>
              ) : (
                <p className="cx-set__help">Loading your pharmacy details.</p>
              )}
              <p className="cx-set__help">
                Edited in{' '}
                <Link to="/pm/settings/pharmacy-details" className="cx-link">
                  Pharmacy details
                </Link>
                .
              </p>
            </Block>
          </>
        );
      }}
    </Frame>
  );
}
