import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { generate } from "../src/lib/server/groq.ts";
import { authorize, status } from "../src/lib/server/live.ts";
import { ApiFailure } from "../src/lib/server/errors.ts";
import { sample } from "../src/lib/server/sample.ts";
import { grade, start } from "../src/lib/server/engine.ts";
import { open, seal } from "../src/lib/server/session.ts";

const request = new Request("http://localhost/api/analyze");
const failure = (code: string) => (err: unknown) => err instanceof ApiFailure && err.code === code;

test("sample works without credentials. Production live requires all settings and matching code", () => {
  const env = process.env;
  try {
    process.env = { NODE_ENV: "production" };
    assert.deepEqual(status(), { liveAvailable: false, liveRequiresCode: true, sampleAvailable: true });
    assert.throws(() => authorize(request), failure("LIVE_NOT_CONFIGURED"));
    const state = start("sample", sample);
    assert.deepEqual(open(seal(state)), state);
    assert.throws(() => seal(start("live", sample)));
    process.env.SESSION_SECRET = randomBytes(32).toString("hex");
    process.env.GROQ_MODEL = "openai/gpt-oss-120b";
    process.env.GROQ_API_KEY = "test";
    assert.equal(status().liveAvailable, false);
    process.env.LIVE_ACCESS_CODE = randomBytes(32).toString("hex");
    assert.throws(() => authorize(request), failure("ACCESS_CODE_REQUIRED"));
    assert.throws(() => authorize(request, "wrong"), failure("ACCESS_CODE_REQUIRED"));
    authorize(request, process.env.LIVE_ACCESS_CODE);
    const token = seal(start("live", sample));
    assert.equal(open(token).mode, "live");
    process.env.SESSION_SECRET = randomBytes(32).toString("hex");
    assert.throws(() => open(token), failure("INVALID_SESSION"));
    process.env = { ...process.env, NODE_ENV: "development" };
    assert.equal(status().liveRequiresCode, false);
    authorize(request);
    authorize(request);
    authorize(request);
    assert.throws(() => authorize(request), failure("RATE_LIMITED"));
  } finally {
    process.env = env;
  }
});

const providerBank = {
  ...sample,
  concepts: sample.concepts.map(({ questions, ...c }) => {
    const [initial, practice, transfer] = questions.map(({ prompt, options, answer, explanation }) => ({
      prompt, correctAnswer: options[answer], explanation,
      distractor1: options[(answer + 1) % 4], distractor2: options[(answer + 2) % 4], distractor3: options[(answer + 3) % 4],
    }));
    return { ...c, initial, practice, transfer };
  }),
};

test("bounded provider parsing, one repair, no calls on grading, sanitized failures", async () => {
  const original = globalThis.fetch;
  const env = process.env;
  process.env = { ...env, GROQ_MODEL: "openai/gpt-oss-120b", GROQ_API_KEY: "unit-test" };
  let calls = 0;
  const reply = (data: unknown) => Response.json({ choices: [{ message: { content: JSON.stringify(data) } }] });
  try {
    globalThis.fetch = async (url, init) => {
      calls++;
      assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
      const input = JSON.parse(String(init?.body));
      assert.equal(input.response_format.json_schema.strict, true);
      assert.equal(input.messages[1].role, "user");
      return reply(calls === 1 ? {} : providerBank);
    };
    const bank = await generate("Test math material");
    const state = start("live", bank);
    const key = bank.concepts.find(c => c.id === "solving")!.questions[0].answer;
    assert.ok(grade(state, "solving-1", "abcd"[key]).isCorrect);
    assert.equal(calls, 2);
    await generate("Test another topic");
    assert.equal(calls, 3);
    globalThis.fetch = async () => { calls++; return reply({}); };
    await assert.rejects(generate("test"), failure("AI_UNAVAILABLE"));
    assert.equal(calls, 5);
    for (const code of [401, 429, 503]) {
      globalThis.fetch = async () => new Response("private provider detail", { status: code });
      await assert.rejects(generate("test"), (err: Error) =>
        failure(code === 429 ? "RATE_LIMITED" : "AI_UNAVAILABLE")(err) && !err.message.includes("private"));
    }
    globalThis.fetch = async () => { throw new Error("private"); };
    await assert.rejects(generate("test"), failure("AI_UNAVAILABLE"));
  } finally {
    globalThis.fetch = original;
    process.env = env;
  }
});
