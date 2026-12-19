/**
 * Milestones and the day streak. Every milestone is earned from recorded answers (the
 * current lesson, saved history and practice runs on this device), never from time spent.
 */
import { useSyncExternalStore } from 'react';
import type { HistoryLesson } from './history';
import type { RunSummary } from './practice-run';
import type { Attempt, Session } from './types';

export const MILESTONES = [
  'firstAnswer',
  'gapFound',
  'gapClosed',
  'firstMastery',
  'lessonDone',
  'practiceDone',
  'fullMap',
] as const;
export type MilestoneId = (typeof MILESTONES)[number];

type Evidence = { stage: Session['stage']; attempts: Attempt[]; suspectedGapId: string | null; mastered: number; total: number; masteredIds?: string[]; goal?: string | null };

export function earnedMilestones(
  session: Session | null,
  history: HistoryLesson[],
  runs: RunSummary[],
): Set<MilestoneId> {
  const lessons: Evidence[] = [
    ...(session
      ? [{ stage: session.stage, attempts: session.attempts, suspectedGapId: session.suspectedGapId, mastered: session.progress.mastered, total: session.progress.total, masteredIds: session.lesson.concepts.filter((c) => c.status === 'mastered').map((c) => c.id), goal: session.lesson.targetConceptId }]
      : []),
    ...history.map((h) => ({ stage: h.stage, attempts: h.attempts, suspectedGapId: h.suspectedGapId, mastered: h.progress.mastered, total: h.progress.total, masteredIds: h.lesson.concepts.filter((c) => c.status === 'mastered').map((c) => c.id), goal: h.lesson.targetConceptId })),
  ];
  const practice: Evidence[] = runs.map((r) => ({
    stage: r.session.stage,
    attempts: r.session.attempts,
    suspectedGapId: r.session.suspectedGapId,
    mastered: r.session.progress.mastered,
    total: r.session.progress.total,
    masteredIds: r.session.lesson.concepts.filter((c) => c.status === 'mastered').map((c) => c.id),
    goal: r.session.lesson.targetConceptId,
  }));
  const all = [...lessons, ...practice];
  const out = new Set<MilestoneId>();
  if (all.some((l) => l.attempts.length > 0)) out.add('firstAnswer');
  if (all.some((l) => l.suspectedGapId || l.attempts.some((a) => a.kind === 'probe' && !a.isCorrect))) out.add('gapFound');
  // A gap is closed only when a prerequisite that was answered wrongly is now mastered
  // (two correct answers in a row), not after the first correct retest.
  if (
    all.some((l) =>
      (l.masteredIds ?? []).some((id) => id !== l.goal && l.attempts.some((a) => a.conceptId === id && !a.isCorrect)),
    )
  )
    out.add('gapClosed');
  if (all.some((l) => l.mastered > 0)) out.add('firstMastery');
  if (lessons.some((l) => l.stage === 'complete')) out.add('lessonDone');
  if (practice.some((l) => l.stage === 'complete')) out.add('practiceDone');
  if (all.some((l) => l.total > 0 && l.mastered === l.total)) out.add('fullMap');
  return out;
}

/* ---------- Progress signal: answers given in any section ---------- */

let tick = 0;
const listeners = new Set<() => void>();

/** Tell the dashboard, sidebar and milestone toast that new evidence exists. */
export function bumpProgress() {
  tick += 1;
  recordDay();
  listeners.forEach((f) => f());
}

export function useProgressTick(): number {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      const onStorage = () => {
        tick += 1;
        f();
      };
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(f);
        window.removeEventListener('storage', onStorage);
      };
    },
    () => tick,
    () => 0,
  );
}

/* ---------- Day streak (dates only, on this device) ---------- */

const DAYS = 'mindtrace.days.v1';

function dayKey(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function readDays(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(DAYS) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function recordDay() {
  try {
    const today = dayKey(new Date());
    const days = readDays();
    if (!days.includes(today)) localStorage.setItem(DAYS, JSON.stringify([...days, today].slice(-60)));
  } catch {
    /* streak is not kept without storage */
  }
}

/** Consecutive days with an answer, ending today or yesterday. */
export function streakDays(extra: string[] = []): number {
  const set = new Set([...readDays(), ...extra.map((iso) => dayKey(new Date(iso)))]);
  const d = new Date();
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(d))) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function clearDays() {
  try {
    localStorage.removeItem(DAYS);
    localStorage.removeItem(SEEN);
  } catch {
    /* nothing stored */
  }
}

/* ---------- Which milestones were already celebrated ---------- */

const SEEN = 'mindtrace.milestones.v1';

export function seenMilestones(): Set<string> | null {
  try {
    const raw = localStorage.getItem(SEEN);
    return raw ? new Set(JSON.parse(raw) as string[]) : null;
  } catch {
    return new Set();
  }
}

export function markSeen(ids: Iterable<string>) {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...ids]));
  } catch {
    /* celebrated again next time */
  }
}
