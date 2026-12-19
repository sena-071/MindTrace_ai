'use client';

import {
  CircleCheck,
  CircleDashed,
  Contrast,
  LoaderCircle,
  TriangleAlert,
  type LucideProps,
} from 'lucide-react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import type { ConceptStatus } from '@/lib/client/types';
import { useT } from '@/lib/client/i18n';

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'on-dark' | 'lavender';

export function Button({
  variant = 'primary',
  busy = false,
  busyLabel,
  icon,
  iconEnd,
  className = '',
  children,
  disabled,
  ...rest
}: ComponentPropsWithRef<'button'> & {
  variant?: ButtonVariant;
  busy?: boolean;
  busyLabel?: string;
  icon?: ReactNode;
  iconEnd?: ReactNode;
}) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`btn btn--${variant} ${className}`}
    >
      {busy ? <Spinner /> : icon}
      <span>{busy && busyLabel ? busyLabel : children}</span>
      {!busy && iconEnd}
    </button>
  );
}

export function Spinner({ size = 18 }: { size?: number }) {
  return <LoaderCircle className="spin" size={size} aria-hidden="true" />;
}

export function StatusIcon({ status, ...props }: { status: ConceptStatus } & LucideProps) {
  const common = { 'aria-hidden': true as const, strokeWidth: 2.2, ...props };
  switch (status) {
    case 'mastered':
      return <CircleCheck {...common} />;
    case 'suspected_gap':
      return <TriangleAlert {...common} />;
    case 'learning':
      return <Contrast {...common} />;
    default:
      return <CircleDashed {...common} />;
  }
}

export function StatusChip({ status, size = 'md' }: { status: ConceptStatus; size?: 'sm' | 'md' }) {
  const t = useT();
  return (
    <span className={`chip chip--${status} chip--${size}`}>
      <StatusIcon status={status} size={size === 'sm' ? 14 : 16} />
      {t.status[status]}
    </span>
  );
}

export function Notice({
  tone = 'error',
  title,
  children,
  actions,
}: {
  tone?: 'error' | 'info';
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className={`notice notice--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <div className="notice__body">
        <p className="notice__title">{title}</p>
        {children ? <div className="notice__text">{children}</div> : null}
      </div>
      {actions ? <div className="notice__actions">{actions}</div> : null}
    </div>
  );
}
