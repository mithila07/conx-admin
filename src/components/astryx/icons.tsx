import { registerIcons } from '@astryxdesign/core/Icon';

/*
 * Astryx draws its own small icons (chevrons, close, ticks, status icons). Point every
 * one at Flaticon UIcons, regular straight, so the app keeps one icon set.
 * Each glyph is 1em: Astryx sets the font size for the size it renders at.
 */
const fi = (name: string) => <i className={`cx-icon fi fi-rs-${name}`} aria-hidden="true" />;

export const CONX_ICONS = {
  close: fi('cross-small'),
  chevronDown: fi('angle-small-down'),
  chevronLeft: fi('angle-small-left'),
  chevronRight: fi('angle-small-right'),
  chevronsLeft: fi('angle-double-small-left'),
  chevronsRight: fi('angle-double-small-right'),
  check: fi('check'),
  success: fi('check-circle'),
  error: fi('circle-xmark'),
  warning: fi('triangle-warning'),
  info: fi('info'),
  calendar: fi('calendar'),
  clock: fi('clock'),
  externalLink: fi('arrow-up-right-from-square'),
  menu: fi('burger-menu'),
  moreHorizontal: fi('menu-dots'),
  search: fi('search'),
  upload: fi('upload'),
  arrowUp: fi('arrow-small-up'),
  arrowDown: fi('arrow-small-down'),
  arrowsUpDown: fi('sort-alt'),
  funnel: fi('filter'),
  eyeSlash: fi('crossed-eye'),
  viewColumns: fi('table-columns'),
  copy: fi('copy-alt'),
  checkDouble: fi('check-double'),
  wrench: fi('wrench-simple'),
  stop: fi('stop'),
  microphone: fi('microphone'),
  drag: fi('grip-dots-vertical'),
};

let done = false;
/** Called once at start-up, before the first render. */
export function registerConxIcons() {
  if (done) return;
  done = true;
  registerIcons(CONX_ICONS);
}
