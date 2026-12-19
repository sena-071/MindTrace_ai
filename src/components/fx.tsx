'use client';

/**
 * Motion pieces built on motion/react and plain SVG: no extra libraries.
 * Everything here rests under prefers-reduced-motion.
 */
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import {
  CircleCheck,
  Crosshair,
  Flag,
  Lock,
  Map as MapIcon,
  Sparkles,
  Target,
  WifiOff,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useT } from '@/lib/client/i18n';
import { MILESTONES, markSeen, seenMilestones, type MilestoneId } from '@/lib/client/milestones';
import type { Concept, ConceptStatus } from '@/lib/client/types';

const EASE = [0.22, 1, 0.36, 1] as const;

/** A number that counts to its new value. */
export function NumberTicker({ value, className }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, (v) => String(Math.round(v)));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration: 0.9, ease: EASE });
    return () => controls.stop();
  }, [value, reduce, mv]);
  return (
    <motion.span className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {text}
    </motion.span>
  );
}

const STATUS_STROKE: Record<ConceptStatus, string> = {
  mastered: 'var(--ring-mastered)',
  learning: 'var(--ring-learning)',
  suspected_gap: 'var(--ring-gap)',
  unassessed: 'var(--ring-empty)',
};

/** One arc per concept, coloured by its status, so the ring is the map in miniature. */
export function MasteryRing({
  concepts,
  size = 148,
  stroke = 12,
  label,
  onDark = false,
}: {
  concepts: Pick<Concept, 'id' | 'status' | 'label'>[];
  size?: number;
  stroke?: number;
  label?: string;
  onDark?: boolean;
}) {
  const t = useT();
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const n = Math.max(concepts.length, 1);
  const gap = n > 1 ? Math.min(10, c / n / 4) : 0;
  const seg = c / n - gap;
  const mastered = concepts.filter((x) => x.status === 'mastered').length;
  return (
    <div className={`ring${onDark ? ' ring--dark' : ''}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="ring__track" strokeWidth={stroke} />
        {concepts.map((k, i) => (
          <motion.circle
            key={k.id}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={STATUS_STROKE[k.status]}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${seg} ${c - seg}`}
            initial={reduce ? false : { strokeDashoffset: -i * (seg + gap) + seg, opacity: 0 }}
            animate={{ strokeDashoffset: -i * (seg + gap), opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.08 * i, ease: EASE }}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          >
            <title>{`${k.label}: ${t.status[k.status]}`}</title>
          </motion.circle>
        ))}
      </svg>
      <div className="ring__center">
        <span className="ring__num">
          <NumberTicker value={mastered} />
          <span className="ring__of">/{t.num(concepts.length)}</span>
        </span>
        <span className="ring__label">{label ?? t.journey.ring}</span>
      </div>
      <span className="sr-only">{t.app.masteredOf(mastered, concepts.length)}</span>
    </div>
  );
}

/**
 * A soft light that follows the pointer across its parent (fine pointers only). The parent
 * gets --sx, --sy and --so; the layer itself never takes pointer events.
 */
export function SpotlightLayer() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el || !window.matchMedia('(pointer: fine)').matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = el.getBoundingClientRect();
        el.style.setProperty('--sx', `${e.clientX - box.left}px`);
        el.style.setProperty('--sy', `${e.clientY - box.top}px`);
        el.style.setProperty('--so', '1');
      });
    };
    const leave = () => el.style.setProperty('--so', '0');
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, []);
  return <span ref={ref} className="spot" aria-hidden="true" />;
}

/** Small shards that fly out once from the centre of their parent. */
export function Burst({ count = 10, color = 'var(--ok-300)' }: { count?: number; color?: string }) {
  const reduce = useReducedMotion();
  const shards = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        const d = 34 + (i % 3) * 10;
        return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: (i * 47) % 180 };
      }),
    [count],
  );
  if (reduce) return null;
  return (
    <span className="burst" aria-hidden="true">
      {shards.map((s, i) => (
        <motion.span
          key={i}
          className="burst__shard"
          style={{ background: color } as CSSProperties}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
          animate={{ x: s.x, y: s.y, opacity: 0, scale: 0.4, rotate: s.r }}
          transition={{ duration: 0.8, ease: EASE }}
        />
      ))}
    </span>
  );
}

const MILESTONE_ICON: Record<MilestoneId, LucideIcon> = {
  firstAnswer: Zap,
  gapFound: Crosshair,
  gapClosed: CircleCheck,
  firstMastery: Sparkles,
  lessonDone: Flag,
  practiceDone: WifiOff,
  fullMap: MapIcon,
};

/** The milestone track: earned badges are lit, the next one is outlined, the rest wait. */
export function MilestoneTrack({ earned, compact = false }: { earned: Set<MilestoneId>; compact?: boolean }) {
  const t = useT();
  const reduce = useReducedMotion();
  const next = MILESTONES.find((m) => !earned.has(m)) ?? null;
  const count = MILESTONES.filter((m) => earned.has(m)).length;
  return (
    <div className={`track${compact ? ' track--compact' : ''}`}>
      <div className="track__head">
        <p className="track__count">{t.journey.earned(count, MILESTONES.length)}</p>
        <div className="track__bar" aria-hidden="true">
          <motion.span
            className="track__fill"
            initial={reduce ? false : { scaleX: 0 }}
            animate={{ scaleX: count / MILESTONES.length }}
            transition={{ duration: 0.9, ease: EASE }}
          />
        </div>
      </div>
      <ol className="track__list">
        {MILESTONES.map((m, i) => {
          const Icon = MILESTONE_ICON[m];
          const got = earned.has(m);
          const isNext = m === next;
          return (
            <motion.li
              key={m}
              className={`badge${got ? ' is-earned' : ''}${isNext ? ' is-next' : ''}`}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.04 * i, ease: EASE }}
            >
              <span className="badge__hex" aria-hidden="true">
                {got ? <Icon size={18} strokeWidth={2.2} /> : isNext ? <Target size={16} /> : <Lock size={14} />}
              </span>
              <span className="badge__text">
                <span className="badge__title">{t.journey.items[m].title}</span>
                {compact ? null : <span className="badge__body">{t.journey.items[m].body}</span>}
                <span className="sr-only">{got ? t.journey.earnedLabel : t.journey.locked}</span>
              </span>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

/** Announces milestones earned since the last visit, once each. */
export function MilestoneToast({ earned }: { earned: Set<MilestoneId> }) {
  const t = useT();
  const [shown, setShown] = useState<MilestoneId | null>(null);
  const key = [...earned].sort().join(',');
  useEffect(() => {
    const seen = seenMilestones();
    if (seen === null) {
      // First run on this device: past progress is recorded quietly, not celebrated.
      markSeen(earned);
      return;
    }
    const fresh = MILESTONES.find((m) => earned.has(m) && !seen.has(m));
    if (!fresh) return;
    markSeen([...seen, ...earned]);
    // Announcing a newly earned milestone is a response to new evidence.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(fresh);
    const timer = window.setTimeout(() => setShown(null), 4600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <div className="mtoast-zone" role="status" aria-live="polite">
      <AnimatePresence>
        {shown ? (
          <motion.div
            key={shown}
            className="mtoast"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <span className="mtoast__hex" aria-hidden="true">
              {(() => {
                const Icon = MILESTONE_ICON[shown];
                return <Icon size={20} strokeWidth={2.2} />;
              })()}
              <Burst color="var(--lav-300)" />
            </span>
            <span>
              <span className="mtoast__kicker">{t.journey.toast}</span>
              <span className="mtoast__title">{t.journey.items[shown].title}</span>
            </span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
