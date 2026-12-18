import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { ApiStatus } from "../contracts.ts";
import { hasSecret } from "./session.ts";
import { ApiFailure } from "./errors.ts";

export function status(): ApiStatus {
  const liveRequiresCode = process.env.NODE_ENV === "production";
  return {
    liveAvailable: Boolean(hasSecret() && process.env.GROQ_API_KEY?.trim() &&
      process.env.GROQ_MODEL?.trim() && (!liveRequiresCode || process.env.LIVE_ACCESS_CODE?.trim())),
    liveRequiresCode, sampleAvailable: true,
  };
}

const windows = new Map<string, { until: number; count: number }>();

function throttle(key: string, limit: number) {
  const now = Date.now();
  let window = windows.get(key);
  if (!window || window.until <= now) {
    if (windows.size >= 1000) windows.clear();
    window = { until: now + 60000, count: 0 };
    windows.set(key, window);
  }
  if (++window.count > limit) throw new ApiFailure(429, "RATE_LIMITED", "Please wait a minute or try the sample demo.");
}

const digest = (text: string) => createHash("sha256").update(text).digest();

export function authorize(request: Request, code?: string) {
  const config = status();
  if (!config.liveAvailable) {
    throw new ApiFailure(503, "LIVE_NOT_CONFIGURED", "Live analysis is unavailable. Open the sample demo to practice.");
  }
  const client = digest(request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local").toString("hex");
  throttle(client, 6);
  if (config.liveRequiresCode && !timingSafeEqual(digest(code ?? ""), digest(process.env.LIVE_ACCESS_CODE!))) {
    throw new ApiFailure(403, "ACCESS_CODE_REQUIRED", "Enter a valid live access code or use the sample demo.");
  }
  throttle("generation", 12);
}
