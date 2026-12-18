import { z } from "zod";
import { start } from "@/lib/server/engine";
import { generate } from "@/lib/server/groq";
import { post } from "@/lib/server/http";
import { authorize } from "@/lib/server/live";
import { sample } from "@/lib/server/sample";
import { sessionResponse } from "@/lib/server/history";

export const runtime = "nodejs";
export const maxDuration = 60;
const accessCode = z.string().max(256).optional();
const input = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("sample"), text: z.string().optional(), accessCode }),
  z.strictObject({ mode: z.literal("live"), text: z.string().trim().min(10).max(6000), accessCode }),
]);

export const POST = post(input, async (data, req) => {
  if (data.mode === "live") authorize(req, data.accessCode);
  const bank = data.mode === "live" ? await generate(data.text) : sample;
  const state = start(data.mode, bank);
  return sessionResponse(req, state, null, true);
});
