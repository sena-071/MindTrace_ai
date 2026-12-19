import "server-only";
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type { Feedback, Session } from "../contracts.ts";
import { present, replayDemo, start, type State } from "./engine.ts";
import { json } from "./http.ts";
import { sample } from "./sample.ts";
import { hasSecret, openSampleForSync, seal } from "./session.ts";
import { replay } from "../offline/lesson.mjs";

const lifetime = 90 * 86400;
const cookieName = () => process.env.NODE_ENV === "production" ? "__Host-mindtrace" : "mindtrace-dev";
const configured = () => !!process.env.DATABASE_URL && hasSecret();
const mac = (value: string) => createHmac("sha256", process.env.SESSION_SECRET!).update(value).digest();

function learner(req: Request) {
  const name = cookieName() + "=";
  const pair = req.headers.get("cookie")?.split(";").map(v => v.trim()).find(v => v.startsWith(name));
  const value = pair?.slice(name.length);
  if (!value || !/^\d{10}\.[\w-]{43}\.[\w-]{43}$/.test(value)) return;
  const [expiry, nonce, signature] = value.split(".");
  const expected = mac("cookie:" + expiry + "." + nonce).toString("base64url");
  if (Number(expiry) <= Date.now() / 1000 || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return;
  return mac("learner:" + nonce).toString("hex");
}

function issueCookie() {
  const nonce = randomBytes(32).toString("base64url");
  const body = (Math.floor(Date.now() / 1000) + lifetime) + "." + nonce;
  const value = body + "." + mac("cookie:" + body).toString("base64url");
  return { owner: mac("learner:" + nonce).toString("hex"), cookie: cookieName() + "=" + value +
    "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + lifetime + (process.env.NODE_ENV === "production" ? "; Secure" : "") };
}

function scoped(owner: string) {
  const sql = neon(process.env.DATABASE_URL!, {
    fetchOptions: { cache: "no-store", signal: AbortSignal.timeout(3500), redirect: "error" },
  });
  // SET LOCAL and transaction-local identity cannot survive a pooled connection.
  const run = async (query: ReturnType<typeof sql>) => {
    const rows = await sql.transaction([
      sql`SET LOCAL ROLE mindtrace_history_runtime`,
      sql`SELECT set_config('mindtrace.learner', ${owner}, true)`,
      query,
    ]);
    return rows[2];
  };
  return { sql, run };
}

type Binding = NonNullable<State["history"]>;

type Snapshot = Pick<Session, "mode" | "stage" | "lesson" | "attempts" | "progress" | "suspectedGapId">;
async function save(binding: Binding, session: Snapshot) {
  const { owner, id, started } = binding;
  const { sql, run } = scoped(owner);
  const { mode, stage, lesson, attempts, progress, suspectedGapId } = session;
  // Never write the token, bank, pasted input, access code, or future answers.
  const rows = await run(sql`
    INSERT INTO mindtrace.learning_history AS stored
      (learner_id, lesson_id, started_at, mode, stage, knowledge_map, results, progress, suspected_gap_id)
    VALUES (${owner}, ${id}, ${started}, ${mode}, ${stage}, ${JSON.stringify(lesson)}::jsonb,
            ${JSON.stringify(attempts)}::jsonb, ${JSON.stringify(progress)}::jsonb, ${suspectedGapId})
    ON CONFLICT (learner_id, lesson_id) DO UPDATE SET
      updated_at = clock_timestamp(), stage = excluded.stage, knowledge_map = excluded.knowledge_map,
      results = excluded.results, progress = excluded.progress, suspected_gap_id = excluded.suspected_gap_id
    WHERE stored.learner_id = ${owner} AND stored.mode = excluded.mode
      AND stored.started_at = excluded.started_at
      AND stored.knowledge_map->>'targetConceptId' = excluded.knowledge_map->>'targetConceptId'
      AND stored.stage <> 'complete'
      AND (jsonb_array_length(excluded.results) > jsonb_array_length(stored.results)
           OR (stored.stage = 'remediation' AND excluded.stage = 'question' AND stored.results = excluded.results))
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(stored.results) WITH ORDINALITY AS prev(item, n)
        WHERE excluded.results -> (prev.n::int - 1) IS DISTINCT FROM prev.item
      )
    RETURNING lesson_id
  `);
  if (rows.length) return true;
  // An identical retransmission can be acknowledged, a conflicting branch cannot.
  const existing = await run(sql`
    SELECT 1 FROM mindtrace.learning_history WHERE learner_id = ${owner} AND lesson_id = ${id}
      AND results = ${JSON.stringify(attempts)}::jsonb AND stage = ${stage}
      AND knowledge_map = ${JSON.stringify(lesson)}::jsonb
  `);
  return existing.length === 1;
}

function scope(owner: string) {
  return mac("offline-v1:" + owner).toString("hex");
}

export function profileResponse(req: Request) {
  if (!configured()) return json({ profile: null });
  const existing = learner(req);
  if (existing) return json({ profile: scope(existing) });
  const { owner, cookie } = issueCookie();
  const response = json({ profile: scope(owner) });
  response.headers.set("Set-Cookie", cookie);
  return response;
}

export async function syncPractice(req: Request, input: {
  bank?: "algebra-v1"; base?: string;
  profile: string; id: string; language: string; actions: string[]; started: string;
}) {
  const owner = configured() ? learner(req) : undefined;
  if (!owner || scope(owner) !== input.profile) {
    return json({ error: { code: "INVALID_PROFILE", message: "Open this practice in the original browser." } }, 403);
  }
  let snapshot;
  let binding = { owner, id: input.id, started: input.started };
  try {
    if (input.bank === "algebra-v1") {
      const state = input.base ? openSampleForSync(input.base) : start("sample", sample);
      if (state.history) {
        if (state.history.owner !== owner) return json({ error: { code: "INVALID_PROFILE", message: "Wrong browser." } }, 403);
        binding = state.history;
      }
      snapshot = replayDemo(state, input.actions);
    } else {
      snapshot = replay(input.language, input.actions) as Snapshot;
    }
  } catch {
    return json({ error: { code: "INVALID_INPUT", message: "Invalid practice sequence." } }, 400);
  }
  try {
    const stored = await save(binding, snapshot);
    return stored ? json({ saved: true }) :
      json({ error: { code: "HISTORY_CONFLICT", message: "This practice already has different results." } }, 409);
  } catch {
    return json({ error: { code: "HISTORY_UNAVAILABLE", message: "Progress remains on this device." } }, 503);
  }
}

let retryAfter = 0;
export async function sessionResponse(req: Request, s: State, feedback: Feedback | null, initial = false) {
  let cookie: string | undefined;
  let owner = configured() ? learner(req) : undefined;
  if (initial && configured()) {
    if (!owner) ({ owner, cookie } = issueCookie());
    s.history = { owner, id: randomUUID(), started: new Date().toISOString() };
  }
  const session = present(s, seal(s), feedback);
  const response = json(session);
  if (cookie) response.headers.set("Set-Cookie", cookie);
  // A copied session token never grants access to or modifies another browser's history.
  // A later successful request writes the complete snapshot after a temporary outage.
  if (s.history && s.history.owner === owner && Date.now() >= retryAfter) {
    try {
      await save(s.history, session);
    } catch {
      retryAfter = Date.now() + 10000;
      console.warn("Learning history unavailable. Continuing with encrypted session.");
    }
  }
  return response;
}

export async function historyResponse(req: Request) {
  const owner = configured() ? learner(req) : undefined;
  if (!owner) return json({ lessons: [] });
  try {
    const { sql, run } = scoped(owner);
    const lessons = await run(sql`
      SELECT lesson_id AS id, started_at AS "startedAt", updated_at AS "updatedAt", mode, stage,
             knowledge_map AS lesson, results AS attempts, progress, suspected_gap_id AS "suspectedGapId"
      FROM mindtrace.learning_history WHERE learner_id = ${owner}
      ORDER BY updated_at DESC, lesson_id LIMIT 25
    `);
    return json({ lessons });
  } catch {
    return json({ error: { code: "HISTORY_UNAVAILABLE", message: "History is temporarily unavailable. You can still practice." } }, 503);
  }
}
