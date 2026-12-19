'use client';

import { Check, Printer, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Concept, ConceptStatus, Session } from '@/lib/client/types';
import { useT } from '@/lib/client/i18n';
import { conceptLabel, evidenceDetail } from '@/lib/client/vocabulary';

type Translator = ReturnType<typeof useT>;
import { MathText } from './MathText';
import { Button, StatusChip, StatusIcon } from './ui';

type Change = { concept: Concept; text: string };

/** Concepts where the evidence moved from incorrect to correct, from attempts only. */
function changesFrom(t: Translator, session: Session): Change[] {
  const out: Change[] = [];
  for (const concept of session.lesson.concepts) {
    const list = session.attempts.filter((a) => a.conceptId === concept.id);
    if (list.length < 2) continue;
    const firstMiss = list.findIndex((a) => !a.isCorrect);
    if (firstMiss === -1) continue;
    const later = list.slice(firstMiss + 1).filter((a) => a.isCorrect).length;
    if (later > 0) {
      out.push({ concept, text: t.report.changeText(t.kindInSentence[list[firstMiss].kind], later) });
    }
  }
  return out;
}

function recommendation(t: Translator, session: Session): string {
  const { concepts, targetConceptId } = session.lesson;
  const by = (s: ConceptStatus) => concepts.filter((c) => c.status === s);
  const target = concepts.find((c) => c.id === targetConceptId);
  const gaps = by('suspected_gap');
  const learning = by('learning');
  const unassessed = by('unassessed');
  const names = (cs: Concept[]) => t.list(cs.map((c) => c.label));

  if (gaps.length) return t.report.recGaps(names(gaps), target ? t.list([target.label]) : t.report.mainGoal);
  if (learning.length) return t.report.recLearning(names(learning));
  if (unassessed.length) return t.report.recUnassessed(names(unassessed), unassessed.length);
  return t.report.recNone;
}

export function ReportView({
  session,
  onSelectConcept,
  onPracticeAgain,
  onNewLesson,
  busy,
}: {
  session: Session;
  onSelectConcept: (id: string) => void;
  onPracticeAgain: (() => void) | null;
  onNewLesson: () => void;
  busy: boolean;
}) {
  const t = useT();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const { concepts } = session.lesson;
  const changes = changesFrom(t, session);
  const groups: { title: string; statuses: ConceptStatus[] }[] = [
    { title: t.report.gMastered, statuses: ['mastered'] },
    { title: t.report.gPractice, statuses: ['suspected_gap', 'learning'] },
    { title: t.report.gUnassessed, statuses: ['unassessed'] },
  ];

  return (
    <article className="report" aria-labelledby="report-title">
      <header className="report__hero">
        <h2 id="report-title" className="report__title" tabIndex={-1} ref={headingRef}>
          {t.report.title}
        </h2>
        <p className="report__summary">
          {t.report.summary(session.progress.answered, session.progress.mastered, session.progress.total)}
        </p>
        <div className="report__meter" aria-hidden="true">
          <p className="report__figure">
            <span className="report__big">{t.num(session.progress.mastered)}</span>
            <span className="report__of">{t.report.ofMastered(session.progress.total)}</span>
          </p>
          <div className="report__bar">
            {concepts.map((c) => (
              <span key={c.id} className={`report__seg report__seg--${c.status}`} title={`${c.label}: ${t.status[c.status]}`} />
            ))}
          </div>
          <ul className="report__tally">
            {(['mastered', 'learning', 'suspected_gap', 'unassessed'] as ConceptStatus[]).map((st) => (
              <li key={st} className={`report__tally-item report__tally-item--${st}`}>
                <StatusIcon status={st} size={14} />
                {t.status[st]}
                <strong>{concepts.filter((c) => c.status === st).length}</strong>
              </li>
            ))}
          </ul>
        </div>
      </header>

      <section className="report__next" aria-labelledby="next-title">
        <h3 id="next-title">{t.report.next}</h3>
        <p>{recommendation(t, session)}</p>
      </section>

      {changes.length > 0 ? (
        <section className="report__block" aria-labelledby="changed-title">
          <h3 id="changed-title">{t.report.changed}</h3>
          <ul className="changes">
            {changes.map((c) => (
              <li key={c.concept.id} className="change">
                <button type="button" className="change__name" dir="auto" onClick={() => onSelectConcept(c.concept.id)}>
                  {c.concept.label}
                </button>
                <StatusChip status={c.concept.status} size="sm" />
                <p className="change__text">{c.text}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="report__block" aria-labelledby="groups-title">
        <h3 id="groups-title" className="sr-only">
          {t.report.byState}
        </h3>
        <div className="groups">
          {groups.map((g) => {
            const list = concepts.filter((c) => g.statuses.includes(c.status));
            if (!list.length) return null;
            return (
              <div key={g.title} className="group">
                <h4>{g.title}</h4>
                <ul>
                  {list.map((c) => (
                    <li key={c.id}>
                      <button type="button" className="group__item" onClick={() => onSelectConcept(c.id)}>
                        <span dir="auto">{c.label}</span>
                        <StatusChip status={c.status} size="sm" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section className="report__block" aria-labelledby="trace-title">
        <h3 id="trace-title">{t.report.trace}</h3>
        {session.attempts.length === 0 ? (
          <p className="muted">{t.report.traceNone}</p>
        ) : (
          <ol className="trace">
            {session.attempts.map((a, i) => (
              <li key={`${a.questionId}-${i}`} className={`trace__item ${a.isCorrect ? 'is-ok' : 'is-miss'}`}>
                <span className="trace__mark" aria-hidden="true">
                  {a.isCorrect ? <Check size={14} /> : <X size={14} />}
                </span>
                <div className="trace__body">
                  <p className="trace__meta">
                    <strong>{a.isCorrect ? t.common.correct : t.common.notCorrect}</strong>
                    <span dir="auto">{conceptLabel(session, a.conceptId)}</span>
                  </p>
                  <p className="trace__text">
                    <MathText text={evidenceDetail(session, a)} />
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="report__actions">
        {onPracticeAgain ? (
          <Button onClick={onPracticeAgain} busy={busy} busyLabel={t.report.starting}>
            {t.report.practiceAgain}
          </Button>
        ) : null}
        <Button variant={onPracticeAgain ? 'secondary' : 'primary'} onClick={onNewLesson}>
          {t.report.analyzeNew}
        </Button>
        <Button variant="quiet" onClick={() => window.print()} icon={<Printer size={16} aria-hidden="true" />}>
          {t.report.print}
        </Button>
      </div>
    </article>
  );
}
