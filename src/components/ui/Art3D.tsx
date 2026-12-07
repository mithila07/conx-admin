import stethoscope from '../../assets/milestones/stethoscope.png';
import shieldCheck from '../../assets/milestones/shield-check.png';
import flame from '../../assets/milestones/flame.png';
import megaphone from '../../assets/milestones/megaphone.png';
import calendarClock from '../../assets/icons3d/calendar-clock.png';
import calendarReturn from '../../assets/icons3d/calendar-return.png';
import clipboard from '../../assets/icons3d/clipboard.png';
import coins from '../../assets/icons3d/coins.png';
import hourglass from '../../assets/icons3d/hourglass.png';
import notepad from '../../assets/icons3d/notepad.png';
import questionnaire from '../../assets/icons3d/questionnaire.png';
import { Icon } from './Icon';
import './art3d.css';

/**
 * Soft 3D icons made for ConX (Higgsfield), one set in one style: glossy clay, soft-palette tints.
 * Decorative only: the label next to them always carries the meaning. Unknown names fall back
 * to the flat Flaticon icon on a glass disc, so a new goal or metric never shows a gap.
 */
export const ART = {
  stethoscope,
  'badge-check': shieldCheck,
  flame,
  megaphone,
  'calendar-clock': calendarClock,
  'calendar-return': calendarReturn,
  clipboard,
  coins,
  hourglass,
  notepad,
  questionnaire,
} as const;

export type ArtName = keyof typeof ART;

export const hasArt = (name?: string): name is ArtName => !!name && name in ART;

type Props = {
  name: string;
  /** Rendered size in px. Images are 256px, so anything up to 128 stays sharp on 2x screens. */
  size?: number;
  /** Soft glow plinth under the object. */
  halo?: boolean;
  className?: string;
};

export function Art3D({ name, size = 48, halo = false, className = '' }: Props) {
  return (
    <span className={`cx-art ${halo ? 'has-halo' : ''} ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      {hasArt(name) ? (
        <img className="cx-art__img" src={ART[name]} alt="" width={size} height={size} draggable={false} />
      ) : (
        <span className="cx-art__fallback">
          <Icon name={name} size={Math.round(size * 0.4)} />
        </span>
      )}
    </span>
  );
}
