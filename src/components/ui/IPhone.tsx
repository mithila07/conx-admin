import { type ReactNode } from 'react';
import './iphone.css';

/**
 * An iPhone 15 Pro drawn to scale as SVG, in iOS points: a 393 × 852 pt screen inside a
 * 426 × 885 pt body (70.6 × 146.6 mm), 55 pt display corners, Dynamic Island 126 × 37 pt at 11 pt.
 * The screen is real HTML on the glass. Inside it, `--pt` is one iOS point, so every iOS layout
 * value can be written as `calc(17 * var(--pt))` and stays exact at any size.
 *
 * `crop` shows the top of the phone only, fading out, for previews that need a message, not a whole screen.
 */
export function IPhone({ children, crop, label }: { children: ReactNode; crop?: boolean; label?: string }) {
  return (
    <div className={`cx-iphone ${crop ? 'is-crop' : ''}`} role={label ? 'img' : undefined} aria-label={label}>
      <div className="cx-iphone__device">
        <svg className="cx-iphone__frame" viewBox="-4 0 434 885" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="cx-iphone-band" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" className="cx-iphone__s-rim-dark" />
              <stop offset="0.025" className="cx-iphone__s-rim-light" />
              <stop offset="0.06" className="cx-iphone__s-rim" />
              <stop offset="0.94" className="cx-iphone__s-rim" />
              <stop offset="0.975" className="cx-iphone__s-rim-light" />
              <stop offset="1" className="cx-iphone__s-rim-dark" />
            </linearGradient>
            <linearGradient id="cx-iphone-button" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" className="cx-iphone__s-rim-dark" />
              <stop offset="0.5" className="cx-iphone__s-rim-light" />
              <stop offset="1" className="cx-iphone__s-rim-dark" />
            </linearGradient>
          </defs>
          {/* Action button, volume up, volume down (left); side button (right) */}
          <rect x="-3.5" y="148" width="6" height="32" rx="2.5" fill="url(#cx-iphone-button)" />
          <rect x="-3.5" y="210" width="6" height="62" rx="2.5" fill="url(#cx-iphone-button)" />
          <rect x="-3.5" y="288" width="6" height="62" rx="2.5" fill="url(#cx-iphone-button)" />
          <rect x="423.5" y="244" width="6" height="98" rx="2.5" fill="url(#cx-iphone-button)" />
          {/* Titanium band, its inner edge, then the black border round the glass */}
          <rect x="0" y="0" width="426" height="885" rx="72" fill="url(#cx-iphone-band)" />
          <rect x="2.5" y="2.5" width="421" height="880" rx="69.5" className="cx-iphone__edge" />
          <rect x="4.5" y="4.5" width="417" height="876" rx="67.5" className="cx-iphone__bezel" />
          {/* Antenna lines */}
          <rect x="0" y="84" width="3" height="5" className="cx-iphone__antenna" />
          <rect x="423" y="84" width="3" height="5" className="cx-iphone__antenna" />
          <rect x="0" y="796" width="3" height="5" className="cx-iphone__antenna" />
          <rect x="423" y="796" width="3" height="5" className="cx-iphone__antenna" />
        </svg>
        <div className="cx-iphone__screen">
          {children}
          <span className="cx-iphone__island" aria-hidden="true" />
          <span className="cx-iphone__glass" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

/**
 * iOS 17 status bar, 54 pt: 9:41 centred in the left ear, signal, Wi-Fi and battery centred in the
 * right ear, both on the island's centre line. Icon sizes are Apple's (17 × 11, 15 × 11, 27 × 13).
 */
export function IOSStatusBar() {
  return (
    <div className="cx-ios-status" aria-hidden="true">
      <span className="cx-ios-status__time">9:41</span>
      <span />
      <span className="cx-ios-status__right">
        <svg viewBox="0 0 17 11" className="cx-ios-status__signal">
          <rect x="0" y="7" width="3" height="4" rx="0.7" />
          <rect x="4.7" y="5" width="3" height="6" rx="0.7" />
          <rect x="9.4" y="2.6" width="3" height="8.4" rx="0.7" />
          <rect x="14" y="0" width="3" height="11" rx="0.7" />
        </svg>
        <svg viewBox="0 0 15.3 11" className="cx-ios-status__wifi">
          <path d="M7.65 2.2c2.15 0 4.1.83 5.55 2.2a.33.33 0 0 0 .46 0l1.05-1.06a.33.33 0 0 0 0-.47A10.12 10.12 0 0 0 .3 2.87a.33.33 0 0 0 0 .47l1.05 1.06c.13.13.33.13.46 0A8.02 8.02 0 0 1 7.65 2.2Z" />
          <path d="M7.65 5.6c1.2 0 2.3.45 3.13 1.2.13.12.33.12.46-.01l1.04-1.06a.33.33 0 0 0 0-.48 6.62 6.62 0 0 0-9.27 0 .33.33 0 0 0 0 .48l1.04 1.06c.13.13.33.13.46.01.84-.75 1.94-1.2 3.14-1.2Z" />
          <path d="M9.7 8.12a.33.33 0 0 0 0-.48 3.05 3.05 0 0 0-4.1 0 .33.33 0 0 0 0 .48l1.8 1.82c.14.14.36.14.5 0l1.8-1.82Z" />
        </svg>
        <svg viewBox="0 0 27.3 13" className="cx-ios-status__battery">
          <rect x="0.5" y="0.5" width="24" height="12" rx="3.8" className="cx-ios-status__shell" />
          <rect x="2" y="2" width="21" height="9" rx="2.5" />
          <path d="M26 4.3v4.4c.75-.3 1.3-1.15 1.3-2.2S26.75 4.6 26 4.3Z" className="cx-ios-status__cap" />
        </svg>
      </span>
    </div>
  );
}
