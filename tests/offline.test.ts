import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { languages, replay } from "../src/lib/offline/lesson.mjs";
import { reconcile, records, write } from "../src/lib/offline/sync.mjs";

const journey = ["a", "a", "next", "a", "d", "b", "a"];

test("English, French and Arabic practice run locally with independent retests", () => {
  const titles = new Set();
  for (const language of languages) {
    const initial = replay(language, []);
    titles.add(initial.lesson.title);
    assert.equal(initial.mode, "sample");
    assert.ok(initial.question && !("answer" in initial.question));
    const probe = replay(language, ["a"]);
    assert.equal(probe.question?.kind, "probe");
    assert.equal(probe.suspectedGapId, null);
    assert.equal(replay(language, journey.slice(0, 2)).stage, "remediation");
    assert.equal(replay(language, journey.slice(0, 4)).progress.mastered, 0);
    const final = replay(language, journey);
    assert.equal(final.stage, "complete");
    assert.deepEqual(final.progress, { answered: 6, mastered: 2, total: 3 });
    assert.throws(() => replay(language, journey.concat("a")));
  }
  assert.equal(titles.size, 3);
  assert.throws(() => replay("en", ["next"]));
  assert.throws(() => replay("en", ["c", "next"]));
  assert.throws(() => replay("unsupported", []));
});

test("all offline branches terminate and use distinct questions", () => {
  const prompts = new Map<string, string>();
  function walk(actions: string[]) {
    const s = replay("en", actions);
    assert.ok(s.attempts.length <= 12);
    assert.equal(new Set(s.attempts.map(a => a.questionId)).size, s.attempts.length);
    if (s.stage === "complete") return;
    if (s.stage === "remediation") return walk([...actions, "next"]);
    const q = s.question!;
    const keys = ["18", "28", "40", "42", "2x + 8", "5x + 15", "4x + 8", "6x + 12", "x = 6", "x = 5", "x = 2", "x = 4"];
    assert.equal(new Set(q.options.map(o => o.text)).size, 4);
    const correct = q.options.find(o => replay("en", [...actions, o.id]).feedback?.isCorrect)!;
    const index = ["products", "brackets", "linear"].indexOf(q.conceptId) * 4 + Number(q.id.split("-")[1]);
    assert.equal(correct.text, keys[index]);
    prompts.set(q.id, q.prompt);
    walk([...actions, correct.id]);
    walk([...actions, q.options.find(o => o.id !== correct.id)!.id]);
  }
  walk([]);
  assert.equal(prompts.size, 12);
});

test("offline queue retries after an outage, deduplicates and never submits a different profile", async () => {
  const original = globalThis.fetch;
  const storage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const data: Record<string, string> = {};
  Object.defineProperties(data, {
    getItem: { value: (k: string) => data[k] ?? null },
    setItem: { value: (k: string, v: string) => { data[k] = v; } },
    removeItem: { value: (k: string) => { delete data[k]; } },
  });
  const device = { onLine: false };
  Object.defineProperty(globalThis, "navigator", { value: device, configurable: true });
  Object.defineProperty(globalThis, "localStorage", { value: data, configurable: true });
  let owner = "a".repeat(64), posts = 0;
  try {
    globalThis.fetch = async (_url, init) => {
      if (init?.method !== "POST") return Response.json({ profile: owner });
      posts++;
      const input = JSON.parse(String(init.body));
      assert.equal(input.profile, "a".repeat(64));
      assert.deepEqual(input.actions, journey);
      return posts === 1 ? new Response(null, { status: 503 }) : Response.json({ saved: true });
    };
    write({ id: randomUUID(), owner: "guest", started: new Date().toISOString(), language: "ar", actions: journey });
    await reconcile();
    assert.equal(posts, 0);
    device.onLine = true;
    await reconcile();
    assert.equal(posts, 1);
    data["mindtrace.progress.v1"] = "test-only";
    owner = "b".repeat(64);
    await reconcile();
    assert.equal(records().length, 0);
    assert.equal(data["mindtrace.progress.v1"], undefined);
    assert.equal(posts, 1);
    owner = "a".repeat(64);
    await Promise.all([reconcile(), reconcile()]);
    await reconcile();
    assert.equal(posts, 2);
    assert.equal(records()[0].saved, journey.length);
    assert.equal(data["mindtrace.progress.v1"], "test-only");
    const demo = { id: randomUUID(), bank: "algebra-v1", owner, language: "fr", started: new Date().toISOString(), actions: ["a"] };
    write(demo);
    assert.equal(write({ ...demo, actions: ["b"] }), false);
    let sent = 0;
    globalThis.fetch = async (_url, init) => {
      if (init?.method !== "POST") return Response.json({ profile: owner });
      const upload = JSON.parse(String(init.body));
      assert.equal(upload.bank, demo.bank);
      assert.equal(upload.id, demo.id);
      sent++;
      if (sent === 1) write({ ...demo, actions: ["a", "a", "next"] });
      return Response.json({ saved: true });
    };
    await reconcile();
    assert.equal(sent, 2);
    assert.equal(records(owner, demo.bank)[0].saved, 3);
    assert.equal(records().length, 1);
  } finally {
    globalThis.fetch = original;
    if (storage) Object.defineProperty(globalThis, "localStorage", storage);
    else Reflect.deleteProperty(globalThis, "localStorage");
    if (nav) Object.defineProperty(globalThis, "navigator", nav);
  }
});
