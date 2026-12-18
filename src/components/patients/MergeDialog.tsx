import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Modal } from '../astryx/Modal';
import type { PatientRow } from '../../types/contract';
import { fmtDate, fmtMobile, fmtMoney, fmtNhs, fmtPostcode } from '../../lib/patients';
import { Icon } from '../ui/Icon';

export type MergeStep = 'compare' | 'confirm' | 'merging' | 'done';
type FieldKey = 'name' | 'mobile' | 'email' | 'postcode';
export type MergeChoice = { keepId: string; values: Partial<Record<FieldKey, string | null>> };

const FIELDS: { key: FieldKey | 'dob' | 'nhsNumber'; label: string; show: (r: PatientRow) => string }[] = [
  { key: 'name', label: 'Name', show: (r) => r.name },
  { key: 'dob', label: 'Date of birth', show: (r) => fmtDate(r.dob) },
  { key: 'mobile', label: 'Mobile', show: (r) => (r.mobile ? fmtMobile(r.mobile) : 'None') },
  { key: 'email', label: 'Email', show: (r) => r.email ?? 'None' },
  { key: 'postcode', label: 'Postcode', show: (r) => fmtPostcode(r.postcode) },
  { key: 'nhsNumber', label: 'NHS number', show: (r) => (r.nhsNumber ? fmtNhs(r.nhsNumber) : 'None') },
];
const PICKABLE: FieldKey[] = ['name', 'mobile', 'email', 'postcode'];

type BodyProps = {
  a: PatientRow;
  b: PatientRow;
  step: MergeStep;
  keepId: string;
  onKeep: (id: string) => void;
  picks: Partial<Record<FieldKey, string>>; // field → id of the record whose value is kept
  onPick: (key: FieldKey, id: string) => void;
};

/** The dialog's content, on its own so the review screen can show every step. */
export function MergeBody({ a, b, step, keepId, onKeep, picks, onPick }: BodyProps) {
  const kept = keepId === a.id ? a : b;
  const gone = keepId === a.id ? b : a;

  if (step === 'merging') {
    return (
      <div className="cx-merge__status" role="status">
        <Spinner size="md" aria-label="Merging" />
        <p>Merging the two records…</p>
      </div>
    );
  }
  if (step === 'done') {
    return (
      <div className="cx-merge__status" role="status">
        <span className="cx-merge__tick" aria-hidden="true">
          <Icon name="check" size={18} />
        </span>
        <p>
          <strong>Merged.</strong> #{gone.id} now opens #{kept.id} {kept.name}.
        </p>
      </div>
    );
  }
  if (step === 'confirm') {
    return (
      <div className="cx-merge__confirm">
        <p>
          <strong>
            #{gone.id} {gone.name}
          </strong>{' '}
          will be merged into{' '}
          <strong>
            #{kept.id} {kept.name}
          </strong>
          .
        </p>
        <ul>
          <li>
            {gone.visits} {gone.visits === 1 ? 'visit' : 'visits'}, orders and payments ({fmtMoney(gone.lifetimeSpendGbp)}) move to #{kept.id}.
          </li>
          <li>
            #{gone.id} is removed. Anyone opening it is taken to #{kept.id}.
          </li>
          <li>The merge is written to the activity log.</li>
        </ul>
        <p className="cx-merge__warn">
          <Icon name="triangle-warning" size={14} /> This can't be undone.
        </p>
      </div>
    );
  }

  return (
    <table className="cx-merge">
      <caption className="cx-visually-hidden">Compare the two records and choose which values to keep</caption>
      <thead>
        <tr>
          <th scope="col">
            <span className="cx-visually-hidden">Field</span>
          </th>
          {[a, b].map((r) => (
            <th key={r.id} scope="col">
              <label className="cx-merge__keep">
                <input type="radio" name="cx-merge-keep" checked={keepId === r.id} onChange={() => onKeep(r.id)} />
                <span>
                  <strong>Keep #{r.id}</strong>
                  <span className="cx-merge__sub">
                    {r.visits} {r.visits === 1 ? 'visit' : 'visits'} · {fmtMoney(r.lifetimeSpendGbp)} spent
                  </span>
                </span>
              </label>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {FIELDS.map((f) => {
          const same = f.show(a) === f.show(b);
          const pickable = !same && (PICKABLE as string[]).includes(f.key);
          const picked = picks[f.key as FieldKey] ?? keepId;
          return (
            <tr key={f.key} className={same ? 'is-same' : ''}>
              <th scope="row">{f.label}</th>
              {same ? (
                <td colSpan={2}>
                  {f.show(a)} <span className="cx-merge__same">Same on both</span>
                </td>
              ) : (
                [a, b].map((r) => (
                  <td key={r.id}>
                    {pickable ? (
                      <label className="cx-merge__pick">
                        <input type="radio" name={`cx-merge-${f.key}`} checked={picked === r.id} onChange={() => onPick(f.key as FieldKey, r.id)} />
                        {f.show(r)}
                      </label>
                    ) : (
                      f.show(r)
                    )}
                  </td>
                ))
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

type Props = { open: boolean; a: PatientRow; b: PatientRow; onMerge: (choice: MergeChoice, removedId: string) => void; onClose: () => void };

/** Side-by-side compare, pick the values to keep, confirm, merge. On the shared Astryx Modal. */
export function MergeDialog({ open, a, b, onMerge, onClose }: Props) {
  const [step, setStep] = useState<MergeStep>('compare');
  const [keepId, setKeepId] = useState(a.visits >= b.visits ? a.id : b.id);
  const [picks, setPicks] = useState<Partial<Record<FieldKey, string>>>({});

  useEffect(() => {
    if (open) {
      setStep('compare');
      setPicks({});
      setKeepId(a.visits >= b.visits ? a.id : b.id);
    }
  }, [open, a.id, b.id, a.visits, b.visits]);

  const confirm = () => {
    setStep('merging');
    const values: MergeChoice['values'] = {};
    for (const k of PICKABLE) {
      const from = (picks[k] ?? keepId) === a.id ? a : b;
      values[k] = from[k];
    }
    setTimeout(() => {
      setStep('done');
      onMerge({ keepId, values }, keepId === a.id ? b.id : a.id);
    }, 900);
  };

  const footer =
    step === 'compare' ? (
      <>
        <Button label="Cancel" variant="secondary" onClick={onClose} />
        <Button label="Continue" variant="primary" onClick={() => setStep('confirm')} />
      </>
    ) : step === 'confirm' ? (
      <>
        <Button label="Back" variant="secondary" onClick={() => setStep('compare')} />
        <Button label="Merge records" variant="destructive" onClick={confirm} />
      </>
    ) : step === 'done' ? (
      <Button label="Done" variant="primary" onClick={onClose} />
    ) : undefined;

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      width={720}
      isLocked={step === 'merging'}
      title={step === 'confirm' ? 'Merge these records?' : step === 'done' ? 'Records merged' : 'Check if it’s the same person'}
      footer={footer}
    >
      <MergeBody a={a} b={b} step={step} keepId={keepId} onKeep={setKeepId} picks={picks} onPick={(k, v) => setPicks((p) => ({ ...p, [k]: v }))} />
    </Modal>
  );
}
