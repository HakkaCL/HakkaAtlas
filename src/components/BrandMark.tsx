import type { JSX } from "react";

export interface BrandMarkProps {
  /** Render size in CSS px (default 32). Uses the small-size optical cut when <= 24. */
  size?: number;
  className?: string;
  /** Accessible title; omit for decorative marks adjacent to a visible brand name. */
  title?: string;
}

/**
 * Official HakkaCL "Phonetic Bracket [~]" brand mark (verbatim vector geometry
 * from HakkaCL-Work-Plan/brand/svg/hakkacl-symbol-{color,small}.svg).
 *
 * Scholarly Navy (#1C365B) brackets + Hakka Terracotta (#C8523F) 45° tone bridge.
 */
export function BrandMark({ size = 32, className, title }: BrandMarkProps): JSX.Element {
  const isSmall = size <= 24;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {isSmall ? (
        <g>
          <path fill="#1C365B" d="M16 16 H90 V48 H52 V208 H90 V240 H16 Z" />
          <path fill="#1C365B" d="M166 16 H240 V240 H166 V208 H204 V48 H166 Z" />
          <path fill="#C8523F" d="M70 130 H103.37 L139.37 94 H186 V126 H152.63 L116.63 162 H70 Z" />
        </g>
      ) : (
        <g>
          <path fill="#1C365B" d="M24 24 H92 V52 H56 V204 H92 V232 H24 Z" />
          <path fill="#1C365B" d="M164 24 H232 V232 H164 V204 H200 V52 H164 Z" />
          <path fill="#C8523F" d="M72 130 H106.2 L138.2 98 H184 V126 H149.8 L117.8 158 H72 Z" />
        </g>
      )}
    </svg>
  );
}

export default BrandMark;
