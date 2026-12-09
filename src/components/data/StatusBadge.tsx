import { Badge } from '@astryxdesign/core/Badge';
import type { Tone } from '../../types/contract';
import { Icon } from '../ui/Icon';

/**
 * Status with an icon and a label, never colour alone.
 * Status tones only. The primary violet is never a status colour.
 */
const VARIANT: Record<Tone, 'success' | 'warning' | 'error' | 'info' | 'neutral'> = {
  success: 'success',
  warning: 'warning',
  critical: 'error',
  info: 'info',
  neutral: 'neutral',
};

const ICON: Record<Tone, string> = {
  success: 'check',
  warning: 'triangle-warning',
  critical: 'diamond-exclamation',
  info: 'info',
  neutral: 'circle-dashed',
};

type Props = {
  tone: Tone;
  label: string;
  /** Kept for callers; Astryx badges have one size. */
  size?: 'base' | 'large';
};

export function StatusBadge({ tone, label }: Props) {
  return <Badge variant={VARIANT[tone]} label={label} icon={<Icon name={ICON[tone]} size={11} />} />;
}
