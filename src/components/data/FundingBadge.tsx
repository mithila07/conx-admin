import { Badge } from '@astryxdesign/core/Badge';
import './fundingbadge.css';

/**
 * NHS or private, so a service's funding reads at a glance. Identity hues (sky, lime), not status
 * colours: green here never means "done".
 */
export function FundingBadge({ funding }: { funding: 'nhs' | 'private' }) {
  return <Badge variant="neutral" label={funding === 'nhs' ? 'NHS' : 'Private'} className={`cx-fund is-${funding}`} />;
}
