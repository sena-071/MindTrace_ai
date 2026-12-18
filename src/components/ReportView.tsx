'use client';

import { Check, Printer, X } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import type { Concept, ConceptStatus, Session } from '@/lib/client/types';
import { conceptLabel, evidenceDetail, KIND_LABEL } from '@/lib/client/vocabulary';
import { MathText } from './MathText';
import { Button, StatusChip } from './ui';

type Change = { concept: Concept; before: string; after: string };

const list = (items: string[]) => new Intl.ListFormat('en', { style: 'long', type: 'conjunction' }).format(items);
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** Concepts where the evidence moved from incorrect to correct (or back), from attempts only. */
function changesFrom(session: Session): Change[] {
  const out: Change[] = [];
  for (const concept of session.lesson.concepts) {
    const list = session.attempts.filter((a) => a.conceptId === concept.id);
    if (list.length < 2) continue;
    const firstMiss = list.findIndex((a) => !a.isCorrect);
    if (firstMiss === -1) continue;
    const laterHit = list.slice(firstMiss + 1).some((a) => a.isCorrect);
    if (laterHit) {
      out.push({
        concept,
        before: `incorrect on the ${KIND_LABEL[list[firstMiss].kind].toLowerCase()}`,
        after: `answered correctly ${times(list.slice(firstMiss + 1).filter((a) => a.isCorrect).length)} after that`,
      });
    }
  }
  return out;
}

function recommendation(session: Session): string {
  const { concepts, targetConceptId } = session.lesson;
  const by = (s: ConceptStatus) => concepts.filter((c) => c.status === s);
  const target = concepts.find((c) => c.id === targetConceptId);
  const gaps = by('suspected_gap');
  const learning = by('learning');
  const unassessed = by('unassessed');

  if (gaps.length) {
    return `Practice ${list(gaps.map((c) => c.label))} a little more, then return to ${
      target?.label ?? 'the main goal'
    }. The evidence still points there.`;
  }
  if (learning.length) {
    return `Keep practicing ${list(learning.map((c) => c.label))}. You have some correct answers there, but not enough yet to call it mastered.`;
  }
  if (unassessed.length) {
    return `No suspected gap was detected in this session. ${list(unassessed.map((c) => c.label))} ${
      unassessed.length === 1 ? 'was' : 'were'
    } not checked, so a new session can cover ${unassessed.length === 1 ? 'it' : 'them'}.`;
  }
  return 'No suspected gap was detected in this session. Try a harder problem on the same topic to keep it fresh.';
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
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const { concepts } = session.lesson;
  const changes = useMemo(() => changesFrom(session), [session]);
  const groups: { title: string; statuses: ConceptStatus[] }[] = [
    { title: 'Mastered in this session', statuses: ['mastered'] },
    { title: 'Needs practice', statuses: ['suspected_gap', 'learning'] },
    { title: 'Still unassessed', statuses: ['unassessed'] },
  ];

  return (
    <article className="report" aria-labelledby="report-title">
      <h2 id="report-title" className="report__title" tabIndex={-1} ref={headingRef}>
        Your learning trace
      </h2>
      <p className="report__summary">
        You answered {session.progress.answered}{' '}
        {session.progress.answered === 1 ? 'question' : 'questions'}.{' '}
        {session.progress.mastered} of {session.progress.total} concepts are marked mastered for
        this session.
      </p>

      <section className="report__next" aria-labelledby="next-title">
        <h3 id="next-title">Next step</h3>
        <p>{recommendation(session)}</p>
      </section>

      {changes.length > 0 ? (
        <section className="report__block" aria-labelledby="changed-title">
          <h3 id="changed-title">What changed</h3>
          <ul className="changes">
            {changes.map((c) => (
              <li key={c.concept.id} className="change">
                <button type="button" className="change__name" onClick={() => onSelectConcept(c.concept.id)}>
                  {c.concept.label}
                </button>
                <StatusChip status={c.concept.status} size="sm" />
                <p className="change__text">
                  First {c.before}, then {c.after}.
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="report__block" aria-labelledby="groups-title">
        <h3 id="groups-title" className="sr-only">
          Concepts by state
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
                        <span>{c.label}</span>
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
        <h3 id="trace-title">Every answer, in order</h3>
        {session.attempts.length === 0 ? (
          <p className="muted">No answers were recorded in this session.</p>
        ) : (
          <ol className="trace">
            {session.attempts.map((a, i) => (
              <li key={`${a.questionId}-${i}`} className={`trace__item ${a.isCorrect ? 'is-ok' : 'is-miss'}`}>
                <span className="trace__mark" aria-hidden="true">
                  {a.isCorrect ? <Check size={14} /> : <X size={14} />}
                </span>
                <div className="trace__body">
                  <p className="trace__meta">
                    <strong>{a.isCorrect ? 'Correct' : 'Not correct'}</strong>
                    <span>{conceptLabel(session, a.conceptId)}</span>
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
          <Button onClick={onPracticeAgain} busy={busy} busyLabel="Starting">
            Practice again
          </Button>
        ) : null}
        <Button variant={onPracticeAgain ? 'secondary' : 'primary'} onClick={onNewLesson}>
          Analyze a new lesson
        </Button>
        <Button variant="quiet" onClick={() => window.print()} icon={<Printer size={16} aria-hidden="true" />}>
          Print
        </Button>
      </div>
    </article>
  );
}
