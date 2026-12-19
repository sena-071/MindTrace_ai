import type { Phase } from './i18n';
import type { Attempt, Question, Session } from './types';

// Words shown to the learner live in i18n.tsx. These helpers only read server state.

export function conceptLabel(session: Session, id: string | null | undefined): string {
  if (!id) return '';
  return session.lesson.concepts.find((c) => c.id === id)?.label ?? id;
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
export function phaseOf(session: Session, pendingKind?: Question['kind']): Phase {
  if (session.stage === 'complete' && !pendingKind) return 'trace';
  if (session.stage === 'remediation' && !pendingKind) return 'relearn';
  const kind = pendingKind ?? session.question?.kind;
  return kind === 'retest' ? 'relearn' : 'diagnose';
}
