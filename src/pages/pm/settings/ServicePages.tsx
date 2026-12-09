import { FileInput } from '@astryxdesign/core/FileInput';
import { Thumbnail } from '@astryxdesign/core/Thumbnail';
import { SearchInput } from '../../../components/astryx/SearchInput';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Banner } from '@astryxdesign/core/Banner';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import { errorStatus } from '../../../components/astryx/status';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { ServiceSetting, ShopProduct, ShopProducts } from '../../../types/contract';
import { Icon } from '../../../components/ui/Icon';
import { Basis } from '../../../components/ui/Money';
import { EmptyView } from '../../../components/ui/States';
import { money, num, text, ticked, useSetting } from '../../../lib/settings';
import { Block, Dialog, Frame, Views, type PageProps } from './frame';
import { Selector } from '@astryxdesign/core/Selector';

/* ---------------- Services ---------------- */

const JOURNEY = { 'signup-pds': 'Sign up, with an NHS records check', questionnaire: 'Questionnaire', book: 'Book appointment' } as const;

const missing = (r: ServiceSetting['readiness']) => [!r.pgdSigned && 'PGD not signed', !r.teamTrained && 'Team not trained', !r.priceSet && 'No price set'].filter(Boolean) as string[];
const isReady = (x: ServiceSetting) => missing(x.readiness).length === 0;
const who = (x: ServiceSetting) => {
  const age = x.ageMax >= 120 ? (x.ageMin <= 1 ? 'All ages' : `${x.ageMin} and over`) : `${x.ageMin} to ${x.ageMax}`;
  return x.sex === 'any' ? age : `${x.sex === 'female' ? 'Women' : 'Men'}, ${age.toLowerCase()}`;
};
const FIX: Record<string, string> = {
  'PGD not signed': 'Sign the PGD for this service in iLM.',
  'Team not trained': 'At least one team member must finish the training in iLM.',
  'No price set': 'Set a price in Consultation prices.',
};

export function ServicesPage({ def, branchId }: PageProps) {
  const s = useSetting<ServiceSetting[]>(def.id, branchId);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [view, setView] = useState('all');
  const [open, setOpen] = useState<string | null>(null);
  const [off, setOff] = useState<ServiceSetting | null>(null);

  return (
    <Frame def={def} s={s}>
      {(list, { empty }) => {
        const all = empty ? [] : list;
        const cats = [...new Set(all.map((x) => x.category))];
        const inView = (x: ServiceSetting, v: string) => (v === 'on' ? x.on : v === 'off' ? !x.on && isReady(x) : v === 'not-ready' ? !isReady(x) : true);
        const found = all.filter((x) => (!cat || x.category === cat) && x.name.toLowerCase().includes(q.trim().toLowerCase()));
        const rows = found.filter((x) => inView(x, view));
        const detail = all.find((x) => x.id === open) ?? null;
        const turn = (id: string, on: boolean) => s.set((xs) => xs.map((x) => (x.id === id ? { ...x, on } : x)));

        return (
          <>
            <div className="cx-set__card is-flush">
              <div className="cx-set__toolbar is-stack">
                <div className="cx-set__filters">
                  <SearchInput label="Search services" placeholder="Search services" value={q} onChange={setQ} />
                  <Selector label="Category" isLabelHidden value={cat} onChange={setCat} options={[{ value: '', label: 'All categories' }, ...cats.map((c) => ({ value: c, label: c }))]} />
                </div>
                <Views
                  label="Show services"
                  current={view}
                  onChange={setView}
                  items={[
                    { id: 'all', label: 'All', count: found.length },
                    { id: 'on', label: 'On', count: found.filter((x) => inView(x, 'on')).length },
                    { id: 'off', label: 'Off', count: found.filter((x) => inView(x, 'off')).length },
                    { id: 'not-ready', label: 'Not ready', count: found.filter((x) => inView(x, 'not-ready')).length },
                  ]}
                />
              </div>

              {rows.length === 0 ? (
                <EmptyView
                  compact
                  icon={all.length ? 'search' : 'stethoscope'}
                  title={all.length ? 'No services match' : 'No services yet'}
                  body={all.length ? 'Try a different name, or clear the category and view.' : 'Healthya adds the services you can offer when your account is set up.'}
                  action={
                    all.length ? (
                      <Button label="Clear search and filters" variant="secondary" onClick={() => {
                          setQ('');
                          setCat('');
                          setView('all');
                        }} />
                    ) : undefined
                  }
                />
              ) : (
                <Table verticalAlign="top">
                  <TableHeader>
<TableRow isHeaderRow>
                    <TableHeaderCell scope="col">Service</TableHeaderCell>
                    <TableHeaderCell scope="col">Paid by</TableHeaderCell>
                    <TableHeaderCell scope="col">Who can book</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">Price</TableHeaderCell>
                    <TableHeaderCell scope="col">Readiness</TableHeaderCell>
                    <TableHeaderCell scope="col">On or off</TableHeaderCell>
                  </TableRow>
</TableHeader>
                  <TableBody>
                    {rows.map((x) => {
                      const gaps = missing(x.readiness);
                      return (
                        <TableRow key={x.id}>
                          <TableCell>
                            <button type="button" className="cx-link cx-set__strong" onClick={() => setOpen(x.id)}>
                              {x.name}
                            </button>
                            <span className="cx-set__sub">{x.category}</span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="neutral" label={`${x.funding === 'nhs' ? 'NHS' : 'Private'}`} />
                          </TableCell>
                          <TableCell>{who(x)}</TableCell>
                          <TableCell>
                            <span className="cx-num">{x.funding === 'nhs' ? <span className="cx-set__muted">NHS fee</span> : x.priceGbp === null ? <span className="cx-set__muted">Not set</span> : money(x.priceGbp)}</span>
                          </TableCell>
                          <TableCell>
                            {gaps.length === 0 ? (
                              <Badge variant="success" label="Ready" icon={<Icon name="check" size={12} />} />
                            ) : (
                              <Basis basis={`Can't be switched on yet. ${gaps.map((g) => FIX[g]).join(' ')}`} label={`${x.name} is not ready: ${gaps.join(', ')}. Why`}>
                                <Badge variant="warning" label={`${gaps.join(' · ')}`} icon={<Icon name="triangle-warning" size={12} />} />
                              </Basis>
                            )}
                          </TableCell>
                          <TableCell>
                            <Switch label={x.on ? 'On' : 'Off'} aria-label={`${x.name}: on${gaps.length ? `. Can't be switched on yet: ${gaps.join(', ')}` : ''}`} value={x.on} isDisabled={gaps.length > 0 && !x.on} onChange={(e) => {
                                const on = ticked(e);
                                if (!on && x.upcomingBookings > 0) {
                                  // Ask first; the switch is controlled, so it stays on until they confirm
                                  setOff(x);
                                } else turn(x.id, on);
                              }} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </div>

            <Dialog open={detail !== null} onClose={() => setOpen(null)} heading={detail?.name ?? 'Service'} size="large" footer={
<>
<Button label="Close" variant="primary" onClick={() => setOpen(null)} />
</>
}>
              {detail && (
                <div className="cx-set__form">
                  <p className="cx-set__dialogtext">{detail.description}</p>
                  <dl className="cx-set__preview">
                    <div>
                      <dt>Paid by</dt>
                      <dd>{detail.funding === 'nhs' ? 'The NHS. Free to the patient.' : 'The patient.'}</dd>
                    </div>
                    <div>
                      <dt>Who can book</dt>
                      <dd>{who(detail)}</dd>
                    </div>
                    <div>
                      <dt>Price</dt>
                      <dd className="cx-num">
                        {detail.funding === 'nhs' ? (
                          'Set by the NHS'
                        ) : (
                          <>
                            {detail.priceGbp === null ? 'Not set' : money(detail.priceGbp)}
                            {detail.groupAverageGbp !== null && <span className="cx-set__muted"> · group average {money(detail.groupAverageGbp)}</span>} ·{' '}
                            <Link to="/pm/settings/consultation-prices" className="cx-link">
                              Change in Consultation prices
                            </Link>
                          </>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Ready to switch on</dt>
                      <dd>
                        {missing(detail.readiness).length === 0 ? (
                          <Badge variant="success" label="Ready" icon={<Icon name="check" size={12} />} />
                        ) : (
                          <ul className="cx-set__list">
                            {missing(detail.readiness).map((g) => (
                              <li key={g}>
                                <strong>{g}.</strong> {FIX[g]}
                              </li>
                            ))}
                          </ul>
                        )}
                      </dd>
                    </div>
                    {detail.similarBranchesWeekly !== null && (
                      <div>
                        <dt>Similar branches</dt>
                        <dd className="cx-num">Deliver about {detail.similarBranchesWeekly} a week, on average, over the last 12 weeks.</dd>
                      </div>
                    )}
                  </dl>
                  <div>
                    <p className="cx-set__strong">Booking journey</p>
                    <ol className="cx-set__steps">
                      {detail.journey.map((j) => (
                        <li key={j}>{JOURNEY[j]}</li>
                      ))}
                    </ol>
                    <p className="cx-set__help">Healthya sets the journey for each service. It can't be changed here.</p>
                  </div>
                </div>
              )}
            </Dialog>

            <Dialog open={off !== null} onClose={() => setOff(null)} heading={`Switch off ${off?.name ?? ''}?`} footer={
<>
<Button label="Keep it on" variant="secondary" onClick={() => setOff(null)} />
<Button label="Switch off" variant="destructive" onClick={() => {
                  if (off) turn(off.id, false);
                  setOff(null);
                }} />
</>
}>
              <p className="cx-set__dialogtext">
                Patients won't be able to book it. <span className="cx-num">{off?.upcomingBookings}</span> booked {off?.upcomingBookings === 1 ? 'appointment stays' : 'appointments stay'} in your calendar: see or cancel them in
                Appointments. Nothing changes until you save.
              </p>
            </Dialog>
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Shop products ---------------- */

type ProductDraft = { name: string; category: string; price: number; doses: string; published: boolean; image: string | null };

function ProductForm({ product, onSave, onCancel }: { product: ShopProduct | null; onSave: (p: ProductDraft) => void; onCancel: () => void }) {
  const [d, setD] = useState<ProductDraft>(
    product ? { name: product.name, category: product.category, price: product.priceGbp, doses: product.doses, published: product.published, image: null } : { name: '', category: '', price: NaN, doses: '', published: false, image: null },
  );
  const [tried, setTried] = useState(false);
  const err = { name: d.name.trim() ? undefined : 'Enter the product name.', category: d.category.trim() ? undefined : 'Enter a category.', price: d.price > 0 ? undefined : 'Enter a price above £0.' };
  const bad = Object.values(err).some(Boolean);

  return (
    <div className="cx-set__body">
      <button type="button" className="cx-link" onClick={onCancel}>
        <Icon name="angle-small-left" size={14} /> Back to shop products
      </button>
      <Block heading={product ? `Edit ${product.name}` : 'Add product'} help="What patients see in your online shop.">
        <div className="cx-set__grid">
          <TextInput label="Product name" description="Include the strength and pack size." value={d.name} status={errorStatus(tried ? err.name : undefined)} onChange={(e) => setD((x) => ({ ...x, name: text(e) }))} />
          <TextInput label="Category" value={d.category} status={errorStatus(tried ? err.category : undefined)} onChange={(e) => setD((x) => ({ ...x, category: text(e) }))} />
          <MoneyInput label="Price" value={Number.isNaN(d.price) ? null : d.price} min={0} error={tried ? err.price : undefined} onChange={(e) => setD((x) => ({ ...x, price: num(e) }))} />
          <TextInput label="Doses and pack sizes" description="For example: 2 pack sizes." value={d.doses} onChange={(e) => setD((x) => ({ ...x, doses: text(e) }))} />
        </div>
      </Block>
      <Block heading="Images" help="The first image shows in the shop list.">
        {d.image && <p className="cx-set__help">Added: {d.image}</p>}
        <FileInput
          label="Upload images"
          mode="dropzone"
          accept="image/*"
          isMultiple
          value={null}
          onChange={(files) => {
            const f = Array.isArray(files) ? files[0] : files;
            if (f) setD((x) => ({ ...x, image: f.name }));
          }}
        />
      </Block>
      <Block heading="In the shop">
        <Switch label="Published" description={d.published ? 'Patients can see and buy this product.' : 'A draft. Only your team can see it.'} value={d.published} onChange={(e) => setD((x) => ({ ...x, published: ticked(e) }))} />
      </Block>
      <div className="cx-set__formactions">
        <Button label="Cancel" variant="secondary" onClick={onCancel} />
        <Button label={`${product ? 'Save product' : 'Add product'}`} variant="primary" onClick={() => (bad ? setTried(true) : onSave(d))} />
      </div>
    </div>
  );
}

export function ShopProductsPage({ def, branchId }: PageProps) {
  const s = useSetting<ShopProducts>(def.id, branchId);
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState('shop');
  const [del, setDel] = useState<ShopProduct | null>(null);
  const editing = params.get('product');
  const go = (product: string | null) => {
    const next = new URLSearchParams(params);
    if (product) next.set('product', product);
    else next.delete('product');
    setParams(next);
  };

  return (
    <Frame
      def={def}
      s={s}
      actions={
        !editing && view === 'shop' ? (
          <Button label="Add product" variant="primary" icon={<Icon name="plus" size={14} />} onClick={() => go('new')} />
        ) : undefined
      }
    >
      {(v, { empty, toast }) => {
        const shop = empty ? [] : v.shop;
        if (editing) {
          const product = shop.find((p) => p.id === editing) ?? null;
          return (
            <ProductForm
              key={editing}
              product={product}
              onCancel={() => go(null)}
              onSave={(d) => {
                const row = { name: d.name.trim(), category: d.category.trim(), priceGbp: d.price, doses: d.doses.trim() || '1 pack size', published: d.published };
                s.commit((x) => ({ ...x, shop: product ? x.shop.map((p) => (p.id === product.id ? { ...p, ...row } : p)) : [...x.shop, { id: `p${Date.now()}`, ...row }] }), `${product ? 'Changed' : 'Added'} ${row.name}`);
                go(null);
                toast(`${row.name} ${product ? 'saved' : 'added'}`);
              }}
            />
          );
        }
        return (
          <>
            <div className="cx-set__card is-flush">
              <div className="cx-set__toolbar">
                <Views
                  label="Show products"
                  current={view}
                  onChange={setView}
                  items={[
                    { id: 'shop', label: 'Shop', count: shop.length },
                    { id: 'poms', label: 'Private POMs', count: v.poms.length },
                  ]}
                />
                <p className="cx-set__help">{view === 'shop' ? 'Medicines and products sold without a prescription.' : 'Prescription-only medicines supplied after a private consultation.'}</p>
              </div>

              {view === 'shop' ? (
                shop.length === 0 ? (
                  <EmptyView compact icon="shopping-bag" title="No shop products yet" body="Add the medicines and products you want to sell online." action={<Button label="Add product" variant="primary" onClick={() => go('new')} />} />
                ) : (
                  <Table verticalAlign="top">
                    <TableHeader>
<TableRow isHeaderRow>
                      <TableHeaderCell scope="col">Product</TableHeaderCell>
                      <TableHeaderCell scope="col">Category</TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">Price</TableHeaderCell>
                      <TableHeaderCell scope="col">In the shop</TableHeaderCell>
                      <TableHeaderCell scope="col">
                        <span className="cx-visually-hidden">Actions</span>
                      </TableHeaderCell>
                    </TableRow>
</TableHeader>
                    <TableBody>
                      {shop.map((p) => {
                        return (
                          <TableRow key={p.id}>
                            <TableCell>
                              <span className="cx-set__user">
                                <Thumbnail alt="" />
                                <span>
                                  <button type="button" className="cx-link cx-set__strong" onClick={() => go(p.id)}>
                                    {p.name}
                                  </button>
                                  <span className="cx-set__sub">{p.doses}</span>
                                </span>
                              </span>
                            </TableCell>
                            <TableCell>{p.category}</TableCell>
                            <TableCell>
                              <span className="cx-num">{money(p.priceGbp)}</span>
                            </TableCell>
                            <TableCell>{p.published ? <Badge variant="success" label="Published" icon={<Icon name="check" size={12} />} /> : <Badge variant="neutral" label="Draft" />}</TableCell>
                            <TableCell>
                              <MoreMenu label={`More actions for ${p.name}`} variant="ghost" size="sm" items={[
{ label: 'Edit', onClick: () => go(p.id) },
{ label: 'Doses', onClick: () => go(p.id) },
{ label: 'Images', onClick: () => go(p.id) },
{ label: `${p.published ? 'Unpublish' : 'Publish'}`, onClick: () => {
                                    s.commit((x) => ({ ...x, shop: x.shop.map((y) => (y.id === p.id ? { ...y, published: !y.published } : y)) }), `${p.published ? 'Unpublished' : 'Published'} ${p.name}`);
                                    toast(`${p.name} ${p.published ? 'unpublished' : 'published'}`);
                                  } },
{ label: 'Delete', variant: 'destructive', onClick: () => setDel(p) },
]} />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )
              ) : (
                <>
                  <div className="cx-set__inset">
                    <Banner status="info" title="Managed by the Healthya clinical team. You can see what is available, but not change it." />
                  </div>
                  <Table verticalAlign="top">
                    <TableHeader>
<TableRow isHeaderRow>
                      <TableHeaderCell scope="col">Medicine</TableHeaderCell>
                      <TableHeaderCell scope="col">Used for</TableHeaderCell>
                      <TableHeaderCell scope="col">Availability</TableHeaderCell>
                    </TableRow>
</TableHeader>
                    <TableBody>
                      {v.poms.map((m) => (
                        <TableRow key={m.id}>
                          <TableCell>
                            <span className="cx-set__strong">{m.name}</span>
                          </TableCell>
                          <TableCell>{m.category}</TableCell>
                          <TableCell>{m.available ? <Badge variant="success" label="Available" icon={<Icon name="check" size={12} />} /> : <Badge variant="warning" label="Out of stock" icon={<Icon name="triangle-warning" size={12} />} />}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </>
              )}
            </div>

            <Dialog open={del !== null} onClose={() => setDel(null)} heading={`Delete ${del?.name ?? ''}?`} footer={
<>
<Button label="Keep it" variant="secondary" onClick={() => setDel(null)} />
<Button label="Delete product" variant="destructive" onClick={() => {
                  if (del) {
                    s.commit((x) => ({ ...x, shop: x.shop.filter((y) => y.id !== del.id) }), `Deleted ${del.name}`);
                    toast(`${del.name} deleted`);
                  }
                  setDel(null);
                }} />
</>
}>
              <p className="cx-set__dialogtext">It is removed from your shop and can't be brought back. Past orders keep their record of it. To hide it for now, unpublish it.</p>
            </Dialog>
          </>
        );
      }}
    </Frame>
  );
}
