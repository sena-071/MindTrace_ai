/**
 * One step taken while offline (an answer, or the request for the next question),
 * kept on this device and sent when the connection returns. Only the session token
 * and the chosen option are stored, never lesson text or personal data.
 */
export type QueuedStep = { kind: 'answer'; optionId: string } | { kind: 'continue' };

const KEY = 'mindtrace.queue.v1';

export function loadQueued(sessionToken: string): QueuedStep | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { sessionToken?: unknown; step?: { kind?: unknown; optionId?: unknown } };
    if (v.sessionToken !== sessionToken || !v.step) return null;
    if (v.step.kind === 'continue') return { kind: 'continue' };
    if (v.step.kind === 'answer' && typeof v.step.optionId === 'string') return { kind: 'answer', optionId: v.step.optionId };
    return null;
  } catch {
    return null;
  }
}

export function saveQueued(sessionToken: string, step: QueuedStep): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ sessionToken, step }));
  } catch {
    /* kept in memory only for this visit */
  }
}

export function clearQueued(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing stored */
  }
}
