'use client';

import { Check, Map as MapIcon } from 'lucide-react';
import { useCallback, useState, type ReactNode } from 'react';
import type { ApiError } from '@/lib/client/api';
import type { PendingFeedback } from '@/lib/client/storage';
import type { Session } from '@/lib/client/types';
import { errorText, useT, type Phase } from '@/lib/client/i18n';
import { phaseOf } from '@/lib/client/vocabulary';
import { ConceptDetails, ConceptList, LearningMap } from './LearningMap';
import { QuestionCard } from './QuestionCard';
import { RemediationCard } from './RemediationCard';
import { ReportView } from './ReportView';
import { Button, Notice } from './ui';

export type Retry = { kind: 'sample' } | { kind: 'answer'; optionId: string } | { kind: 'continue' };
export type ActionError = { error: ApiError; retry: Retry | null };

// The three stages promised on the landing page.
const JOURNEY: Phase[] = ['diagnose', 'relearn', 'trace'];

export function Workspace({
  session,
  pending,
  busy,
  actionError,
  queued = null,
  head,
  onSubmitAnswer,
  onContinue,
  onStartRetest,
  onPracticeAgain,
  onNewLesson,
  onRetry,
  onDismissError,
}: {
  session: Session;
  pending: PendingFeedback | null;
  busy: boolean;
  actionError: ActionError | null;
  /** A step saved offline, sent when the connection returns. */
  queued?: Retry | null;
  /** Page heading and actions, rendered above the progress strip. */
  head: ReactNode;
  onSubmitAnswer: (optionId: string) => void;
  onContinue: () => void;
  onStartRetest: () => void;
  onPracticeAgain: (() => void) | null;
  onNewLesson: (opts?: { openLive?: boolean }) => void;
  onRetry: (retry: Retry) => void;
  onDismissError: () => void;
}) {
  const t = useT();

  // The concept under investigation, from server state only.
  const focusId =
    pending?.question.conceptId ??
    (session.stage === 'question'
      ? (session.question?.conceptId ?? session.focusConceptId)
      : session.stage === 'remediation'
        ? (session.remediation?.conceptId ?? session.suspectedGapId)
        : null);

  // The details panel follows the concept under investigation; a concept the learner picks
  // stays selected until the investigation moves on.
  const [picked, setPicked] = useState<{ id: string; whileFocus: string | null } | null>(null);
  const selectedId =
    picked && picked.whileFocus === focusId ? picked.id : (focusId ?? session.lesson.targetConceptId ?? null);
  const select = useCallback((id: string) => setPicked({ id, whileFocus: focusId }), [focusId]);
  const complete = session.stage === 'complete' && !pending;

  const showQuestion = pending ? pending.question : session.stage === 'question' ? session.question : null;
  const phase = phaseOf(session, pending?.question.kind);
  const stageIndex = Math.max(0, JOURNEY.indexOf(phase));
  const queuedOptionId = queued?.kind === 'answer' ? queued.optionId : null;
  const waitingRetest = queued?.kind === 'continue' && session.stage === 'remediation';

  return (
    <div className="ws">
      {head}

      <div className="ws__progress">
        <div className="ws__progress-inner">
          <p className="sr-only" aria-live="polite">
            {t.phaseNow[phase]}
          </p>
          <ol className="journey" aria-label={t.ws.stages}>
            {JOURNEY.map((j, i) => (
              <li
                key={j}
                className={`journey__step${i === stageIndex ? ' is-current' : i < stageIndex ? ' is-done' : ''}`}
                aria-current={i === stageIndex ? 'step' : undefined}
              >
                <span className="journey__dot" aria-hidden="true">
                  {i < stageIndex ? <Check size={12} strokeWidth={3} /> : i + 1}
                </span>
                {t.phase[j]}
              </li>
            ))}
          </ol>
          <div className="mastery" aria-hidden="true">
            {session.lesson.concepts.map((c) => (
              <span key={c.id} className={`mastery__seg mastery__seg--${c.status}`} title={`${c.label}: ${t.status[c.status]}`} />
            ))}
          </div>
          <dl className="counts">
            <div>
              <dt>{t.ws.answered}</dt>
              <dd>{t.num(session.progress.answered)}</dd>
            </div>
            <div>
              <dt>{t.ws.mastered}</dt>
              <dd>
                {t.num(session.progress.mastered)}
                <span className="counts__of"> {t.ws.of(t.num(session.progress.total))}</span>
              </dd>
            </div>
          </dl>
          <a className="ws__maplink" href="#learning-map">
            <MapIcon size={16} aria-hidden="true" />
            {t.ws.map}
          </a>
        </div>
      </div>

      <div className={`ws__grid${complete ? ' ws__grid--report' : ''}`}>
        <section className="panel panel--active" aria-label={complete ? t.ws.report : t.ws.currentStep}>
          {actionError ? (
            <Notice
              title={
                actionError.error.isSessionLost
                  ? t.ws.sessionLost
                  : errorText(t, actionError.error.code, actionError.error.message)
              }
              actions={
                actionError.error.isSessionLost ? (
                  <Button onClick={() => onNewLesson()}>{t.ws.startNew}</Button>
                ) : (
                  <>
                    {actionError.retry ? (
                      <Button
                        onClick={() => actionError.retry && onRetry(actionError.retry)}
                        busy={busy}
                        busyLabel={t.ws.retrying}
                      >
                        {t.common.tryAgain}
                      </Button>
                    ) : null}
                    <Button variant="quiet" onClick={onDismissError}>
                      {t.common.dismiss}
                    </Button>
                  </>
                )
              }
            >
              {actionError.error.isSessionLost ? t.ws.sessionLostBody : t.ws.kept}
            </Notice>
          ) : null}

          {actionError?.error.isSessionLost ? null : showQuestion ? (
            <QuestionCard
              key={showQuestion.id}
              session={session}
              question={showQuestion}
              pending={pending}
              busy={busy}
              queuedOptionId={queuedOptionId}
              onSubmit={onSubmitAnswer}
              onContinue={onContinue}
            />
          ) : session.stage === 'remediation' && session.remediation ? (
            <RemediationCard
              session={session}
              remediation={session.remediation}
              busy={busy}
              waitingForNetwork={waitingRetest}
              onStartRetest={onStartRetest}
            />
          ) : complete ? (
            <ReportView
              session={session}
              onSelectConcept={select}
              onPracticeAgain={onPracticeAgain}
              onNewLesson={() => onNewLesson({ openLive: true })}
              busy={busy}
            />
          ) : (
            <Notice tone="info" title={t.ws.nothing}>
              {t.ws.nothingBody}
            </Notice>
          )}
        </section>

        <section className="panel panel--map" id="learning-map" aria-labelledby="map-title">
          <div className="panel__head">
            <h2 id="map-title" className="panel__title">
              {complete ? t.ws.finalMap : t.ws.learningMap}
            </h2>
            {session.lesson.summary ? (
              <p className="panel__lede" dir="auto">
                {session.lesson.summary}
              </p>
            ) : null}
            {session.mode === 'live' ? <p className="panel__caveat">{t.ws.liveCaveat}</p> : null}
          </div>
          <LearningMap session={session} focusId={complete ? null : focusId} selectedId={selectedId} onSelect={select} />
          <ConceptDetails session={session} conceptId={selectedId} focusId={complete ? null : focusId} onSelect={select} />
          <ConceptList session={session} focusId={complete ? null : focusId} selectedId={selectedId} onSelect={select} />
        </section>
      </div>
    </div>
  );
}
