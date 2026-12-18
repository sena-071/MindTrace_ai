import { z } from "zod";
import { grade, present } from "@/lib/server/engine";
import { post, tokenBody } from "@/lib/server/http";
import { open, seal } from "@/lib/server/session";

export const runtime = "nodejs";
const input = tokenBody.extend({ questionId: z.string().min(1).max(64), optionId: z.string().min(1).max(32) });

export const POST = post(input, ({ sessionToken, questionId, optionId }) => {
  const state = open(sessionToken);
  const feedback = grade(state, questionId, optionId);
  return present(state, seal(state), feedback);
}, true);
