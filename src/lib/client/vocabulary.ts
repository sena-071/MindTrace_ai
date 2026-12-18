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

const STATUS_PHRASE: Record<ConceptStatus, string> = {
  unassessed: 'not checked yet',
  learning: 'learning',
  suspected_gap: 'a suspected gap',
  mastered: 'mastered',
};

/** What the server now records for a concept, as a sentence for the feedback block. */
export function statusSentence(session: Session, conceptId: string): string {
  const concept = session.lesson.concepts.find((c) => c.id === conceptId);
  if (!concept) return '';
  return `${concept.label} is now marked as ${STATUS_PHRASE[concept.status]} on your map.`;
}

/**
 * The backend's evidence line restates fields the UI already shows on their own
 * ("Incorrect on Distribution (probe) — Expand 3(x + 2)."). When the line has exactly that
 * shape, keep only the question it refers to; any other wording is shown unchanged.
 */
export function evidenceDetail(
  session: Session,
  a: Pick<Attempt, 'conceptId' | 'kind' | 'isCorrect' | 'evidence'>,
): string {
  const prefix = `${a.isCorrect ? 'Correct' : 'Incorrect'} on ${conceptLabel(session, a.conceptId)} (${a.kind}) — `;
  return a.evidence.startsWith(prefix) ? a.evidence.slice(prefix.length) : a.evidence;
}

export function attemptsFor(attempts: Attempt[], conceptId: string): Attempt[] {
  return attempts.filter((a) => a.conceptId === conceptId);
}

/**
 * Where the learner is in the journey shown on the landing page (map, diagnose, relearn),
 * derived from server state only. The card below names the exact question kind.
 */
export function phaseLabel(session: Session, pendingKind?: Question['kind']): string {
  if (session.stage === 'complete' && !pendingKind) return 'Learning trace';
  if (session.stage === 'remediation' && !pendingKind) return 'Relearning';
  const kind = pendingKind ?? session.question?.kind;
  return kind === 'retest' ? 'Relearning' : 'Diagnosing';
}
