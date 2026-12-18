import type { Feedback, Question, Session } from './types';

/**
 * Feedback the learner has not yet dismissed with "Continue".
 * The server's response already points at the NEXT question, so the submitted
 * question and chosen option are kept here to render feedback accurately.
 */
export type PendingFeedback = {
  question: Question;
  selectedOptionId: string;
  feedback: Feedback;
};

export type StoredProgress = {
  session: Session;
  pending: PendingFeedback | null;
};

const KEY = 'mindtrace.progress.v1';
const VERSION = 1;
const STAGES = new Set(['question', 'remediation', 'complete']);

type Envelope = { v: number; savedAt: number; data: StoredProgress };

function storage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    const s = window.localStorage;
    const probe = '__mindtrace_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function isSessionLike(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Session>;
  return (
    (s.mode === 'sample' || s.mode === 'live') &&
    typeof s.sessionToken === 'string' &&
    typeof s.stage === 'string' &&
    STAGES.has(s.stage) &&
    !!s.lesson &&
    Array.isArray(s.lesson.concepts) &&
    Array.isArray(s.lesson.edges) &&
    Array.isArray(s.attempts) &&
    !!s.progress &&
    typeof s.progress.answered === 'number'
  );
}

function isPendingLike(value: unknown): value is PendingFeedback {
  if (!value || typeof value !== 'object') return false;
  const p = value as Partial<PendingFeedback>;
  return (
    !!p.question &&
    Array.isArray(p.question.options) &&
    typeof p.selectedOptionId === 'string' &&
    !!p.feedback &&
    typeof p.feedback.isCorrect === 'boolean'
  );
}

/** Returns true only when the write actually succeeded. */
export function saveProgress(data: StoredProgress): boolean {
  const s = storage();
  if (!s) return false;
  try {
    const envelope: Envelope = { v: VERSION, savedAt: Date.now(), data };
    s.setItem(KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export type LoadResult =
  | { kind: 'none' }
  | { kind: 'unavailable' }
  | { kind: 'corrupt' }
  | { kind: 'ok'; data: StoredProgress; savedAt: number };

export function loadProgress(): LoadResult {
  const s = storage();
  if (!s) return { kind: 'unavailable' };
  let raw: string | null;
  try {
    raw = s.getItem(KEY);
  } catch {
    return { kind: 'unavailable' };
  }
  if (!raw) return { kind: 'none' };
  try {
    const parsed = JSON.parse(raw) as Partial<Envelope>;
    if (parsed.v !== VERSION || !parsed.data || !isSessionLike(parsed.data.session)) {
      clearProgress();
      return { kind: 'corrupt' };
    }
    const pending = isPendingLike(parsed.data.pending) ? parsed.data.pending : null;
    return {
      kind: 'ok',
      data: { session: parsed.data.session, pending },
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    clearProgress();
    return { kind: 'corrupt' };
  }
}

export function clearProgress(): void {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
