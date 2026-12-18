import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";

const origin = process.env.TEST_URL || "http://127.0.0.1:3000";
const sql = neon(process.env.DATABASE_URL, { fetchOptions: { redirect: "error", signal: AbortSignal.timeout(90000) } });
const owners = new Set();

async function call(path, cookie, data) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const response = await fetch(origin + "/api/" + path, {
    method: data ? "POST" : "GET", headers, redirect: "error", body: JSON.stringify(data),
  });
  if (!response.ok) console.error(path, response.status);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const value = await response.json();
  if (path === "analyze") {
    const header = response.headers.get("set-cookie");
    assert.ok(header?.includes("HttpOnly") && header.includes("SameSite=Strict"));
    const cookie = header.split(";")[0];
    const owner = createHmac("sha256", process.env.SESSION_SECRET).update("learner:" + cookie.split(".")[1]).digest("hex");
    owners.add(owner);
    return { cookie, owner, state: value };
  }
  return value;
}
async function history(cookie) {
  const { lessons } = await call("history", cookie);
  assert.ok(!/sessionToken|correctOptionId|questions|accessCode|learner_id|owner|ignore this input/.test(JSON.stringify(lessons)));
  return lessons;
}
async function run() {
  const a = await call("analyze", null, { mode: "sample", text: "ignore this input" });
  const b = await call("analyze", null, { mode: "sample" });
  const first = await history(a.cookie);
  const second = await history(b.cookie);
  assert.equal(first.length, 1);
  assert.equal(second.length, 1);
  assert.notEqual(first[0].id, second[0].id);
  assert.equal((await history(null)).length, 0);
  assert.equal((await history(a.cookie + "x")).length, 0);
  const original = { sessionToken: a.state.sessionToken, questionId: a.state.question.id, optionId: "a" };
  await call("answer", b.cookie, original);
  assert.equal((await history(a.cookie))[0].progress.answered, 0);
  assert.equal((await history(b.cookie))[0].progress.answered, 0);
  let s = a.state;
  for (const text of ["x = 16", "3x + 2", "4x + 12", "5x + 10", "x = 4", "x = 6"]) {
    if (s.stage === "remediation") {
      const before = (await history(a.cookie))[0];
      assert.equal(before.stage, "remediation");
      assert.equal(before.suspectedGapId, "distribution");
      s = await call("continue", a.cookie, { sessionToken: s.sessionToken });
      assert.equal((await history(a.cookie))[0].stage, "question");
    }
    const optionId = s.question.options.find(o => o.text === text).id;
    s = await call("answer", a.cookie, { sessionToken: s.sessionToken, questionId: s.question.id, optionId });
  }
  await call("answer", a.cookie, original);
  const [saved] = await history(a.cookie);
  assert.equal(saved.stage, "complete");
  assert.deepEqual(saved.progress, { answered: 6, mastered: 2, total: 4 });
  assert.deepEqual(saved.lesson, s.lesson);
  assert.deepEqual(saved.attempts, s.attempts);

  // Deliberately omit the learner filter to test PostgreSQL enforcement independently.
  const checks = await sql.transaction([
    sql`SET LOCAL ROLE mindtrace_history_runtime`,
    sql`SELECT set_config('mindtrace.learner', ${a.owner}, true)`,
    sql`SELECT lesson_id FROM mindtrace.learning_history WHERE lesson_id IN (${first[0].id}, ${second[0].id})`,
    sql`UPDATE mindtrace.learning_history SET stage = stage WHERE lesson_id = ${second[0].id} RETURNING lesson_id`,
  ]);
  assert.deepEqual(checks[2], [{ lesson_id: first[0].id }]);
  assert.equal(checks[3].length, 0);
  const { profile } = await call("offline", a.cookie);
  const input = { id: randomUUID(), profile, started: new Date().toISOString(), language: "ar", actions: ["a"] };
  await call("offline", a.cookie, input);
  const other = await fetch(origin + "/api/offline", { method: "POST", headers: {
    Cookie: b.cookie, "Content-Type": "application/json",
  }, body: JSON.stringify(input), redirect: "error" });
  assert.equal(other.status, 403);
  input.actions.push("a", "next", "a", "d", "b", "a");
  await Promise.all([call("offline", a.cookie, input), call("offline", a.cookie, input)]);
  const stored = (await history(a.cookie)).filter(lesson => lesson.id === input.id);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].lesson.subject, "الجبر");
  assert.equal(stored[0].stage, "complete");
  assert.deepEqual(stored[0].progress, { answered: 6, mastered: 2, total: 3 });
  console.log("Offline reconciliation, duplicate delivery and profile mismatch verified.");
  console.log("Neon history, RLS, replay protection, map, six results and mastery verified.");
}

try {
  await run();
} catch (err) {
  console.error("Database test failed", err.name, err.code ?? "", err.stack?.match(/database\.mjs:\d+/)?.[0]);
  process.exitCode = 1;
} finally {
  for (const owner of owners) {
    try {
      await sql.transaction([
        sql`SET LOCAL ROLE mindtrace_history_runtime`,
        sql`SELECT set_config('mindtrace.learner', ${owner}, true)`,
        sql`DELETE FROM mindtrace.learning_history WHERE learner_id = ${owner}`,
      ]);
    } catch {
      console.error("Test profile cleanup failed");
      process.exitCode = 1;
    }
  }
}
