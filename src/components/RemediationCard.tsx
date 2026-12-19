'use client';

import { BookOpen, Lightbulb, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Remediation, Session } from '@/lib/client/types';
import { useT } from '@/lib/client/i18n';
import { conceptLabel, evidenceDetail } from '@/lib/client/vocabulary';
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
          <p key={i} dir="auto">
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
  waitingForNetwork = false,
  onStartRetest,
}: {
  session: Session;
  remediation: Remediation;
  busy: boolean;
  /** Offline: the new question is requested automatically once the connection returns. */
  waitingForNetwork?: boolean;
  onStartRetest: () => void;
}) {
  const t = useT();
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
          {t.lesson.tag}
        </span>
      </header>
      <h2 id="lesson-title" className="lesson__title" tabIndex={-1} ref={headingRef}>
        {t.lesson.title(label)}
      </h2>
      {remediation.title && remediation.title.trim().toLowerCase() !== label.toLowerCase() ? (
        <p className="lesson__sub" dir="auto">
          <MathText text={remediation.title} />
        </p>
      ) : null}

      {reasons.length > 0 ? (
        <section className="lesson__why" aria-label={t.lesson.why}>
          <h3>{t.lesson.why}</h3>
          <ul>
            {reasons.map((a, i) => (
              <li key={`${a.questionId}-${i}`}>
                <X size={14} aria-hidden="true" />
                <span dir="auto">
                  <span className="sr-only">{t.lesson.notCorrect}</span>
                  {conceptLabel(session, a.conceptId)}: <MathText text={evidenceDetail(session, a)} />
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
        <h3 id="worked-title">{t.lesson.worked}</h3>
        <div className="worked__body">
          {remediation.workedExample
            .split('\n')
            .map((line) => line.trimEnd())
            .filter((line, i, arr) => line || (i > 0 && arr[i - 1]))
            .map((line, i) => (
              <p key={i} dir="auto">
                <MathText text={line} />
              </p>
            ))}
        </div>
      </section>

      <p className="takeaway">
        <Lightbulb size={18} aria-hidden="true" />
        <span>
          <span className="takeaway__label">{t.lesson.keep}</span>
          <MathText text={remediation.takeaway} />
        </span>
      </p>

      <div className="qcard__actions">
        <Button
          onClick={onStartRetest}
          busy={busy || waitingForNetwork}
          busyLabel={waitingForNetwork ? t.lesson.try : t.lesson.loading}
        >
          {t.lesson.try}
        </Button>
        <span className="hint">{waitingForNetwork ? t.lesson.offlineHint : t.lesson.hint(label)}</span>
      </div>
    </article>
  );
}
