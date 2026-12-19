import test from "node:test";
import assert from "node:assert/strict";
import { algebra } from "../src/lib/curated.ts";
import { sample } from "../src/lib/server/sample.ts";
import { replayDemo, start } from "../src/lib/server/engine.ts";
import { earnedMilestones } from "../src/lib/client/milestones.ts";
import { localizeSession } from "../src/lib/client/sample-l10n.ts";
import { consistentMath } from "../src/lib/server/math.ts";

const actions = ["a", "a", "next", "c", "a", "b", "a"];
const view = (length: number) => replayDemo(start("sample", algebra), actions.slice(0, length));
test("offline demo and server agree, including independent retests and the gap milestone", () => {
  assert.deepEqual(algebra, sample);
  for (let i = 0; i <= actions.length; i++) {
    const session = view(i);
    assert.equal(earnedMilestones(session, [], []).has("gapClosed"), i >= 5);
    assert.deepEqual(session, replayDemo(start("sample", sample), actions.slice(0, i)));
    for (const language of ["fr", "ar"] as const) {
      const localized = localizeSession(session, language);
      assert.notEqual(localized.lesson.title, session.lesson.title);
      assert.equal(localized.question?.id, session.question?.id);
      assert.deepEqual(localized.progress, session.progress);
      if (session.question) assert.notEqual(localized.question?.prompt, session.question.prompt);
      if (session.feedback) assert.notEqual(localized.feedback?.explanation, session.feedback.explanation);
    }
  }
  assert.equal(view(1).suspectedGapId, null);
  assert.equal(view(2).suspectedGapId, "distribution");
  assert.equal(view(4).progress.mastered, 0);
  assert.equal(view(5).question?.id, "solving-2");
  assert.deepEqual(view(7).progress, { answered: 6, mastered: 2, total: 4 });
  assert.deepEqual(view(7).lesson.concepts.filter(c => c.status === "unassessed").map(c => c.id), ["arithmetic", "inverse"]);
  const failed = replayDemo(start("sample", sample), ["a", "a", "next", "a"]);
  assert.equal(failed.question?.conceptId, "arithmetic");
  assert.equal(earnedMilestones(failed, [], []).has("gapClosed"), false);
  for (const invalid of [["next"], [...actions, "a"], ["e"], ["a", "a", "a"]]) {
    assert.throws(() => replayDemo(start("sample", sample), invalid));
  }
  assert.throws(() => replayDemo(start("live", sample), []));
});

test("reject incorrect expansions and conflicting arithmetic explanations", () => {
  assert.equal(consistentMath({ ...sample.concepts[1].questions[0], answer: 0 }), false);
  assert.equal(consistentMath({ ...sample.concepts[0].questions[0], explanation: "The answer is 17." }), false);
});
