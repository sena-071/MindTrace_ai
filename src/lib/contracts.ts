export type Mode = 'sample' | 'live';
export type ConceptStatus = 'unassessed' | 'learning' | 'suspected_gap' | 'mastered';
export type Concept = { id: string; label: string; description: string; status: ConceptStatus };
export type Edge = { from: string; to: string }; // prerequisite -> dependent
export type Lesson = { title: string; subject: string; summary: string; concepts: Concept[]; edges: Edge[]; targetConceptId: string };
export type Option = { id: string; text: string };
export type Question = { id: string; conceptId: string; prompt: string; options: Option[]; kind: 'diagnostic' | 'probe' | 'retest' };
export type Feedback = { isCorrect: boolean; explanation: string; correctOptionId: string; evidence: string };
export type Remediation = { conceptId: string; title: string; explanation: string; workedExample: string; takeaway: string };
export type Attempt = { questionId: string; conceptId: string; kind: Question['kind']; isCorrect: boolean; evidence: string };
export type Session = {
  mode: Mode; sessionToken: string; lesson: Lesson;
  stage: 'question' | 'remediation' | 'complete';
  question: Question | null; feedback: Feedback | null;
  remediation: Remediation | null; attempts: Attempt[];
  focusConceptId: string | null; suspectedGapId: string | null;
  progress: { answered: number; mastered: number; total: number };
};
export type ApiStatus = { liveAvailable: boolean; liveRequiresCode: boolean; sampleAvailable: true };
export type ApiError = { error: { code: string; message: string } };
