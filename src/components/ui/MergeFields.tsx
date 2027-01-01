import { Token } from '@astryxdesign/core/Token';
import { useRef, type FocusEvent } from 'react';
import { Icon } from './Icon';
import './merge-fields.css';

type Box = HTMLInputElement | HTMLTextAreaElement;

/** Where the cursor was last, so a field goes in there. Before the box has been used, it goes at the end. */
export function useInsertField() {
  const last = useRef<{ key: string; el: Box; at: number; to: number } | null>(null);
  return {
    track: (key: string) => (e: FocusEvent<Box>) => {
      const el = e.currentTarget;
      last.current = { key, el, at: el.selectionStart ?? el.value.length, to: el.selectionEnd ?? el.value.length };
    },
    /** The box to change and its new words. `read` gives a box's words now, and `fallback` is the box used when none has been. */
    insert: (field: string, fallback: string, read: (key: string) => string | undefined) => {
      const pos = last.current?.el.isConnected && read(last.current.key) !== undefined ? last.current : null;
      const key = pos?.key ?? fallback;
      const now = read(key) ?? '';
      const before = now.slice(0, pos?.at ?? now.length);
      const after = now.slice(pos?.to ?? now.length);
      const put = `${before && !/\s$/.test(before) ? ' ' : ''}{{${field}}}${/^[\w{]/.test(after) ? ' ' : ''}`;
      if (pos) {
        const at = before.length + put.length;
        last.current = { ...pos, at, to: at };
        requestAnimationFrame(() => {
          pos.el.focus();
          pos.el.setSelectionRange(at, at);
        });
      }
      return { key, value: before + put + after };
    },
  };
}

/** Details filled in for each patient, shown as they look in the message: {{patient first name}}. Press one to add it. */
export function MergeFields({ fields, onAdd, example }: { fields: readonly string[]; onAdd: (field: string) => void; example?: string }) {
  return (
    <div className="cx-merge" role="group" aria-label="Add a detail to the message">
      <p className="cx-merge__help">Add a detail. {example ?? 'It’s filled in for each patient when the message is sent.'}</p>
      <div className="cx-merge__list">
        {fields.map((f) => <Token key={f} label={`{{${f}}}`} description={`Add ${f} to the message`} icon={<Icon name="plus" size={11} />} onClick={() => onAdd(f)} />)}
      </div>
    </div>
  );
}
