import Image from 'next/image';

/**
 * The MindTrace AI logo: two interlocking blocks forming an M, with the spark of
 * understanding where they meet. Served as a transparent PNG cut from the master
 * artwork, so it sits on the off-white surfaces and the navy bars alike.
 */
export function BrandMark({ size = 34, title }: { size?: number; title?: string }) {
  return (
    <Image
      src="/brand/mindtrace-mark.png"
      width={size}
      height={size}
      alt={title ?? ''}
      aria-hidden={title ? undefined : true}
      className="brandmark"
      unoptimized
      priority
    />
  );
}

export function Wordmark({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className={`wordmark ${onDark ? 'wordmark--on-dark' : ''}`}>
      <BrandMark />
      <span className="wordmark__text">
        MindTrace<span className="wordmark__ai">AI</span>
      </span>
    </span>
  );
}
