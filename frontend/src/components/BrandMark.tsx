/** Canonical AcademIQ A-Eye-Book emblem from assets/brand/academiq-icon.svg. */
export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg
      className="brand-mark-svg"
      viewBox="0 0 1024 1024"
      width={size}
      height={size}
      role="img"
      aria-hidden="true"
    >
      <rect x="26" y="26" width="972" height="972" rx="192" fill="#07123E" />
      <g fill="#F7FAFF">
        <path d="M512 230 L235 739 C333 701 417 729 512 825 C490 744 429 697 362 676 L512 380 Z" />
        <path
          d="M512 230 L235 739 C333 701 417 729 512 825 C490 744 429 697 362 676 L512 380 Z"
          transform="translate(1024 0) scale(-1 1)"
        />
        <path d="M223 763 C320 727 421 746 512 825 C409 782 324 805 191 825 Z" />
        <path
          d="M223 763 C320 727 421 746 512 825 C409 782 324 805 191 825 Z"
          transform="translate(1024 0) scale(-1 1)"
        />
      </g>
      <path d="M417 594 C474 529 550 529 607 594 C550 659 474 659 417 594 Z" fill="#2468FF" />
      <circle cx="512" cy="594" r="35" fill="#07123E" />
      <circle cx="523" cy="583" r="11" fill="#F7FAFF" />
    </svg>
  );
}
