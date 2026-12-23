import { useMemo } from 'react';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { errorStatus } from '../../../components/astryx/status';
import { Banner } from '@astryxdesign/core/Banner';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import { useNavigate } from 'react-router-dom';
import { Typeahead, createStaticSource } from '@astryxdesign/core/Typeahead';
import type { SearchableItem } from '@astryxdesign/core/Typeahead';
import { DMD, type DmdPack } from '../../../lib/dmd';
import { Icon } from '../../../components/ui/Icon';
import type { ConsultationPrices, DocumentFees, MarkupBand, MedicinePricing, OwnMedicinePrice } from '../../../types/contract';
import { EmptyView } from '../../../components/ui/States';
import { money, num, ticked, useSetting } from '../../../lib/settings';
import { Averages, Block, Frame, type PageProps } from './frame';


/* ---------------- Consultation prices ---------------- */

export function ConsultationPricesPage({ def, branchId }: PageProps) {
  const s = useSetting<ConsultationPrices>(def.id, branchId);
  const navigate = useNavigate();
  const v = s.value;
  const lowest = v ? Math.min(...v.rows.map((r) => r.priceGbp).filter((p) => p > 0)) : 0;
  const depositError = v && v.deposit.on ? (!(v.deposit.amountGbp > 0) ? 'Enter a deposit above £0.' : v.deposit.amountGbp > lowest ? `The deposit is more than your cheapest service (${money(lowest)}).` : null) : null;
  const errors = v ? v.rows.filter((r) => !(r.priceGbp > 0)).length + (depositError ? 1 : 0) : 0;

  return (
    <Frame def={def} s={s} errors={errors}>
      {(v, { empty }) => {
        const rows = empty ? [] : v.rows;
        const was = (id: string) => s.saved?.rows.find((r) => r.id === id)?.priceGbp;
        const example = rows[0];
        return (
          <>
            <div className="cx-set__card is-flush">
              <div className="cx-set__toolbar">
                <p className="cx-set__help">Your private services. NHS services are paid by the NHS at the fee shown, so they have no price to set.</p>
              </div>
              {rows.length === 0 ? (
                <EmptyView compact icon="tags" title="No private services yet" body="Switch a private service on in Services and its price shows here." action={<Button label="Open Services" variant="secondary" onClick={() => navigate('/pm/settings/services')} />} />
              ) : (
                <Table verticalAlign="middle">
                  <TableHeader>
<TableRow isHeaderRow>
                    <TableHeaderCell scope="col">Service</TableHeaderCell>
                    <TableHeaderCell scope="col">Your price</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">What patients pay</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">Group average</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">National average</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">NHS fee</TableHeaderCell>
                  </TableRow>
</TableHeader>
                  <TableBody>
                    {rows.map((r) => {
                      const before = was(r.id);
                      const changed = before !== undefined && before !== r.priceGbp && r.priceGbp > 0;
                      return (
                        <TableRow key={r.id}>
                          <TableCell>
                            <span className="cx-set__strong">{r.service}</span>
                          </TableCell>
                          <TableCell>
                            <span className="cx-set__cellfield is-money" data-invalid={r.priceGbp > 0 ? undefined : ''}>
                              <MoneyInput label={`Price for ${r.service}`} isLabelHidden min={0} value={Number.isNaN(r.priceGbp) ? null : r.priceGbp} error={r.priceGbp > 0 ? undefined : 'Enter a price above £0.'} onChange={(e) => s.set((x) => ({ ...x, rows: x.rows.map((y) => (y.id === r.id ? { ...y, priceGbp: num(e) } : y)) }))} />
                            </span>
                          </TableCell>
                          <TableCell className="cx-table__num">
                            <span className="cx-num">
                              {r.priceGbp > 0 ? money(r.priceGbp) : '—'}
                              {changed && <span className="cx-set__was"> was {money(before)}</span>}
                            </span>
                          </TableCell>
                          <TableCell className="cx-table__num">
                            <span className="cx-num">{money(r.groupAverageGbp)}</span>
                          </TableCell>
                          <TableCell className="cx-table__num">
                            <span className="cx-num">{money(r.nationalAverageGbp)}</span>
                          </TableCell>
                          <TableCell className="cx-table__num">
                            <span className="cx-num">{r.nhsFeeGbp === null ? <span className="cx-set__muted">None</span> : money(r.nhsFeeGbp)}</span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
              <p className="cx-set__tablenote">Averages are for the last 3 months. The group is the pharmacies on your account; national is every pharmacy on ConX. The NHS fee is what the NHS pays for the same service.</p>
            </div>

            <Block heading="Deposit" help="Money taken when a patient books online. The rest is paid at the pharmacy.">
              <Switch label="Take a deposit when patients book online" value={v.deposit.on} onChange={(e) => s.set((x) => ({ ...x, deposit: { ...x.deposit, on: ticked(e) } }))} />
              {v.deposit.on && (
                <>
                  <div className="cx-set__narrow" data-invalid={depositError ? '' : undefined}>
                    <MoneyInput label="Deposit amount" min={0} value={Number.isNaN(v.deposit.amountGbp) ? null : v.deposit.amountGbp} error={depositError ?? undefined} onChange={(e) => s.set((x) => ({ ...x, deposit: { ...x.deposit, amountGbp: num(e) } }))} />
                  </div>
                  {example && !depositError && example.priceGbp > 0 && (
                    <p className="cx-set__example cx-num">
                      A patient booking {example.service} online pays {money(v.deposit.amountGbp)} now and {money(example.priceGbp - v.deposit.amountGbp)} at the pharmacy.
                    </p>
                  )}
                </>
              )}
              {!v.deposit.on && example && <p className="cx-set__example cx-num">A patient booking {example.service} online pays the full {money(example.priceGbp)} when they book.</p>}
            </Block>
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Medicine pricing ---------------- */

const bandName = (b: MarkupBand) => (b.toGbp === null ? `Over ${money(b.fromGbp)}` : b.fromGbp === 0 ? `Under ${money(b.toGbp)}` : `${money(b.fromGbp)} to ${money(b.toGbp)}`);
const bandWords = (b: MarkupBand) => (b.toGbp === null ? `over £${b.fromGbp}` : b.fromGbp === 0 ? `under £${b.toGbp}` : `between £${b.fromGbp} and £${b.toGbp}`);
/** A cost inside the band, to show the price a patient pays. */
const sampleCost = (b: MarkupBand) => (b.toGbp === null ? Math.round(b.fromGbp * 1.6) : b.fromGbp === 0 ? Math.round(b.toGbp * 0.8) : Math.round((b.fromGbp + b.toGbp) / 2));
const sells = (cost: number, pct: number, min: number) => Math.max(cost * (1 + pct / 100), min || 0);
/** What the markup bands and minimum price make of a cost. */
const byMarkup = (v: MedicinePricing, cost: number) => {
  const b = v.bands.find((x) => cost >= x.fromGbp && (x.toGbp === null || cost < x.toGbp)) ?? v.bands[v.bands.length - 1];
  return Math.round(sells(cost, b && b.markupPct >= 0 ? b.markupPct : 0, v.minimumGbp) * 100) / 100;
};
type PackItem = SearchableItem<DmdPack>;

/** Own prices for chosen dm+d packs: search the list, see the Drug Tariff price, set a price. */
function OwnPrices({ v, set, readOnly }: { v: MedicinePricing; set: (fn: (x: MedicinePricing) => MedicinePricing) => void; readOnly: boolean }) {
  const own = v.own ?? [];
  const source = useMemo(() => {
    const taken = new Set(own.map((o) => o.dmdId));
    return createStaticSource<PackItem>(
      DMD.filter((d) => !taken.has(d.id)).map((d) => ({ id: d.id, label: `${d.name}, ${d.pack}`, auxiliaryData: d })),
      { keywords: (i) => [i.auxiliaryData!.name, i.id] },
    );
  }, [own]);
  const setOwn = (fn: (o: OwnMedicinePrice[]) => OwnMedicinePrice[]) => set((x) => ({ ...x, own: fn(x.own ?? []) }));
  const add = (item: PackItem | null) => {
    const d = item?.auxiliaryData;
    if (!d) return;
    setOwn((o) => [...o, { dmdId: d.id, name: d.name, pack: d.pack, tariffGbp: d.tariffGbp, priceGbp: byMarkup(v, d.tariffGbp) }]);
  };

  return (
    <Block heading="Your own prices" help="For these medicines patients pay the price you set here, not the markup.">
      {!readOnly && (
        <div className="cx-medprice__add">
          <Typeahead<PackItem>
            label="Add a medicine"
            description="Search the dm+d by name or code. The Drug Tariff price shows beside each pack."
            placeholder="Type a medicine name"
            searchSource={source}
            value={null}
            onChange={add}
            minQueryLength={2}
            maxMenuItems={8}
            emptySearchText="No pack in the dm+d matches that."
            startIcon={<Icon name="search" size={14} />}
            renderItem={(i) => (
              <span className="cx-medprice__opt">
                <span>
                  {i.auxiliaryData!.name}
                  <span className="cx-set__sub">{i.auxiliaryData!.pack}</span>
                </span>
                <span className="cx-num cx-set__muted">Drug Tariff {money(i.auxiliaryData!.tariffGbp)}</span>
              </span>
            )}
          />
        </div>
      )}
      {own.length === 0 ? (
        <p className="cx-set__help">No own prices yet. Every medicine follows the markup above.</p>
      ) : (
        <Table verticalAlign="middle">
          <TableHeader>
            <TableRow isHeaderRow>
              <TableHeaderCell scope="col">Medicine</TableHeaderCell>
              <TableHeaderCell scope="col" className="cx-table__num">Drug Tariff</TableHeaderCell>
              <TableHeaderCell scope="col" className="cx-table__num">With your markup</TableHeaderCell>
              <TableHeaderCell scope="col">Your price</TableHeaderCell>
              <TableHeaderCell scope="col">
                <span className="cx-visually-hidden">Remove</span>
              </TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {own.map((o) => {
              const ok = o.priceGbp > 0;
              const below = ok && o.priceGbp < o.tariffGbp;
              return (
                <TableRow key={o.dmdId}>
                  <TableCell>
                    <span className="cx-set__strong">{o.name}</span>
                    <span className="cx-set__sub">
                      {o.pack}. dm+d {o.dmdId}
                    </span>
                  </TableCell>
                  <TableCell className="cx-table__num">
                    <span className="cx-num">{money(o.tariffGbp)}</span>
                  </TableCell>
                  <TableCell className="cx-table__num">
                    <span className="cx-num">{money(byMarkup(v, o.tariffGbp))}</span>
                  </TableCell>
                  <TableCell>
                    <span className="cx-set__cellfield is-money" data-invalid={ok ? undefined : ''}>
                      <MoneyInput
                        label={`Your price for ${o.name}, ${o.pack}`}
                        isLabelHidden
                        min={0}
                        isDisabled={readOnly}
                        value={Number.isNaN(o.priceGbp) ? null : o.priceGbp}
                        error={ok ? undefined : 'Enter a price above £0.'}
                        onChange={(e) => setOwn((xs) => xs.map((y) => (y.dmdId === o.dmdId ? { ...y, priceGbp: num(e) } : y)))}
                      />
                    </span>
                    {below && <span className="cx-set__sub">Below the Drug Tariff price.</span>}
                  </TableCell>
                  <TableCell className="cx-table__num">
                    {!readOnly && <Button label={`Remove ${o.name}`} isIconOnly variant="ghost" size="sm" icon={<Icon name="trash" size={14} />} onClick={() => setOwn((xs) => xs.filter((y) => y.dmdId !== o.dmdId))} />}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Block>
  );
}

export function MedicinePricingPage({ def, branchId }: PageProps) {
  const s = useSetting<MedicinePricing>(def.id, branchId);
  const v = s.value;
  const errors = v ? v.bands.filter((b) => !(b.markupPct >= 0)).length + (v.minimumGbp >= 0 ? 0 : 1) + (v.own ?? []).filter((o) => !(o.priceGbp > 0)).length : 0;

  return (
    <Frame def={def} s={s} errors={errors}>
      {(v, { readOnly }) => {
        const odd = v.bands.map((b, i) => (i > 0 && b.markupPct > v.bands[i - 1].markupPct ? [b, v.bands[i - 1]] : null)).filter(Boolean) as [MarkupBand, MarkupBand][];
        return (
          <>
            {odd.map(([hi, lo]) => (
              <Banner status="warning" title="Check this markup" key={hi.fromGbp} description={`Medicines ${bandWords(hi)} are marked up more than those ${bandWords(lo)} (${hi.markupPct}% against ${lo.markupPct}%). Check this is intended.`} />
            ))}

            <div className="cx-set__card is-flush">
              <div className="cx-set__toolbar">
                <p className="cx-set__help">The markup is added to what the medicine costs you. The cost decides which band applies.</p>
              </div>
              <Table verticalAlign="top">
                <TableHeader>
<TableRow isHeaderRow>
                  <TableHeaderCell scope="col">Cost to you</TableHeaderCell>
                  <TableHeaderCell scope="col">Markup</TableHeaderCell>
                  <TableHeaderCell scope="col">What a patient pays</TableHeaderCell>
                </TableRow>
</TableHeader>
                <TableBody>
                  {v.bands.map((b, i) => {
                    const cost = sampleCost(b);
                    const ok = b.markupPct >= 0;
                    return (
                      <TableRow key={b.fromGbp}>
                        <TableCell>
                          <span className="cx-set__strong cx-num">{bandName(b)}</span>
                        </TableCell>
                        <TableCell>
                          <span className="cx-set__cellfield is-money" data-invalid={ok ? undefined : ''}>
                            <NumberInput label={`Markup for medicines costing ${bandWords(b)}`} isLabelHidden min={0} max={1000} units="%" value={Number.isNaN(b.markupPct) ? null : b.markupPct} status={errorStatus(ok ? undefined : 'Enter 0 or more.')} onChange={(e) => s.set((x) => ({ ...x, bands: x.bands.map((y, j) => (j === i ? { ...y, markupPct: num(e) } : y)) }))} />
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="cx-num">{ok ? `A ${money(cost)} medicine sells for ${money(sells(cost, b.markupPct, v.minimumGbp))}` : '—'}</span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <Block heading="Minimum price" help="No medicine sells for less than this, whatever the markup works out as.">
              <div className="cx-set__narrow" data-invalid={v.minimumGbp >= 0 ? undefined : ''}>
                <MoneyInput label="Minimum price" min={0} value={Number.isNaN(v.minimumGbp) ? null : v.minimumGbp} error={v.minimumGbp >= 0 ? undefined : 'Enter £0 or more.'} onChange={(e) => s.set((x) => ({ ...x, minimumGbp: num(e) }))} />
              </div>
              {v.minimumGbp >= 0 && v.bands[0]?.markupPct >= 0 && (
                <p className="cx-set__example cx-num">
                  A {money(0.5)} medicine works out at {money(0.5 * (1 + v.bands[0].markupPct / 100))} with the markup, so it sells for {money(sells(0.5, v.bands[0].markupPct, v.minimumGbp))}.
                </p>
              )}
            </Block>

            <OwnPrices v={v} set={s.set} readOnly={readOnly} />
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Document fees ---------------- */

export function DocumentFeesPage({ def, branchId }: PageProps) {
  const s = useSetting<DocumentFees>(def.id, branchId);
  const errors = s.value ? s.value.rows.filter((r) => !(r.feeGbp >= 0)).length : 0;
  return (
    <Frame def={def} s={s} errors={errors}>
      {(v, { readOnly }) => (
        <Block heading="Fees" help="Charged when a clinician issues the document after a private consultation.">
          {v.rows.map((r) => (
            <div key={r.id} className="cx-set__feerow">
              <div className="cx-set__narrow">
                <MoneyInput label={r.label} min={0} isDisabled={readOnly} value={Number.isNaN(r.feeGbp) ? null : r.feeGbp} error={r.feeGbp >= 0 ? undefined : 'Enter £0 or more.'} onChange={(e) => s.set((x) => ({ ...x, rows: x.rows.map((y) => (y.id === r.id ? { ...y, feeGbp: num(e) } : y)) }))} />
              </div>
              <Averages group={money(r.groupAverageGbp)} national={money(r.nationalAverageGbp)} />
            </div>
          ))}
          <p className="cx-set__help">Averages are for the last 3 months. The group is the pharmacies on your account; national is every pharmacy on ConX.</p>
        </Block>
      )}
    </Frame>
  );
}
