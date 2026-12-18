import "server-only";
import { z } from "zod";
import { ApiFailure, invalidSession, unavailable } from "./errors.ts";
import { maxToken } from "./session.ts";

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function readJson(source: Request | Response, max: number): Promise<unknown> {
  const tooLarge = () => new ApiFailure(413, "INVALID_INPUT", "The request is too large.");
  if (Number(source.headers.get("content-length")) > max) throw tooLarge();
  const reader = source.body?.getReader();
  if (!reader) throw new SyntaxError();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      void reader.cancel().catch(() => {});
      throw tooLarge();
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export const tokenBody = z.strictObject({ sessionToken: z.string().min(1).max(maxToken) });

export function post<T>(schema: z.ZodType<T>, handle: (data: T, req: Request) => unknown, session = false) {
  return async (req: Request) => {
    try {
      const invalid = new ApiFailure(400, "INVALID_INPUT", "Check your input. Live lessons require 10–6000 characters.");
      if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
        throw new ApiFailure(415, "INVALID_INPUT", "Send a JSON request.");
      }
      let body;
      try {
        body = await readJson(req, session ? maxToken + 1024 : 40 * 1024);
      } catch (error) {
        if (error instanceof ApiFailure) throw error;
        throw new ApiFailure(400, "INVALID_INPUT", "Send a valid JSON request.");
      }
      const result = schema.safeParse(body);
      if (!result.success) {
        if (session) {
          if (!tokenBody.strip().safeParse(body).success) throw invalidSession();
          throw new ApiFailure(400, "INVALID_INPUT", "Check the submitted question and option.");
        }
        throw invalid;
      }
      const resultBody = await handle(result.data, req);
      return resultBody instanceof Response ? resultBody : json(resultBody);
    } catch (error) {
      const failure = error instanceof ApiFailure ? error : unavailable();
      return json({ error: { code: failure.code, message: failure.message } }, failure.status);
    }
  };
}
