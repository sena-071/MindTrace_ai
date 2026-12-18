import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { grade, start } from "../src/lib/server/engine.ts";
import { historyResponse, sessionResponse } from "../src/lib/server/history.ts";
import { open } from "../src/lib/server/session.ts";
import { sample } from "../src/lib/server/sample.ts";

test("guest lessons need no Neon credentials, cookies or history", async () => {
  const env = process.env;
  try {
    process.env = { NODE_ENV: "production" };
    const req = new Request("https://example.org/api/analyze");
    const response = await sessionResponse(req, start("sample", sample), null, true);
    assert.ok(!response.headers.has("set-cookie"));
    const session = await response.json();
    assert.equal(session.stage, "question");
    assert.equal(open(session.sessionToken).history, undefined);
    assert.deepEqual(await (await historyResponse(req)).json(), { lessons: [] });
  } finally {
    process.env = env;
  }
});

test("Neon outage preserves grading, hides provider details and rejects forged history cookies", async () => {
  const env = process.env;
  const original = globalThis.fetch;
  try {
    process.env = {
      NODE_ENV: "production", SESSION_SECRET: randomBytes(32).toString("hex"),
      DATABASE_URL: "postgresql://test:test@ep-example.us-east-2.aws.neon.tech/test?sslmode=require",
    };
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw new Error("private error"); };
    const req = new Request("https://example.org/api/analyze");
    const response = await sessionResponse(req, start("sample", sample), null, true);
    assert.equal(response.status, 200);
    const header = response.headers.get("set-cookie")!;
    assert.ok(header.startsWith("__Host-") && header.includes("Secure") && header.includes("HttpOnly"));
    const cookie = header.split(";")[0];
    const session = await response.json();
    const state = open(session.sessionToken);
    assert.ok(state.history && !("history" in session));
    const feedback = grade(state, session.question.id, "a");
    const browser = new Request(req, { headers: { cookie } });
    const next = await (await sessionResponse(browser, state, feedback)).json();
    assert.equal(next.progress.answered, 1);
    assert.equal(next.question.kind, "probe");
    assert.ok(calls >= 1);
    const result = await historyResponse(browser);
    assert.equal(result.status, 503);
    assert.ok(!(await result.text()).includes("private error"));
    const fake = new Request(req, { headers: { cookie: cookie.slice(0, -2) + "!!" } });
    assert.deepEqual(await (await historyResponse(fake)).json(), { lessons: [] });
  } finally {
    process.env = env;
    globalThis.fetch = original;
  }
});
