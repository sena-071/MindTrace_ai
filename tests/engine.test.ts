import assert from "node:assert/strict";
import test from "node:test";
import { bankSchema } from "../src/lib/server/bank.ts";
import { grade, present, resume, start, type State } from "../src/lib/server/engine.ts";
import { sample } from "../src/lib/server/sample.ts";
import { open, seal } from "../src/lib/server/session.ts";

const view = (s: State) => present(s, seal(s), null);
const fresh = () => start("sample", sample);
function answer(s: State, choice: string) {
  const question = view(s).question!;
  const option = question.options.find(o => o.text === choice);
  assert.ok(option);
  return grade(s, question.id, option.id);
}

test("all sample keys match independently calculated answers and choices are distinct", () => {
  const expected = [
    ["24", "7", "24", "9"],
    ["3x + 6", "4x + 12", "5x + 10", "2x + 14", "6x + 18"],
    ["x = 8", "x = 7", "x = 12", "x = 6"],
    ["x = 4", "x = 4", "x = 6", "x = 2", "x = 7"],
  ];
  sample.concepts.forEach((c, i) => {
    assert.deepEqual(c.questions.map(q => q.options[q.answer]), expected[i]);
    for (const q of c.questions) assert.equal(new Set(q.options).size, 4);
  });
});

test("rejects bad edges, duplicate ids, disconnected cycles and malformed items", () => {
  for (const mutate of [
    (b: typeof sample) => b.edges.push(b.edges[0]),
    (b: typeof sample) => b.edges.push({ from: "solving", to: "arithmetic" }),
    (b: typeof sample) => b.edges.push({ from: "unknown", to: "solving" }),
    (b: typeof sample) => b.edges.splice(0, 2),
    (b: typeof sample) => b.concepts[1].id = "arithmetic",
    (b: typeof sample) => b.concepts[0].questions.splice(1),
    (b: typeof sample) => b.concepts[0].questions[0].answer = 4,
    (b: typeof sample) => b.concepts[0].questions[0].answer = 1,
    (b: typeof sample) => b.concepts[2].questions[0] = {
      prompt: "Find x: x + 8 = 15.", options: ["5", "7", "19", "23"], answer: 0, explanation: "Incorrect key",
    },
    (b: typeof sample) => b.concepts[0].questions[0].options.pop(),
    (b: typeof sample) => b.concepts[0].questions[0].options[1] = " 10 ",
    (b: typeof sample) => b.concepts[0].questions[0].prompt = b.concepts[0].questions[1].prompt,
  ]) {
    const bank = structuredClone(sample);
    mutate(bank);
    assert.equal(bankSchema.safeParse(bank).success, false);
  }
});

test("showcase probes before attributing difficulty, retests, then transfers", () => {
  const s = fresh();
  const stateOf = (id: string) => view(s).lesson.concepts.find(c => c.id === id)?.status;
  assert.equal(answer(s, "x = 16").isCorrect, false);
  assert.equal(view(s).suspectedGapId, null);
  assert.equal(view(s).question?.kind, "probe");
  assert.equal(stateOf("solving"), "learning");
  answer(s, "3x + 2");
  assert.equal(view(s).suspectedGapId, "distribution");
  assert.equal(view(s).question, null);
  assert.match(view(s).remediation!.workedExample, /2x \+ 10/);
  assert.throws(() => grade(s, "distribution-2", "c"));
  resume(s);
  assert.equal(view(s).question?.kind, "retest");
  answer(s, "4x + 12");
  assert.equal(stateOf("distribution"), "learning");
  answer(s, "5x + 10");
  assert.equal(stateOf("distribution"), "mastered");
  assert.match(view(s).question!.prompt, /2\(x \+ 5\)/);
  answer(s, "x = 4");
  assert.equal(stateOf("solving"), "learning");
  answer(s, "x = 6");
  assert.equal(stateOf("solving"), "mastered");
  assert.equal(stateOf("inverse"), "unassessed");
  assert.deepEqual(view(s).progress, { answered: 6, mastered: 2, total: 4 });
  assert.equal(view(s).stage, "complete");
  assert.throws(() => resume(s));
  assert.throws(() => grade(s, "solving-3", "a"));
});

test("a correct probe checks a different prerequisite, then teaches the target", () => {
  const s = fresh();
  answer(s, "x = 8");
  answer(s, "3x + 6");
  assert.equal(s.focus, "inverse");
  answer(s, "x = 8");
  assert.equal(view(s).suspectedGapId, null);
  assert.equal(view(s).remediation?.conceptId, "solving");
  resume(s);
  assert.equal(s.kind, "retest");
});

test("a failed retest can lead to arithmetic without claiming improvement", () => {
  const s = fresh();
  answer(s, "x = 16");
  answer(s, "3x + 2");
  resume(s);
  answer(s, "7x");
  assert.equal(view(s).suspectedGapId, "distribution");
  assert.equal(view(s).question?.conceptId, "arithmetic");
  answer(s, "10");
  resume(s);
  answer(s, "6");
  assert.equal(view(s).remediation?.conceptId, "arithmetic");
  assert.equal(view(s).progress.mastered, 0);
});

test("all answer patterns terminate by 12 with unique item IDs and supported mastery", () => {
  function walk(s: State) {
    if (s.stage === "remediation") resume(s);
    const state = present(s, "", null);
    assert.ok(s.attempts.length <= 12);
    assert.equal(new Set(s.attempts.map(a => a.questionId)).size, s.attempts.length);
    for (const c of state.lesson.concepts.filter(c => c.status === "mastered")) {
      assert.ok(s.attempts.filter(a => a.conceptId === c.id && a.isCorrect).length >= 2);
    }
    if (s.stage === "complete") return;
    const q = state.question!;
    const index = s.attempts.filter(a => a.conceptId === s.focus).length;
    const key = s.bank.concepts.find(c => c.id === s.focus)!.questions[index].answer;
    for (const choice of [key, (key + 1) % 4]) {
      const branch = { ...s, attempts: [...s.attempts] };
      grade(branch, q.id, q.options[choice].id);
      walk(branch);
    }
  }
  walk(fresh());
});

test("current question and session are private, authenticated and time limited", () => {
  const s = fresh();
  const first = view(s);
  const token = first.sessionToken;
  assert.notEqual(seal(s), token);
  assert.deepEqual(open(token), s);
  assert.doesNotMatch(JSON.stringify(first), /correctOptionId|Expand 4|workedExample|questions|explanation/);
  assert.ok(!Buffer.from(token, "base64url").includes("arithmetic"));
  for (const bad of ["", "x", token.slice(1), token + "=", token.slice(0, 20) + (token[20] === "a" ? "b" : "a") + token.slice(21)]) {
    assert.throws(() => open(bad), /invalid or expired/);
  }
  assert.throws(() => open(seal({ ...s, expires: Date.now() - 1 })));
  assert.throws(() => resume(s));
  assert.throws(() => grade(s, "solving-2", "a"));
  assert.throws(() => grade(s, "solving-1", "made-up"));
  answer(s, "x = 4");
  assert.throws(() => grade(s, "solving-1", "a"));
  answer(s, "x = 4");
  assert.equal(view(s).stage, "complete");
});
