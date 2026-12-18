/**
 * MindTrace mark: two prerequisite nodes feeding a dependent node, with the
 * traced prerequisite ringed. It is the product's map, reduced to its smallest
 * honest form.
 */
export function BrandMark({ size = 28, title }: { size?: number; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className="brandmark"
    >
      <rect width="32" height="32" rx="9" fill="var(--forest-900)" />
      <path
        d="M10.2 22.2 L15.2 12.6 M21.8 22.2 L16.8 12.6"
        stroke="var(--moss-300)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="16" cy="10.5" r="3.4" fill="var(--paper)" />
      <circle cx="9.5" cy="23.4" r="3" fill="var(--moss-300)" />
      <circle cx="22.5" cy="23.4" r="3" fill="var(--amber-400)" />
      <circle
        cx="22.5"
        cy="23.4"
        r="5.2"
        fill="none"
        stroke="var(--amber-400)"
        strokeWidth="1.2"
        opacity="0.75"
      />
    </svg>
  );
}

export function Wordmark({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className={`wordmark ${onDark ? 'wordmark--on-dark' : ''}`}>
      <BrandMark />
      <span className="wordmark__text">
        MindTrace<span className="wordmark__ai"> AI</span>
      </span>
    </span>
  );
}
