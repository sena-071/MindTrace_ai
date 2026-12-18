import { z } from "zod";
import { post } from "@/lib/server/http";
import { profileResponse, syncPractice } from "@/lib/server/history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = profileResponse;
export const POST = post(z.strictObject({
  profile: z.string().regex(/^[0-9a-f]{64}$/),
  id: z.uuidv4(),
  language: z.enum(["en", "fr", "ar"]),
  started: z.iso.datetime(),
  actions: z.array(z.enum(["a", "b", "c", "d", "next"])).min(1).max(24),
}), (data, req) => syncPractice(req, data));
