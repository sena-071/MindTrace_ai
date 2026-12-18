'use client';

import { CloudOff, HardDrive, Map as MapIcon, Plus } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { ApiError } from '@/lib/client/api';
import type { PendingFeedback } from '@/lib/client/storage';
import type { Session } from '@/lib/client/types';
import { MODE_LABEL, phaseLabel } from '@/lib/client/vocabulary';
import { Wordmark } from './BrandMark';
import { ConfirmDialog } from './ConfirmDialog';
import { ConceptDetails, ConceptList, LearningMap } from './LearningMap';
import { QuestionCard } from './QuestionCard';
import { RemediationCard } from './RemediationCard';
import { ReportView } from './ReportView';
import { Button, Notice } from './ui';

export type Retry = { kind: 'sample' } | { kind: 'answer'; optionId: string } | { kind: 'continue' };
export type ActionError = { error: ApiError; retry: Retry | null };

export function Workspace({
  session,
  pending,
  saved,
  busy,
  actionError,
  onSubmitAnswer,
  onContinue,
  onStartRetest,
  onPracticeAgain,
  onNewLesson,
  onHome,
  onRetry,
  onDismissError,
}: {
  session: Session;
  pending: PendingFeedback | null;
  saved: boolean | null;
  busy: boolean;
  actionError: ActionError | null;
  onSubmitAnswer: (optionId: string) => void;
  onContinue: () => void;
  onStartRetest: () => void;
  onPracticeAgain: () => void;
  onNewLesson: (opts?: { openLive?: boolean }) => void;
  onHome: () => void;
  onRetry: (retry: Retry) => void;
  onDismissError: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);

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

  const requestNewLesson = () => {
    if (session.stage === 'complete') onNewLesson();
    else setConfirmOpen(true);
  };

  const showQuestion = pending ? pending.question : session.stage === 'question' ? session.question : null;

  return (
    <div className="ws">
      <header className="ws__bar">
        <div className="ws__bar-inner">
          <button type="button" className="ws__brand" onClick={onHome} aria-label="MindTrace AI home">
            <Wordmark />
          </button>
          <div className="ws__lesson">
            <p className="ws__title" title={session.lesson.title}>
              {session.lesson.title}
            </p>
            <p className="ws__meta">
              <span className={`modetag modetag--${session.mode}`}>{MODE_LABEL[session.mode]}</span>
              {session.lesson.subject ? <span className="ws__subject">{session.lesson.subject}</span> : null}
            </p>
          </div>
          <div className="ws__tools">
            <span className={`savestate ${saved ? 'is-saved' : 'is-unsaved'}`} role="status">
              {saved ? (
                <>
                  <HardDrive size={15} aria-hidden="true" />
                  Saved on this device
                </>
              ) : saved === false ? (
                <>
                  <CloudOff size={15} aria-hidden="true" />
                  Not saved: browser storage is unavailable
                </>
              ) : null}
            </span>
            <Button variant="secondary" onClick={requestNewLesson} icon={<Plus size={16} aria-hidden="true" />}>
              New lesson
            </Button>
          </div>
        </div>
      </header>

      <div className="ws__progress">
        <div className="ws__progress-inner">
          <p className="phase" aria-live="polite">
            {phaseLabel(session, pending?.question.kind)}
          </p>
          <dl className="counts">
            <div>
              <dt>Answered</dt>
              <dd>{session.progress.answered}</dd>
            </div>
            <div>
              <dt>Mastered</dt>
              <dd>
                {session.progress.mastered}
                <span className="counts__of"> of {session.progress.total}</span>
              </dd>
            </div>
          </dl>
          <a className="ws__maplink" href="#learning-map">
            <MapIcon size={16} aria-hidden="true" />
            Map
          </a>
        </div>
      </div>

      <main className={`ws__grid${complete ? ' ws__grid--report' : ''}`} id="main">
        <section className="panel panel--active" aria-label={complete ? 'Report' : 'Current step'}>
          {actionError ? (
            <Notice
              title={
                actionError.error.isSessionLost
                  ? 'This session is no longer available on the server.'
                  : actionError.error.message
              }
              actions={
                actionError.error.isSessionLost ? (
                  <Button onClick={() => onNewLesson()}>Start a new lesson</Button>
                ) : (
                  <>
                    {actionError.retry ? (
                      <Button
                        onClick={() => actionError.retry && onRetry(actionError.retry)}
                        busy={busy}
                        busyLabel="Retrying"
                      >
                        Try again
                      </Button>
                    ) : null}
                    <Button variant="quiet" onClick={onDismissError}>
                      Dismiss
                    </Button>
                  </>
                )
              }
            >
              {actionError.error.isSessionLost
                ? 'Server sessions are temporary. Your saved progress on this device can’t be continued, but you can start again in one click.'
                : 'Your answers so far are kept.'}
            </Notice>
          ) : null}

          {actionError?.error.isSessionLost ? null : showQuestion ? (
            <QuestionCard
              key={showQuestion.id}
              session={session}
              question={showQuestion}
              pending={pending}
              busy={busy}
              onSubmit={onSubmitAnswer}
              onContinue={onContinue}
            />
          ) : session.stage === 'remediation' && session.remediation ? (
            <RemediationCard
              session={session}
              remediation={session.remediation}
              busy={busy}
              onStartRetest={onStartRetest}
            />
          ) : complete ? (
            <ReportView
              session={session}
              onSelectConcept={select}
              onPracticeAgain={session.mode === 'sample' ? onPracticeAgain : null}
              onNewLesson={() => onNewLesson({ openLive: true })}
              busy={busy}
            />
          ) : (
            <Notice tone="info" title="Nothing to answer right now.">
              The server returned no question for this step. Start a new lesson to continue.
            </Notice>
          )}
        </section>

        <section className="panel panel--map" id="learning-map" aria-labelledby="map-title">
          <div className="panel__head">
            <h2 id="map-title" className="panel__title">
              {complete ? 'Final map' : 'Learning map'}
            </h2>
            {session.lesson.summary ? <p className="panel__lede">{session.lesson.summary}</p> : null}
            {session.mode === 'live' ? (
              <p className="panel__caveat">
                Groq generated this map and its questions from your text. Generated content can contain
                mistakes, so check anything surprising against your course material.
              </p>
            ) : null}
          </div>
          <LearningMap session={session} focusId={complete ? null : focusId} selectedId={selectedId} onSelect={select} />
          <ConceptDetails session={session} conceptId={selectedId} focusId={complete ? null : focusId} onSelect={select} />
          <ConceptList session={session} focusId={complete ? null : focusId} selectedId={selectedId} onSelect={select} />
        </section>
      </main>

      <ConfirmDialog
        open={confirmOpen}
        title="Leave this lesson?"
        body="Your progress in this lesson will be cleared from this device."
        confirmLabel="Start a new lesson"
        cancelLabel="Keep going"
        onConfirm={() => {
          setConfirmOpen(false);
          onNewLesson();
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
