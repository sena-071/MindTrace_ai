'use client';

import { BookOpen, Lightbulb, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Remediation, Session } from '@/lib/client/types';
import { conceptLabel, KIND_LABEL } from '@/lib/client/vocabulary';
import { MathText } from './MathText';
import { Button } from './ui';

function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <p key={i}>
            <MathText text={p} />
          </p>
        ))}
    </>
  );
}

export function RemediationCard({
  session,
  remediation,
  busy,
  onStartRetest,
}: {
  session: Session;
  remediation: Remediation;
  busy: boolean;
  onStartRetest: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [remediation.conceptId]);

  const label = conceptLabel(session, remediation.conceptId);
  // The answers that led here: incorrect attempts, most recent last.
  const reasons = session.attempts.filter((a) => !a.isCorrect).slice(-3);

  return (
    <article className="lesson" aria-labelledby="lesson-title">
      <header className="qcard__head">
        <span className="kindtag kindtag--lesson">
          <BookOpen size={15} aria-hidden="true" />
          Mini-lesson
        </span>
      </header>
      <h2 id="lesson-title" className="lesson__title" tabIndex={-1} ref={headingRef}>
        Let&apos;s strengthen {label}
      </h2>
      {remediation.title && remediation.title.trim().toLowerCase() !== label.toLowerCase() ? (
        <p className="lesson__sub">
          <MathText text={remediation.title} />
        </p>
      ) : null}

      {reasons.length > 0 ? (
        <section className="lesson__why" aria-label="Why this lesson">
          <h3>Why this lesson</h3>
          <ul>
            {reasons.map((a, i) => (
              <li key={`${a.questionId}-${i}`}>
                <X size={14} aria-hidden="true" />
                <span>
                  <strong>
                    {KIND_LABEL[a.kind]} on {conceptLabel(session, a.conceptId)}.
                  </strong>{' '}
                  <MathText text={a.evidence} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="lesson__body">
        <Paragraphs text={remediation.explanation} />
      </div>

      <section className="worked" aria-labelledby="worked-title">
        <h3 id="worked-title">Worked example</h3>
        <div className="worked__body">
          {remediation.workedExample
            .split('\n')
            .map((line) => line.trimEnd())
            .filter((line, i, arr) => line || (i > 0 && arr[i - 1]))
            .map((line, i) => (
              <p key={i}>
                <MathText text={line} />
              </p>
            ))}
        </div>
      </section>

      <p className="takeaway">
        <Lightbulb size={18} aria-hidden="true" />
        <span>
          <span className="takeaway__label">Keep this in mind</span>
          <MathText text={remediation.takeaway} />
        </span>
      </p>

      <div className="qcard__actions">
        <Button onClick={onStartRetest} busy={busy} busyLabel="Loading a new question">
          Try a new question
        </Button>
        <span className="hint">A fresh question on {label}. Your answer updates the map.</span>
      </div>
    </article>
  );
}
