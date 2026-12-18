import { z } from "zod";
import { grade } from "@/lib/server/engine";
import { post, tokenBody } from "@/lib/server/http";
import { open } from "@/lib/server/session";
import { sessionResponse } from "@/lib/server/history";

export const runtime = "nodejs";
const input = tokenBody.extend({ questionId: z.string().min(1).max(64), optionId: z.string().min(1).max(32) });

export const POST = post(input, ({ sessionToken, questionId, optionId }, req) => {
  const state = open(sessionToken);
  const feedback = grade(state, questionId, optionId);
  return sessionResponse(req, state, feedback);
}, true);
