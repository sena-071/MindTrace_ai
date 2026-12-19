// Pure scoring rules shared with the bundled algebra demo. No server dependencies.
import type { Attempt, ConceptStatus, Feedback, Mode, Question, Session } from "../contracts.ts";
import type { Bank } from "./bank.ts";
import { ApiFailure } from "./errors.ts";

export type State = {
  history?: { owner: string; id: string; started: string };
  mode: Mode;
  bank: Bank;
  expires: number;
  attempts: Attempt[];
  stage: Session["stage"];
  focus: string;
  kind: Question["kind"];
};

const limit = 12;
const optionIds = ["a", "b", "c", "d"];

export function start(mode: Mode, bank: Bank): State {
  return {
    mode, bank, expires: Date.now() + 2 * 60 * 60 * 1000,
    attempts: [], stage: "question", focus: bank.targetConceptId, kind: "diagnostic",
  };
}

function node(s: State, id: string) {
  return s.bank.concepts.find(c => c.id === id)!;
}

function history(s: State, id: string) {
  return s.attempts.filter(a => a.conceptId === id);
}

function status(s: State, id: string): ConceptStatus {
  const attempts = history(s, id);
  if (!attempts.length) return "unassessed";
  const latest = attempts.at(-1)!;
  if (latest.isCorrect && attempts.at(-2)?.isCorrect && latest.questionId !== attempts.at(-2)?.questionId) return "mastered";
  if (!latest.isCorrect && id !== s.bank.targetConceptId) return "suspected_gap";
  return "learning";
}

function current(s: State) {
  const index = history(s, s.focus).length;
  const item = node(s, s.focus).questions[index];
  const question: Question = {
    id: s.focus + "-" + (index + 1), conceptId: s.focus, kind: s.kind,
    prompt: item.prompt, options: item.options.map((text, i) => ({ id: optionIds[i], text })),
  };
  return { item, question };
}

function hasNext(s: State, id: string) {
  return history(s, id).length < node(s, id).questions.length;
}

function probe(s: State, id: string) {
  const prerequisites = s.bank.edges.filter(e => e.to === id).map(e => e.from);
  const next = prerequisites.find(key => status(s, key) === "unassessed");
  if (!next) return false;
  s.focus = next;
  s.kind = "probe";
  s.stage = "question";
  return true;
}

function review(s: State) {
  s.stage = "remediation";
  s.kind = "retest";
}

function advance(s: State, correct: boolean) {
  const target = s.bank.targetConceptId;
  const atTarget = s.focus === target;
  if (s.attempts.length >= limit) {
    s.stage = "complete";
    return;
  }

  if (!correct) {
    // A missed target is a reason to investigate. A missed probe earns a lesson.
    if (atTarget && s.kind === "diagnostic" && probe(s, target)) return;
    const misses = history(s, s.focus).filter(a => !a.isCorrect).length;
    if (misses >= 2 && probe(s, s.focus)) return;
    if (hasNext(s, s.focus)) return review(s);
  } else if (s.kind === "probe") {
    if (probe(s, target)) return;
    s.focus = target;
    if (hasNext(s, target)) return review(s);
  } else if (status(s, s.focus) !== "mastered" && hasNext(s, s.focus)) {
    // Confirm improvement with an independent item, keeping the current kind.
    return;
  }

  if (!atTarget && hasNext(s, target)) {
    s.focus = target;
    s.stage = "question";
    s.kind = "diagnostic";
    return;
  }
  s.stage = "complete";
}

export function grade(s: State, questionId: string, optionId: string): Feedback {
  if (s.stage !== "question") throw new ApiFailure(409, "INVALID_STAGE", "There is no active question.");
  const { item, question } = current(s);
  if (question.id !== questionId || !question.options.some(o => o.id === optionId)) {
    throw new ApiFailure(400, "INVALID_INPUT", "Choose an option from the current question.");
  }
  const correctOptionId = question.options[item.answer].id;
  const isCorrect = optionId === correctOptionId;
  const label = node(s, s.focus).label;
  const evidence = (isCorrect ? "Correct" : "Incorrect") + " on " + label + " (" + s.kind + ") — " + question.prompt;
  s.attempts.push({ questionId, conceptId: s.focus, kind: s.kind, isCorrect, evidence });
  advance(s, isCorrect);
  return { isCorrect, explanation: item.explanation, correctOptionId, evidence };
}

export function resume(s: State) {
  if (s.stage !== "remediation") throw new ApiFailure(409, "INVALID_STAGE", "Continue is available after a mini-lesson.");
  s.stage = "question";
  s.kind = "retest";
}

export function present(s: State, sessionToken: string, feedback: Feedback | null): Session {
  const { title, subject, summary, edges, targetConceptId } = s.bank;
  const concepts = s.bank.concepts.map(({ id, label, description }) =>
    ({ id, label, description, status: status(s, id) }));
  return {
    mode: s.mode, sessionToken, lesson: { title, subject, summary, edges, targetConceptId, concepts },
    stage: s.stage, feedback, attempts: s.attempts,
    question: s.stage === "question" ? current(s).question : null,
    remediation: s.stage === "remediation" ? { conceptId: s.focus, ...node(s, s.focus).remediation } : null,
    focusConceptId: s.stage === "complete" ? null : s.focus,
    suspectedGapId: concepts.find(c => c.id === s.focus && c.status === "suspected_gap")?.id
      ?? concepts.find(c => c.status === "suspected_gap")?.id ?? null,
    progress: { answered: s.attempts.length, mastered: concepts.filter(c => c.status === "mastered").length, total: concepts.length },
  };
}

/** Regrade every local choice, including each transition out of a mini-lesson. */
export function replayDemo(state: State, actions: string[], token = ""): Session {
  if (state.mode !== "sample") throw new Error("Expected a sample lesson");
  let feedback: Feedback | null = null;
  for (const action of actions) {
    if (action === "next") {
      resume(state);
      feedback = null;
    } else {
      if (state.stage !== "question") throw new Error("Expected an active question");
      feedback = grade(state, current(state).question.id, action);
    }
  }
  return present(state, token, feedback);
}
