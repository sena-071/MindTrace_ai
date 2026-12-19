'use client';

import { motion, useReducedMotion } from 'motion/react';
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
        <Distribute text={remediation.workedExample} label={t.lesson.distribute} />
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

const CELL = 40;

/**
 * For a distribution example ("2(x + 5) = 2 × x + 2 × 5 = 2x + 10"), the outside factor is
 * drawn reaching both terms inside the parentheses, then the expanded result appears.
 */
function Distribute({ text, label }: { text: string; label: string }) {
  const reduce = useReducedMotion();
  const m = /(\d+)\s*\(\s*([a-z])\s*\+\s*(\d+)\s*\)\s*=\s*\1\s*×\s*\2/i.exec(text);
  if (!m) return null;
  const [, a, v, b] = m;
  const cells = [a, '(', v, '+', b, ')'];
  const cx = (i: number) => i * CELL + CELL / 2;
  const arc = (to: number) => `M ${cx(0)} 34 C ${cx(0)} 4, ${cx(to)} 4, ${cx(to)} 34`;
  const ease = [0.22, 1, 0.36, 1] as const;
  return (
    <figure className="dist" dir="ltr" aria-label={label}>
      <svg className="dist__arcs" width={CELL * cells.length} height={40} viewBox={`0 0 ${CELL * cells.length} 40`} aria-hidden="true">
        {[2, 4].map((to, i) => (
          <motion.path
            key={to}
            d={arc(to)}
            fill="none"
            strokeWidth={2.4}
            strokeLinecap="round"
            className={`dist__arc dist__arc--${i}`}
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.55, delay: 0.25 + i * 0.45, ease }}
          />
        ))}
      </svg>
      <div className="dist__row" aria-hidden="true">
        {cells.map((c, i) => (
          <span key={i} className={`dist__cell${i === 0 ? ' dist__cell--factor' : i === 2 || i === 4 ? ' dist__cell--term' : ''}`}>
            {c}
          </span>
        ))}
      </div>
      <motion.p
        className="dist__out math"
        initial={reduce ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 1.25, ease }}
      >
        = <b>{a}</b> × {v} + <b>{a}</b> × {b} = {a}
        {v} + {Number(a) * Number(b)}
      </motion.p>
    </figure>
  );
}
