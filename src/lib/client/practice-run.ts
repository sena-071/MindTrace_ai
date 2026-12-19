/**
 * Offline practice inside the main app.
 *
 * The lesson engine (replay) and the sync protocol are the shared offline modules in
 * src/lib/offline. A run is only a language and a list of choices ("a" to "d", "next"),
 * stored in their record format, replayed on the device, and uploaded by their
 * reconcile() to POST /api/offline when the browser is online. Nothing from the
 * online diagnostic session is copied into these records.
 */
import { replay } from '@/lib/offline/lesson.mjs';
import { profile, reconcile, records, write } from '@/lib/offline/sync.mjs';
import { translatorFor, type Locale } from './i18n';
import type { PendingFeedback } from './storage';
import type { Attempt, Concept, Lesson, Question, Session } from './types';

export type PracticeRow = {
  id: string;
  started: string;
  owner: string;
  language: Locale;
  actions: string[];
  saved?: number;
};

type Replayed = {
  lesson: Lesson;
  stage: Session['stage'];
  question: (Omit<Question, 'kind'> & { kind: Question['kind'] }) | null;
  feedback: { isCorrect: boolean; solution: string; tip: string } | null;
  attempts: Attempt[];
  remediation: (Concept & { example: string }) | null;
  suspectedGapId: string | null;
  progress: Session['progress'];
};

const run = (language: Locale, actions: string[]) => replay(language, actions) as unknown as Replayed;

function withInstruction(language: Locale, q: NonNullable<Replayed['question']>): Question {
  const verb = translatorFor(language).practice.instruction[q.conceptId];
  return {
    id: q.id,
    conceptId: q.conceptId,
    kind: q.kind,
    options: q.options,
    prompt: verb ? `${verb} ${q.prompt}.` : q.prompt,
  };
}

/** The run as a Session, so the same question, lesson, map and report components render it. */
export function practiceSession(row: PracticeRow): Session {
  const tt = translatorFor(row.language);
  const s = run(row.language, row.actions);
  const question = s.question ? withInstruction(row.language, s.question) : null;
  const r = s.remediation;
  return {
    mode: 'sample',
    sessionToken: `practice:${row.id}`,
    lesson: s.lesson,
    stage: s.stage,
    question,
    feedback: null,
    remediation: r
      ? {
          conceptId: r.id,
          title: r.label,
          explanation: `${tt.practice.lessonIntro(r.label)} ${r.description}`,
          workedExample: r.example,
          takeaway: tt.practice.takeaway(r.label),
        }
      : null,
    attempts: s.attempts,
    focusConceptId: question?.conceptId ?? r?.id ?? null,
    suspectedGapId: s.suspectedGapId,
    progress: s.progress,
  };
}

/** Feedback for the last answer in the run, shaped like the server's. */
export function lastFeedback(row: PracticeRow): PendingFeedback | null {
  const last = row.actions[row.actions.length - 1];
  if (!last || last === 'next') return null;
  const before = run(row.language, row.actions.slice(0, -1));
  const after = run(row.language, row.actions);
  if (!before.question || !after.feedback) return null;
  const tt = translatorFor(row.language);
  const answered = withInstruction(row.language, before.question);
  const correct = answered.options.find((o) => o.text === after.feedback!.solution);
  return {
    question: answered,
    selectedOptionId: last,
    feedback: {
      isCorrect: after.feedback.isCorrect,
      correctOptionId: correct?.id ?? last,
      explanation: tt.practice.explain(after.feedback.solution, after.feedback.tip),
      evidence: after.attempts[after.attempts.length - 1]?.evidence ?? '',
    },
  };
}

export function newRow(language: Locale): PracticeRow {
  let owner = 'guest';
  try {
    owner = profile();
  } catch {
    /* storage unavailable */
  }
  return { id: crypto.randomUUID(), started: new Date().toISOString(), owner, language, actions: [] };
}

/** The latest run in this language, or a fresh one (stored on its first answer). */
export function latestRow(language: Locale): PracticeRow {
  try {
    const last = (records(profile()) as PracticeRow[]).find((r) => r.language === language);
    if (last) {
      run(last.language, last.actions); // throws if the record is unreadable
      return last;
    }
  } catch {
    /* unreadable or no storage: start fresh */
  }
  return newRow(language);
}

export type StepResult = { row: PracticeRow; stored: boolean };

/** Apply one choice ("a".."d" or "next"), store it and start a sync when online. */
export function step(row: PracticeRow, action: string): StepResult {
  let next = { ...row, actions: [...row.actions, action] };
  try {
    const me = profile();
    if (next.owner !== me && next.owner === 'guest') next = { ...next, owner: me };
    run(next.language, next.actions); // validates the step before it is stored
    if (next.owner !== me) return { row, stored: false };
    if (!write(next)) {
      // Another tab moved this run further: continue from the stored copy.
      const stored = (records(me) as PracticeRow[]).find((r) => r.id === row.id);
      return { row: stored ?? next, stored: true };
    }
    if (navigator.onLine) void reconcile();
    return { row: next, stored: true };
  } catch {
    return { row: next, stored: false };
  }
}

export function isSynced(row: PracticeRow): boolean {
  try {
    const current = (records(profile()) as PracticeRow[]).find((r) => r.id === row.id);
    return !!current && !!current.saved && current.saved === row.actions.length;
  } catch {
    return false;
  }
}

export function syncNow(): Promise<boolean> {
  return reconcile() as Promise<boolean>;
}

export type RunSummary = { row: PracticeRow; session: Session; synced: boolean };

/** Every stored run on this device, newest first. */
export function allRuns(): RunSummary[] {
  try {
    return (records(profile()) as PracticeRow[])
      .filter((r) => r.actions.length > 0)
      .flatMap((row) => {
        try {
          return [{ row, session: practiceSession(row), synced: !!row.saved && row.saved === row.actions.length }];
        } catch {
          return [];
        }
      });
  } catch {
    return [];
  }
}

/** Removes practice runs stored on this device (the browser's profile link is kept). */
export function clearRuns() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('mindtrace.offline.v1.') && !key.endsWith('.active')) localStorage.removeItem(key);
    }
  } catch {
    /* nothing stored */
  }
}
