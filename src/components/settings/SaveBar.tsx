import { Button } from '@astryxdesign/core/Button';
import { Icon } from '../ui/Icon';

type Props = {
  /** Shown only while there is something to save. */
  show: boolean;
  saving?: boolean;
  /** Errors found when Save was pressed. The bar then says how many to fix. */
  errors?: number;
  onSave: () => void;
  onDiscard: () => void;
};

/**
 * The one save bar for a settings page. It appears at the foot of the page on the first change.
 * While saving, the fields stay editable and only the buttons wait.
 */
export function SaveBar({ show, saving = false, errors = 0, onSave, onDiscard }: Props) {
  if (!show) return null;
  return (
    <div className={`cx-savebar ${errors > 0 ? 'has-errors' : ''}`} role="region" aria-label="Unsaved changes">
      <p className="cx-savebar__text" role="status">
        <Icon name={errors > 0 ? 'triangle-warning' : 'pencil'} size={14} />
        {saving ? 'Saving' : errors > 0 ? `Fix ${errors} ${errors === 1 ? 'error' : 'errors'} to save` : 'Unsaved changes'}
      </p>
      <div className="cx-savebar__actions">
        <Button label="Discard" variant="secondary" onClick={onDiscard} isDisabled={saving} />
        <Button label="Save" variant="primary" onClick={onSave} isLoading={saving} />
      </div>
    </div>
  );
}
