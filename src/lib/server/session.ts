import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { State } from "./engine.ts";
import { invalidSession, unavailable } from "./errors.ts";

export const maxToken = 96 * 1024;
export function hasSecret() {
  return (process.env.SESSION_SECRET?.trim().length ?? 0) >= 32;
}

// Local sample-only fallback. With no server secret, a process restart invalidates samples.
const local = globalThis as typeof globalThis & { mindTraceSampleKey?: Buffer };
function key(sampleOnly: boolean) {
  if (sampleOnly) return local.mindTraceSampleKey ??= randomBytes(32);
  if (!hasSecret()) throw invalidSession();
  return createHash("sha256").update(process.env.SESSION_SECRET!).digest();
}

export function seal(state: State) {
  const sampleOnly = state.mode === "sample" && !hasSecret();
  const header = Buffer.from([1, Number(sampleOnly)]);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(sampleOnly), iv);
  cipher.setAAD(header);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(state), "utf8"), cipher.final()]);
  const token = Buffer.concat([header, iv, cipher.getAuthTag(), encrypted]).toString("base64url");
  if (token.length > maxToken) throw unavailable();
  return token;
}

function decode(token: string): State {
  try {
    if (token.length > maxToken || !/^[A-Za-z0-9_-]+$/.test(token)) throw invalidSession();
    const bytes = Buffer.from(token, "base64url");
    if (bytes.length < 31 || bytes[0] !== 1 || bytes[1] > 1 || bytes.toString("base64url") !== token) {
      throw invalidSession();
    }
    const sampleOnly = bytes[1] === 1;
    const decipher = createDecipheriv("aes-256-gcm", key(sampleOnly), bytes.subarray(2, 14));
    decipher.setAAD(bytes.subarray(0, 2));
    decipher.setAuthTag(bytes.subarray(14, 30));
    const state: State = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(30)), decipher.final()]).toString("utf8"));
    if (sampleOnly && state.mode !== "sample") throw invalidSession();
    return state;
  } catch {
    throw invalidSession();
  }
}

export function open(token: string) {
  const state = decode(token);
  if (state.expires <= Date.now()) throw invalidSession();
  return state;
}

// An older sample can finish offline after expiry. Only accept it for owner-checked
// replay of bundled content, never for live lessons or renewing a session.
export function openSampleForSync(token: string) {
  const state = decode(token);
  if (state.mode !== "sample") throw invalidSession();
  return state;
}
