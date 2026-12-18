import { present, resume } from "@/lib/server/engine";
import { post, tokenBody } from "@/lib/server/http";
import { open, seal } from "@/lib/server/session";

export const runtime = "nodejs";

export const POST = post(tokenBody, ({ sessionToken }) => {
  const state = open(sessionToken);
  resume(state);
  return present(state, seal(state), null);
}, true);
