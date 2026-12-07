/**
 * Flaticon UIcons, regular weight, straight corners (fi-rs-*).
 * Decorative by default; pass `label` when the icon carries meaning on its own.
 */
type Props = {
  name: string;
  size?: number;
  label?: string;
  className?: string;
};

export function Icon({ name, size = 16, label, className = '' }: Props) {
  return (
    <i
      className={`cx-icon fi fi-rs-${name} ${className}`}
      style={{ fontSize: size, width: size, height: size }}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    />
  );
}
