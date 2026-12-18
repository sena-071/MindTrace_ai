import assert from "node:assert/strict";

const base = process.env.TEST_URL || "http://localhost:3000";
async function call(endpoint, data, status = 200) {
  const response = await fetch(base + "/api/" + endpoint, data === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: typeof data === "string" ? data : JSON.stringify(data),
  });
  assert.equal(response.status, status, endpoint + " returned " + response.status);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const result = await response.json();
  if (status !== 200) {
    assert.equal(typeof result.error.code, "string");
    assert.equal(typeof result.error.message, "string");
    assert.deepEqual(Object.keys(result), ["error"]);
  }
  return result;
}

const config = await call("status");
assert.deepEqual(Object.keys(config).sort(), ["liveAvailable", "liveRequiresCode", "sampleAvailable"]);
assert.equal(config.sampleAvailable, true);
console.log("status", config);
await call("analyze", "{", 400);
await call("analyze", { mode: "unknown" }, 400);
await call("analyze", { mode: "live", text: "short" }, 400);
await call("analyze", { mode: "live", text: "x".repeat(6001) }, 400);
await call("analyze", { mode: "sample", text: "x".repeat(50000) }, 413);
if (!config.liveAvailable || config.liveRequiresCode) {
  await call("analyze", { mode: "live", text: "Simple equations" }, config.liveAvailable ? 403 : 503);
}

let s = await call("analyze", { mode: "sample", text: "ignored" });
assert.doesNotMatch(JSON.stringify(s), /correctOptionId|questions|workedExample|Expand 4|ignored/);
assert.equal(s.feedback, null);
const original = s.sessionToken;
const token = () => ({ sessionToken: s.sessionToken });
await call("continue", {}, 400);
await call("continue", token(), 409);
await call("continue", { sessionToken: original + "x" }, 400);
await call("answer", { ...token(), optionId: "a", questionId: "bogus" }, 400);
await call("answer", { ...token(), optionId: "a", questionId: s.question.id, isCorrect: true }, 400);
async function choose(text, correct) {
  const questionId = s.question.id;
  const optionId = s.question.options.find(o => o.text === text)?.id;
  assert.ok(optionId, "Option absent for " + questionId);
  const response = await call("answer", { ...token(), questionId, optionId });
  assert.equal(response.feedback.isCorrect, correct);
  assert.equal(response.feedback.correctOptionId === optionId, correct);
  assert.equal(response.progress.answered, s.progress.answered + 1);
  assert.ok(response.sessionToken !== s.sessionToken);
  s = response;
}

await choose("x = 16", false);
assert.equal(s.suspectedGapId, null);
assert.equal(s.question.kind, "probe");
await call("answer", { ...token(), optionId: "c", questionId: "solving-1" }, 400);
await choose("3x + 2", false);
assert.equal(s.stage, "remediation");
assert.equal(s.suspectedGapId, "distribution");
assert.equal(s.question, null);
s = await call("continue", token());
assert.equal(s.remediation, null);
assert.equal(s.feedback, null);
assert.equal(s.question.kind, "retest");
await choose("4x + 12", true);
assert.equal(s.progress.mastered, 0);
await choose("5x + 10", true);
assert.equal(s.progress.mastered, 1);
await choose("x = 4", true);
assert.equal(s.progress.mastered, 1);
await choose("x = 6", true);
assert.equal(s.stage, "complete");
assert.equal(s.question, null);
assert.deepEqual(s.progress, { answered: 6, mastered: 2, total: 4 });
await call("continue", token(), 409);
console.log("Showcase complete", s.progress);
s = await call("analyze", { mode: "sample" });
await choose("x = 4", true);
await choose("x = 4", true);
assert.equal(s.stage, "complete");
s = await call("analyze", { mode: "sample" });
await choose("x = 6", false);
await choose("3x + 6", true);
assert.equal(s.question.conceptId, "inverse");
await choose("x = 20", false);
assert.equal(s.suspectedGapId, "inverse");
console.log("Alternate paths and invalid requests passed");
