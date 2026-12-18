import type { Attempt, ConceptStatus, Mode, Question, Session } from './types';

/** One vocabulary for concept states, used by the map, chips, list and report. */
export const STATUS_LABEL: Record<ConceptStatus, string> = {
  unassessed: 'Not checked yet',
  learning: 'Learning',
  suspected_gap: 'Suspected gap',
  mastered: 'Mastered',
};

export const STATUS_HINT: Record<ConceptStatus, string> = {
  unassessed: 'No answers about this concept yet.',
  learning: 'Some evidence so far, not yet settled.',
  suspected_gap: 'Answers point to this concept as the likely source of difficulty.',
  mastered: 'Answered correctly enough times in this session.',
};

export const KIND_LABEL: Record<Question['kind'], string> = {
  diagnostic: 'Diagnostic question',
  probe: 'Prerequisite check',
  retest: 'Retest',
};

export const MODE_LABEL: Record<Mode, string> = {
  sample: 'Sample demo · prebuilt lesson',
  live: 'Groq-generated lesson',
};

export function conceptLabel(session: Session, id: string | null | undefined): string {
  if (!id) return '';
  return session.lesson.concepts.find((c) => c.id === id)?.label ?? id;
}

export function attemptsFor(attempts: Attempt[], conceptId: string): Attempt[] {
  return attempts.filter((a) => a.conceptId === conceptId);
}

/** A short phrase for where the learner currently is, derived from server state only. */
export function phaseLabel(session: Session, pendingKind?: Question['kind']): string {
  if (pendingKind) return `Feedback on your ${KIND_LABEL[pendingKind].toLowerCase()}`;
  if (session.stage === 'complete') return 'Learning trace';
  if (session.stage === 'remediation') return 'Mini-lesson';
  if (session.question) return KIND_LABEL[session.question.kind];
  return 'In progress';
}
