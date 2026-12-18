'use client';

import { Check, CircleHelp, Microscope, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import type { PendingFeedback } from '@/lib/client/storage';
import type { Question, Session } from '@/lib/client/types';
import { conceptLabel, KIND_LABEL, statusSentence } from '@/lib/client/vocabulary';
import { MathText } from './MathText';
import { Button } from './ui';

const KIND_ICON = {
  diagnostic: CircleHelp,
  probe: Microscope,
  retest: RotateCcw,
} as const;

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** What happens after the learner presses Continue, read from the server's response. */
function nextStep(session: Session, pending: PendingFeedback) {
  const submittedConcept = pending.question.conceptId;
  if (session.stage === 'remediation') {
    const gap = conceptLabel(session, session.remediation?.conceptId ?? session.suspectedGapId);
    return {
      note: gap
        ? `Your answers point to ${gap} as the place to strengthen. A short lesson comes next.`
        : 'A short lesson comes next.',
      action: 'Open the mini-lesson',
    };
  }
  if (session.stage === 'complete') {
    return { note: 'That was the last question in this session.', action: 'See your learning trace' };
  }
  const next = session.question;
  if (!next) return { note: '', action: 'Continue' };
  if (next.kind === 'probe' && !pending.feedback.isCorrect) {
    return {
      note: "Let's check a prerequisite before deciding where the difficulty is.",
      action: 'Check the prerequisite',
    };
  }
  if (next.kind === 'probe') {
    return { note: `Next, a check on ${conceptLabel(session, next.conceptId)}.`, action: 'Next question' };
  }
  if (next.kind === 'retest' && next.conceptId === submittedConcept) {
    return {
      note: `One more question on ${conceptLabel(session, next.conceptId)} to confirm it holds.`,
      action: 'Next question',
    };
  }
  if (next.kind === 'retest') {
    return {
      note: `Next, back to ${conceptLabel(session, next.conceptId)}.`,
      action: 'Next question',
    };
  }
  return { note: '', action: 'Next question' };
}

export function QuestionCard({
  session,
  question,
  pending,
  busy,
  onSubmit,
  onContinue,
}: {
  session: Session;
  question: Question;
  pending: PendingFeedback | null;
  busy: boolean;
  onSubmit: (optionId: string) => void;
  onContinue: () => void;
}) {
  const reduce = useReducedMotion();
  const groupName = useId();
  const [choice, setChoice] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLHeadingElement>(null);
  const feedbackBoxRef = useRef<HTMLElement>(null);

  const submitted = pending && pending.question.id === question.id ? pending : null;
  const selected = submitted ? submitted.selectedOptionId : choice;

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
  const step = submitted ? nextStep(session, submitted) : null;
  const fb = submitted?.feedback;
  const tells = submitted ? statusSentence(session, question.conceptId) : '';

  return (
    <article className="qcard" aria-labelledby="q-concept">
      <header className="qcard__head">
        <span className={`kindtag kindtag--${question.kind}`}>
          <Icon size={15} aria-hidden="true" />
          {KIND_LABEL[question.kind]}
        </span>
        <span className="qcard__count">Question {Math.max(1, questionNumber)}</span>
      </header>

      <h2 id="q-concept" className="qcard__concept" tabIndex={-1} ref={headingRef}>
        {conceptLabel(session, question.conceptId)}
      </h2>
      <p className="qcard__prompt" id={`${groupName}-prompt`}>
        <MathText text={question.prompt} />
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (choice && !busy && !submitted) onSubmit(choice);
        }}
      >
        <fieldset className="options" disabled={!!submitted || busy} aria-describedby={`${groupName}-prompt`}>
          <legend className="sr-only">Choose one answer</legend>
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
                    {isCorrect && isSelected
                      ? 'Your answer, correct'
                      : isCorrect
                        ? 'Correct answer'
                        : 'Your answer'}
                  </span>
                ) : null}
              </label>
            );
          })}
        </fieldset>

        {!submitted ? (
          <div className="qcard__actions">
            <Button type="submit" disabled={!choice} busy={busy} busyLabel="Checking your answer">
              Submit answer
            </Button>
            {!choice && !busy ? <span className="hint">Choose an answer to submit.</span> : null}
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
              {fb.isCorrect ? 'That’s right' : 'Not quite'}
            </h3>
            <p className="feedback__text">
              <MathText text={fb.explanation} />
            </p>
            {tells ? (
              <p className="feedback__evidence">
                <span className="feedback__evidence-label">What this tells us</span>
                {tells}
              </p>
            ) : null}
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
