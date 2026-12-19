/**
 * Lessons saved for this browser (GET /api/history), with a copy on the device so
 * they can be opened offline. The copy holds the lesson map, answers and progress the
 * server returned; never pasted lesson text or access codes.
 */
import { localHistory } from './demo';
import { useMemo, useSyncExternalStore } from 'react';
import { useLocale } from './i18n';
import { localizeHistory } from './sample-l10n';
import type { Attempt, Lesson, Mode, Session } from './types';

export type HistoryLesson = {
  id: string;
  localOnly?: boolean;
  startedAt: string;
  updatedAt: string;
  mode: Mode;
  stage: Session['stage'];
  lesson: Lesson;
  attempts: Attempt[];
  progress: Session['progress'];
  suspectedGapId: string | null;
};

export type HistoryState = {
  lessons: HistoryLesson[];
  status: 'idle' | 'loading' | 'ok' | 'cached' | 'unavailable';
  fetchedAt: string | null;
};

const KEY = 'mindtrace.history.v1';
const EMPTY: HistoryState = { lessons: [], status: 'idle', fetchedAt: null };
let state: HistoryState | null = null;
const listeners = new Set<() => void>();

function valid(x: unknown): x is HistoryLesson {
  const h = x as HistoryLesson;
  return (
    !!h &&
    typeof h.id === 'string' &&
    !!h.lesson &&
    Array.isArray(h.lesson.concepts) &&
    Array.isArray(h.lesson.edges) &&
    Array.isArray(h.attempts) &&
    !!h.progress
  );
}

function load(): HistoryState {
  if (state) return state;
  state = EMPTY;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw) as { lessons?: unknown[]; fetchedAt?: string };
      const lessons = (v.lessons ?? []).filter(valid);
      state = { lessons, status: 'cached', fetchedAt: v.fetchedAt ?? null };
    }
  } catch {
    /* no copy on this device */
  }
  state = includeLocal(state);
  return state;
}

function includeLocal(next: HistoryState): HistoryState {
  const lessons = new Map(next.lessons.map(h => [h.id, h]));
  for (const row of localHistory()) {
    const cloud = lessons.get(row.id);
    if (!cloud || cloud.attempts.length < row.attempts.length || (cloud.attempts.length === row.attempts.length && (cloud.localOnly || cloud.stage === 'remediation'))) lessons.set(row.id, row);
  }
  return { ...next, lessons: [...lessons.values()].sort((a,b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0,25) };
}

export function refreshLocalHistory() {
  set(includeLocal(load()));
}

function set(next: HistoryState) {
  state = next;
  listeners.forEach((f) => f());
}

let inflight: Promise<void> | null = null;

export function refreshHistory(): Promise<void> {
  if (inflight) return inflight;
  const current = load();
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    set({ ...current, status: current.lessons.length ? 'cached' : 'unavailable' });
    return Promise.resolve();
  }
  set({ ...current, status: 'loading' });
  inflight = fetch('/api/history', { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(8000) })
    .then(async (res) => {
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { lessons?: unknown[] };
      const lessons = (data.lessons ?? []).filter(valid);
      const fetchedAt = new Date().toISOString();
      try {
        localStorage.setItem(KEY, JSON.stringify({ lessons, fetchedAt }));
      } catch {
        /* shown now, not kept */
      }
      set(includeLocal({ lessons, status: 'ok', fetchedAt }));
    })
    .catch(() => {
      const c = load();
      set({ ...c, status: c.lessons.length ? 'cached' : 'unavailable' });
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function clearHistoryCopy() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing stored */
  }
  set(EMPTY);
}

function useRawHistory(): HistoryState {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    load,
    () => EMPTY,
  );
}

/** Saved lessons, with the built-in sample shown in the interface language. */
export function useHistory(): HistoryState {
  const raw = useRawHistory();
  const locale = useLocale();
  return useMemo(
    () => (locale === 'en' ? raw : { ...raw, lessons: raw.lessons.map((h) => localizeHistory(h, locale)) }),
    [raw, locale],
  );
}

/** A saved lesson as a read-only Session, for the map and concept views. */
export function historySession(h: HistoryLesson): Session {
  return {
    mode: h.mode,
    sessionToken: '',
    lesson: h.lesson,
    stage: h.stage,
    question: null,
    feedback: null,
    remediation: null,
    attempts: h.attempts,
    focusConceptId: null,
    suspectedGapId: h.suspectedGapId,
    progress: h.progress,
  };
}
