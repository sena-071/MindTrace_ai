import { resume } from "@/lib/server/engine";
import { post, tokenBody } from "@/lib/server/http";
import { open } from "@/lib/server/session";
import { sessionResponse } from "@/lib/server/history";

export const runtime = "nodejs";

export const POST = post(tokenBody, ({ sessionToken }, req) => {
  const state = open(sessionToken);
  resume(state);
  return sessionResponse(req, state, null);
}, true);
