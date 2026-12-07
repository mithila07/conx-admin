import type { ComponentProps } from 'react';
import type { Tone } from '../../types/contract';

type BadgeIcon = ComponentProps<'s-badge'>['icon'];

/**
 * Status with an icon and a label, never colour alone.
 * Uses Polaris status tones. The primary violet is never a status colour.
 */
const POLARIS_TONE: Record<Tone, 'success' | 'warning' | 'critical' | 'info' | 'neutral'> = {
  success: 'success',
  warning: 'warning',
  critical: 'critical',
  info: 'info',
  neutral: 'neutral',
};

const ICON: Record<Tone, BadgeIcon> = {
  success: 'check-circle',
  warning: 'alert-triangle',
  critical: 'alert-diamond',
  info: 'info',
  neutral: 'circle-dashed',
};

type Props = {
  tone: Tone;
  label: string;
  size?: 'base' | 'large';
};

export function StatusBadge({ tone, label, size = 'base' }: Props) {
  return (
    <s-badge tone={POLARIS_TONE[tone]} icon={ICON[tone]} size={size}>
      {label}
    </s-badge>
  );
}
