# Shared HTTP contract (DO NOT CHANGE)
All requests JSON; responses JSON; no streamed AI outputs. All POST endpoints use no-store and proper HTTP codes; errors are { error: { code: string, message: string } } (e.g. LIVE_NOT_CONFIGURED, ACCESS_CODE_REQUIRED, INVALID_INPUT, RATE_LIMITED, AI_UNAVAILABLE, INVALID_SESSION). GET /api/status returns { liveAvailable: boolean, liveRequiresCode: boolean, sampleAvailable: true }. Status reveals no credentials. Types exported via src/lib/contracts.ts without server-only imports.

TypeScript illustration (use these exact fields and discriminants):
```ts
type Mode = 'sample' | 'live';
type ConceptStatus = 'unassessed' | 'learning' | 'suspected_gap' | 'mastered';
type Concept = { id: string; label: string; description: string; status: ConceptStatus };
type Edge = { from: string; to: string }; // prerequisite -> dependent
type Lesson = { title: string; subject: string; summary: string; concepts: Concept[]; edges: Edge[]; targetConceptId: string };
type Option = { id: string; text: string };
type Question = { id: string; conceptId: string; prompt: string; options: Option[]; kind: 'diagnostic' | 'probe' | 'retest' };
type Feedback = { isCorrect: boolean; explanation: string; correctOptionId: string; evidence: string };
type Remediation = { conceptId: string; title: string; explanation: string; workedExample: string; takeaway: string };
type Attempt = { questionId: string; conceptId: string; kind: Question['kind']; isCorrect: boolean; evidence: string };
type Session = {
  mode: Mode; sessionToken: string; lesson: Lesson;
  stage: 'question' | 'remediation' | 'complete';
  question: Question | null; feedback: Feedback | null;
  remediation: Remediation | null; attempts: Attempt[];
  focusConceptId: string | null; suspectedGapId: string | null;
  progress: { answered: number; mastered: number; total: number };
};
```
- POST /api/analyze { mode: Mode, text?: string, accessCode?: string } -> Session. Sample ignores text; starts curated session with first question. Live text required (10–6000 characters). Return first question and lesson, not private answers. Each request starts new session.
- POST /api/answer { sessionToken: string, questionId: string, optionId: string } -> Session with feedback for the submitted question, updated graph/evidence and next stage. If stage='question', response.question is the NEXT question; frontend should show feedback and wait for Continue before revealing it. In other stages question=null.
- POST /api/continue { sessionToken: string } -> Session. Only valid from 'remediation'; returns stage='question', question.kind='retest', remediation=null. No extra API call needed for Continue from answer feedback if next stage already supplied.
- GET /api/status as above. No other endpoint required. Frontend must never need answer keys other than just-submitted question's feedback.correctOptionId. Ensure sessions do not disclose future correct answers anywhere, including error messages. Reject answers that don't match the active question and illegal stage transitions. Stateless replay of an old valid token cannot modify another user's session; do not represent mastery as a certified record. Limits: at most 12 answered questions, no repeated question IDs per session, clear completion if still unresolved. Keep evidence from previous questions.

## Optional history and offline routes

Existing response types and request fields stay unchanged. The browser sends a signed HttpOnly cookie automatically. Do not put this value in application state. JSON responses are no-store.

- GET /api/history returns { lessons } with the 25 most recently updated lessons for this browser. Each entry includes id, startedAt, updatedAt, mode, stage, lesson, attempts, progress and suspectedGapId. A missing profile returns an empty array. A read outage returns HISTORY_UNAVAILABLE (503).
- GET /api/offline initializes a browser profile and returns { profile } with an opaque identifier or null if storage is disabled.
- POST /api/offline accepts { profile, id, language, started, actions }. Use a fresh UUID v4, a UTC ISO timestamp, and en, fr or ar. Actions are a sequence of option IDs a through d and next after remediation. Omit bank for the original practice flow. The normal diagnostic adds bank 'algebra-v1' and may send base, the encrypted prior sample token, when resuming a server sample. The server checks its owner and replays the choices. Live sessions cannot use this path. A valid upload returns { saved: true }. An identical retry is safe. Profile mismatch returns 403, divergent history 409, and an unavailable database 503. Keep unsaved actions locally.
- /offline and /mindtrace-sw.js provide the legacy practice route and canonical worker. The worker prepares the normal app and allowlisted public assets before activation. Live lessons and API results stay outside the cache.
