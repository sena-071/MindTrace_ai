'use client';

import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as api from '@/lib/client/api';
import { ApiError } from '@/lib/client/api';
import { startDemo, stepDemo } from '@/lib/client/demo';
import { clearHistoryCopy, refreshHistory, refreshLocalHistory } from '@/lib/client/history';
import { useDocumentLocale, useT } from '@/lib/client/i18n';
import { bumpProgress, clearDays } from '@/lib/client/milestones';
import { clearRuns } from '@/lib/client/practice-run';
import { isOffline, startPwa } from '@/lib/client/pwa';
import { clearQueued, loadQueued, saveQueued, type QueuedStep } from '@/lib/client/queue';
import { navigate, useRoute } from '@/lib/client/route';
import { localizePending, localizeSession } from '@/lib/client/sample-l10n';
import { clearProgress, loadProgress, saveProgress, type PendingFeedback } from '@/lib/client/storage';
import type { Session } from '@/lib/client/types';
import { AppShell } from './AppShell';
import {
  DiagnosticView,
  LearningView,
  MapView,
  OverviewView,
  ProgressView,
  SettingsView,
  type AppApi,
} from './AppViews';
import { ConnectionToast } from './Chrome';
import { Landing, type LiveStatus } from './Landing';
import { PracticeView } from './PracticeView';
import type { ActionError, Retry } from './Workspace';

function toApiError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError('UNKNOWN', 'Something went wrong. Try again.');
}

export function MindTraceApp() {
  const t = useT();
  useDocumentLocale();
  const route = useRoute();
  const [booted, setBooted] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [pending, setPending] = useState<PendingFeedback | null>(null);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleError, setSampleError] = useState<ApiError | null>(null);
  const [status, setStatus] = useState<LiveStatus>({ kind: 'loading' });
  const [queued, setQueued] = useState<QueuedStep | null>(null);
  const [openLive, setOpenLive] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => startPwa(), []);

  // Restore progress saved on this device after hydration (refresh keeps you where you were).
  useEffect(() => {
    const result = loadProgress();
    // localStorage is only readable on the client, so this sync has to happen after mount.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (result.kind === 'ok') {
      setSession(result.data.session);
      setPending(result.data.pending);
      setQueued(loadQueued(result.data.session.sessionToken));
      setSaved(true);
      // Opening the app with no section in the address goes back to your dashboard.
      if (!window.location.hash) navigate('overview');
    } else {
      setSaved(result.kind === 'unavailable' ? false : null);
    }
    setBooted(true);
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
  const commit = useCallback((next: Session, nextPending: PendingFeedback | null, durable = true) => {
    setSession(next);
    setPending(nextPending);
    setSaved(saveProgress({ session: next, pending: nextPending }) && durable);
  }, []);

  /** Keep a step for later when the device is offline. */
  const queue = useCallback((token: string, step: QueuedStep) => {
    saveQueued(token, step);
    setQueued(step);
    setActionError(null);
  }, []);

  const enterSession = useCallback(
    (next: Session) => {
      clearProgress();
      clearQueued();
      setQueued(null);
      commit(next, null);
      setActionError(null);
      setOpenLive(false);
      navigate('diagnostic');
      void refreshHistory();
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
      enterSession(startDemo(t.locale));
    } catch (e) {
      const err = toApiError(e);
      // "Practice again" on a finished report shows the error in place; elsewhere, near the button.
      if (session) setActionError({ error: err, retry: { kind: 'sample' } });
      else setSampleError(err);
    } finally {
      inFlight.current = false;
      setSampleBusy(false);
      setBusy(false);
    }
  }, [enterSession, session, t.locale]);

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

  const applyDemo = useCallback((current: Session, action: string) => {
    try {
      const { session: next, stored } = stepDemo(current, action, t.locale);
      clearQueued();
      setQueued(null);
      setActionError(null);
      commit(next, next.feedback && current.question
        ? { question: current.question, selectedOptionId: action, feedback: next.feedback } : null, stored);
      refreshLocalHistory();
      if (action !== 'next') bumpProgress();
    } catch (e) {
      setActionError({ error: toApiError(e), retry: null });
    }
  }, [commit, t.locale]);

  const submitAnswer = useCallback(
    async (optionId: string) => {
      if (!session?.question || inFlight.current || pending) return;
      if (session.mode === 'sample') return applyDemo(session, optionId);
      const question = session.question;
      if (isOffline()) {
        queue(session.sessionToken, { kind: 'answer', optionId });
        return;
      }
      inFlight.current = true;
      setBusy(true);
      setActionError(null);
      try {
        const next = await api.answer({
          sessionToken: session.sessionToken,
          questionId: question.id,
          optionId,
        });
        clearQueued();
        setQueued(null);
        commit(next, next.feedback ? { question, selectedOptionId: optionId, feedback: next.feedback } : null);
        bumpProgress();
      } catch (e) {
        const err = toApiError(e);
        if (err.code === 'NETWORK_ERROR' && isOffline()) queue(session.sessionToken, { kind: 'answer', optionId });
        else setActionError({ error: err, retry: { kind: 'answer', optionId } });
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [session, pending, commit, queue, applyDemo],
  );

  const continueAfterFeedback = useCallback(() => {
    if (!session) return;
    commit(session, null);
    setActionError(null);
  }, [session, commit]);

  const startRetest = useCallback(async () => {
    if (!session || session.stage !== 'remediation' || inFlight.current) return;
    if (session.mode === 'sample') return applyDemo(session, 'next');
    if (isOffline()) {
      queue(session.sessionToken, { kind: 'continue' });
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setActionError(null);
    try {
      const next = await api.continueSession({ sessionToken: session.sessionToken });
      clearQueued();
      setQueued(null);
      commit(next, null);
    } catch (e) {
      const err = toApiError(e);
      if (err.code === 'NETWORK_ERROR' && isOffline()) queue(session.sessionToken, { kind: 'continue' });
      else setActionError({ error: err, retry: { kind: 'continue' } });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [session, commit, queue, applyDemo]);

  const retry = useCallback(
    (r: Retry) => {
      if (r.kind === 'sample') void startSample();
      else if (r.kind === 'answer') void submitAnswer(r.optionId);
      else void startRetest();
    },
    [startSample, submitAnswer, startRetest],
  );

  // Back online: send the step that was kept on this device.
  useEffect(() => {
    if (!queued) return;
    const flush = () => retry(queued);
    window.addEventListener('online', flush);
    if (navigator.onLine || session?.mode === 'sample') flush();
    return () => window.removeEventListener('online', flush);
  }, [queued, retry, session]);

  // Saved history refreshes when the connection returns.
  useEffect(() => {
    const onOnline = () => {
      void refreshHistory();
      api.getStatus().then(data => setStatus({ kind: 'ok', data })).catch(() => {});
    };
    const synced = () => { refreshLocalHistory(); void refreshHistory(); };
    window.addEventListener('online', onOnline);
    window.addEventListener('mindtrace:synced', synced);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('mindtrace:synced', synced);
    };
  }, []);

  const newLesson = useCallback((opts?: { openLive?: boolean }) => {
    clearProgress();
    clearQueued();
    setQueued(null);
    setSession(null);
    setPending(null);
    setActionError(null);
    setSampleError(null);
    setSaved(null);
    setOpenLive(!!opts?.openLive);
    navigate('diagnostic');
  }, []);

  const clearDevice = useCallback(() => {
    clearProgress();
    clearQueued();
    clearRuns();
    clearHistoryCopy();
    clearDays();
    setQueued(null);
    setSession(null);
    setPending(null);
    setActionError(null);
    setSaved(null);
  }, []);

  // What the learner reads: the built-in sample follows the interface language. Actions and
  // storage keep using the server's session as sent.
  const shown = useMemo(() => localizeSession(session, t.locale), [session, t.locale]);
  const shownPending = useMemo(() => localizePending(pending, session, t.locale), [pending, session, t.locale]);

  const app: AppApi = {
    session: shown,
    pending: shownPending,
    saved,
    busy,
    actionError,
    queued,
    sampleBusy,
    sampleError,
    live: status,
    openLive,
    startSample: () => void startSample(),
    analyzeLive,
    submitAnswer: (id) => void submitAnswer(id),
    continueAfterFeedback,
    startRetest: () => void startRetest(),
    retry,
    dismissError: () => setActionError(null),
    newLesson,
    clearDevice,
  };

  let content: ReactNode = null;
  if (booted && route === 'landing') {
    content = (
      <Landing
        status={status}
        resumable={shown}
        sampleBusy={sampleBusy}
        sampleError={sampleError}
        onStartSample={() => void startSample()}
        onAnalyze={analyzeLive}
        onResume={() => navigate('diagnostic')}
        onDiscard={() => newLesson()}
        onPractice={() => navigate('practice')}
        onOpenApp={() => navigate('overview')}
      />
    );
  } else if (booted) {
    const view =
      route === 'overview' ? (
        <OverviewView app={app} />
      ) : route === 'learning' ? (
        <LearningView app={app} />
      ) : route === 'map' ? (
        <MapView app={app} />
      ) : route === 'diagnostic' ? (
        <DiagnosticView key={openLive ? 'live' : 'start'} app={app} />
      ) : route === 'practice' ? (
        <PracticeView />
      ) : route === 'progress' ? (
        <ProgressView app={app} />
      ) : (
        <SettingsView app={app} />
      );
    content = (
      <AppShell route={route} session={shown}>
        {view}
      </AppShell>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <a className="skiplink" href="#main">
        {t.common.skip}
      </a>
      {content}
      <ConnectionToast />
    </MotionConfig>
  );
}
