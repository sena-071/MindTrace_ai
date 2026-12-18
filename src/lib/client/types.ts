// Client-side view of the shared HTTP contract.
// Source of truth: src/lib/contracts.ts (owned by the backend). Re-exported here so
// components import from one place.
export type {
  Mode,
  ConceptStatus,
  Concept,
  Edge,
  Lesson,
  Option,
  Question,
  Feedback,
  Remediation,
  Attempt,
  Session,
} from '@/lib/contracts';
