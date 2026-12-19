'use client';

import { Check, CircleHelp, CloudOff, Microscope, RotateCcw, Route } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import type { PendingFeedback } from '@/lib/client/storage';
import type { Question, Session } from '@/lib/client/types';
import { useT, type Messages } from '@/lib/client/i18n';
import { conceptLabel } from '@/lib/client/vocabulary';
import { MathText } from './MathText';
import { Button, StatusIcon } from './ui';

const KIND_ICON = {
  diagnostic: CircleHelp,
  probe: Microscope,
  retest: RotateCcw,
} as const;

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** What happens after the learner presses Continue, read from the server's response. */
function nextStep(t: Messages, session: Session, pending: PendingFeedback) {
  const submittedConcept = pending.question.conceptId;
  if (session.stage === 'remediation') {
    const gap = conceptLabel(session, session.remediation?.conceptId ?? session.suspectedGapId);
    return { note: gap ? t.q.noteGap(gap) : t.q.noteLesson, action: t.q.actOpenLesson };
  }
  if (session.stage === 'complete') {
    return { note: t.q.noteLast, action: t.q.actReport };
  }
  const next = session.question;
  if (!next) return { note: '', action: t.q.actContinue };
  if (next.kind === 'probe' && !pending.feedback.isCorrect) {
    return { note: t.q.noteProbe, action: t.q.actProbe };
  }
  if (next.kind === 'probe') {
    return { note: t.q.noteProbeNext(conceptLabel(session, next.conceptId)), action: t.q.actNext };
  }
  if (next.kind === 'retest' && next.conceptId === submittedConcept) {
    return { note: t.q.noteOneMore(conceptLabel(session, next.conceptId)), action: t.q.actNext };
  }
  if (next.kind === 'retest') {
    return { note: t.q.noteBackTo(conceptLabel(session, next.conceptId)), action: t.q.actNext };
  }
  return { note: '', action: t.q.actNext };
}

export function QuestionCard({
  session,
  question,
  pending,
  busy,
  queuedOptionId = null,
  onSubmit,
  onContinue,
}: {
  session: Session;
  question: Question;
  pending: PendingFeedback | null;
  busy: boolean;
  /** An answer saved offline for this question, waiting for the connection. */
  queuedOptionId?: string | null;
  onSubmit: (optionId: string) => void;
  onContinue: () => void;
}) {
  const t = useT();
  const reduce = useReducedMotion();
  const groupName = useId();
  const [choice, setChoice] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLHeadingElement>(null);
  const feedbackBoxRef = useRef<HTMLElement>(null);

  const submitted = pending && pending.question.id === question.id ? pending : null;
  const selected = submitted ? submitted.selectedOptionId : (queuedOptionId ?? choice);

  // Each question mounts fresh (keyed by id): bring focus to it unless feedback is showing.
  useEffect(() => {
    if (!submitted) headingRef.current?.focus({ preventScroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Feedback arrived: move focus to it so it is read and Continue is one Tab away.
  useEffect(() => {
    if (!submitted) return;
    feedbackRef.current?.focus({ preventScroll: true });
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    feedbackBoxRef.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [submitted]);

  const Icon = KIND_ICON[question.kind];
  const questionNumber = submitted ? session.progress.answered : session.progress.answered + 1;
  const step = submitted ? nextStep(t, session, submitted) : null;
  const fb = submitted?.feedback;

  return (
    <article className="qcard" aria-labelledby="q-concept">
      <header className="qcard__head">
        <span className={`kindtag kindtag--${question.kind}`}>
          <Icon size={15} aria-hidden="true" />
          {t.kind[question.kind]}
        </span>
        <span className="qcard__count">{t.q.number(Math.max(1, questionNumber))}</span>
      </header>

      <h2 id="q-concept" className="qcard__concept" tabIndex={-1} ref={headingRef}>
        {conceptLabel(session, question.conceptId)}
      </h2>
      <p className="qcard__prompt" id={`${groupName}-prompt`} dir="auto">
        <MathText text={question.prompt} />
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (choice && !busy && !submitted) onSubmit(choice);
        }}
      >
        <fieldset
          className="options"
          disabled={!!submitted || busy || !!queuedOptionId}
          aria-describedby={`${groupName}-prompt`}
        >
          <legend className="sr-only">{t.q.choose}</legend>
          {question.options.map((opt, i) => {
            const isSelected = selected === opt.id;
            const isCorrect = !!fb && fb.correctOptionId === opt.id;
            const isWrongPick = !!fb && isSelected && !fb.isCorrect;
            const state = isCorrect ? 'correct' : isWrongPick ? 'missed' : isSelected ? 'selected' : 'idle';
            return (
              <label key={opt.id} className={`option option--${state}`}>
                <input
                  type="radio"
                  name={groupName}
                  value={opt.id}
                  checked={isSelected}
                  onChange={() => setChoice(opt.id)}
                  className="option__input"
                />
                <span className="option__letter" aria-hidden="true">
                  {LETTERS[i] ?? i + 1}
                </span>
                <span className="option__text">
                  <MathText text={opt.text} />
                </span>
                {fb && (isCorrect || isSelected) ? (
                  <span className="option__tag">
                    {isCorrect ? <Check size={14} aria-hidden="true" /> : null}
                    {isCorrect && isSelected ? t.q.yourAnswerCorrect : isCorrect ? t.q.correctAnswer : t.q.yourAnswer}
                  </span>
                ) : null}
              </label>
            );
          })}
        </fieldset>

        {queuedOptionId && !submitted ? (
          <div className="queued" role="status">
            <CloudOff size={18} aria-hidden="true" />
            <div>
              <p className="queued__title">{t.q.queuedTitle}</p>
              <p className="queued__body">{t.q.queuedBody}</p>
            </div>
          </div>
        ) : !submitted ? (
          <div className="qcard__actions">
            <Button type="submit" disabled={!choice} busy={busy} busyLabel={t.q.checking}>
              {t.q.submit}
            </Button>
            {!choice && !busy ? <span className="hint">{t.q.chooseHint}</span> : null}
          </div>
        ) : null}
      </form>

      <AnimatePresence initial={false}>
        {submitted && fb && step ? (
          <motion.section
            key={`fb-${question.id}`}
            ref={feedbackBoxRef}
            className={`feedback ${fb.isCorrect ? 'feedback--ok' : 'feedback--miss'}`}
            aria-labelledby="fb-title"
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <h3 id="fb-title" className="feedback__title" tabIndex={-1} ref={feedbackRef}>
              <span className="feedback__medal" aria-hidden="true">
                {fb.isCorrect ? <Check size={18} strokeWidth={2.6} /> : <Route size={18} strokeWidth={2.2} />}
              </span>
              {fb.isCorrect ? t.q.right : t.q.notQuite}
            </h3>
            {!fb.isCorrect ? (
              <p className="feedback__answer">
                <span className="feedback__answer-label">{t.q.correctAnswer}</span>
                <MathText text={question.options.find((o) => o.id === fb.correctOptionId)?.text ?? ''} />
              </p>
            ) : null}
            <p className="feedback__text" dir="auto">
              <MathText text={fb.explanation} />
            </p>
            {(() => {
              const c = session.lesson.concepts.find((x) => x.id === question.conceptId);
              return c ? (
                <p className="feedback__map">
                  <StatusIcon status={c.status} size={15} />
                  {t.q.mapChange(c.label, t.status[c.status])}
                </p>
              ) : null;
            })()}
            {step.note ? <p className="feedback__next">{step.note}</p> : null}
            <div className="qcard__actions">
              <Button onClick={onContinue}>
                {step.action}
              </Button>
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>
    </article>
  );
}
