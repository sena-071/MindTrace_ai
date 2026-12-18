'use client';

import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import * as api from '@/lib/client/api';
import { ApiError } from '@/lib/client/api';
import {
  clearProgress,
  loadProgress,
  saveProgress,
  type PendingFeedback,
} from '@/lib/client/storage';
import type { Session } from '@/lib/client/types';
import { Landing, type LiveStatus } from './Landing';
import { Workspace, type ActionError, type Retry } from './Workspace';

type View = { kind: 'boot' } | { kind: 'landing'; openLive: boolean } | { kind: 'workspace' };

function toApiError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError('UNKNOWN', 'Something went wrong. Try again.');
}

export function MindTraceApp() {
  const [view, setView] = useState<View>({ kind: 'boot' });
  const [session, setSession] = useState<Session | null>(null);
  const [pending, setPending] = useState<PendingFeedback | null>(null);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleError, setSampleError] = useState<ApiError | null>(null);
  const [status, setStatus] = useState<LiveStatus>({ kind: 'loading' });
  const inFlight = useRef(false);

  // Restore progress saved on this device after hydration (refresh keeps you where you were).
  useEffect(() => {
    const result = loadProgress();
    // localStorage is only readable on the client, so this sync has to happen after mount.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (result.kind === 'ok') {
      setSession(result.data.session);
      setPending(result.data.pending);
      setSaved(true);
      setView({ kind: 'workspace' });
    } else {
      setSaved(result.kind === 'unavailable' ? false : null);
      setView({ kind: 'landing', openLive: false });
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Live availability, checked once.
  useEffect(() => {
    const controller = new AbortController();
    api
      .getStatus(controller.signal)
      .then((data) => setStatus({ kind: 'ok', data }))
      .catch((e) => {
        const err = toApiError(e);
        if (err.code !== 'CANCELLED') setStatus({ kind: 'error', message: err.message });
      });
    return () => controller.abort();
  }, []);

  /** Apply server-backed state and persist it. "Saved" shows only if the write worked. */
  const commit = useCallback((next: Session, nextPending: PendingFeedback | null) => {
    setSession(next);
    setPending(nextPending);
    setSaved(saveProgress({ session: next, pending: nextPending }));
  }, []);

  const enterSession = useCallback(
    (next: Session) => {
      clearProgress();
      commit(next, null);
      setActionError(null);
      setView({ kind: 'workspace' });
      window.scrollTo({ top: 0 });
    },
    [commit],
  );

  const startSample = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSampleBusy(true);
    setSampleError(null);
    setBusy(true);
    try {
      enterSession(await api.analyze({ mode: 'sample' }));
    } catch (e) {
      const err = toApiError(e);
      if (view.kind === 'workspace') setActionError({ error: err, retry: { kind: 'sample' } });
      else setSampleError(err);
    } finally {
      inFlight.current = false;
      setSampleBusy(false);
      setBusy(false);
    }
  }, [enterSession, view.kind]);

  const analyzeLive = useCallback(
    async (text: string, accessCode: string | undefined, signal: AbortSignal) => {
      if (inFlight.current) return;
      inFlight.current = true;
      try {
        enterSession(await api.analyze({ mode: 'live', text, accessCode }, signal));
      } finally {
        inFlight.current = false;
      }
    },
    [enterSession],
  );

  const submitAnswer = useCallback(
    async (optionId: string) => {
      if (!session?.question || inFlight.current || pending) return;
      const question = session.question;
      inFlight.current = true;
      setBusy(true);
      setActionError(null);
      try {
        const next = await api.answer({
          sessionToken: session.sessionToken,
          questionId: question.id,
          optionId,
        });
        commit(next, next.feedback ? { question, selectedOptionId: optionId, feedback: next.feedback } : null);
      } catch (e) {
        setActionError({ error: toApiError(e), retry: { kind: 'answer', optionId } });
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [session, pending, commit],
  );

  const continueAfterFeedback = useCallback(() => {
    if (!session) return;
    commit(session, null);
    setActionError(null);
  }, [session, commit]);

  const startRetest = useCallback(async () => {
    if (!session || session.stage !== 'remediation' || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setActionError(null);
    try {
      commit(await api.continueSession({ sessionToken: session.sessionToken }), null);
    } catch (e) {
      setActionError({ error: toApiError(e), retry: { kind: 'continue' } });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [session, commit]);

  const retry = useCallback(
    (r: Retry) => {
      if (r.kind === 'sample') void startSample();
      else if (r.kind === 'answer') void submitAnswer(r.optionId);
      else void startRetest();
    },
    [startSample, submitAnswer, startRetest],
  );

  const newLesson = useCallback((opts?: { openLive?: boolean }) => {
    clearProgress();
    setSession(null);
    setPending(null);
    setActionError(null);
    setSampleError(null);
    setSaved(null);
    setView({ kind: 'landing', openLive: !!opts?.openLive });
    window.scrollTo({ top: 0 });
  }, []);

  let content: ReactNode = null;
  if (view.kind === 'workspace' && session) {
    content = (
      <Workspace
        session={session}
        pending={pending}
        saved={saved}
        busy={busy}
        actionError={actionError}
        onSubmitAnswer={(id) => void submitAnswer(id)}
        onContinue={continueAfterFeedback}
        onStartRetest={() => void startRetest()}
        onPracticeAgain={() => void startSample()}
        onNewLesson={newLesson}
        onHome={() => setView({ kind: 'landing', openLive: false })}
        onRetry={retry}
        onDismissError={() => setActionError(null)}
      />
    );
  } else if (view.kind === 'landing') {
    content = (
      <Landing
        key={view.openLive ? 'live' : 'home'}
        status={status}
        resumable={session && session.stage !== 'complete' ? session : null}
        openLiveInitially={view.openLive}
        sampleBusy={sampleBusy}
        sampleError={sampleError}
        onStartSample={() => void startSample()}
        onAnalyze={analyzeLive}
        onResume={() => setView({ kind: 'workspace' })}
        onDiscard={() => newLesson()}
      />
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <a className="skiplink" href="#main">
        Skip to content
      </a>
      {content}
    </MotionConfig>
  );
}
