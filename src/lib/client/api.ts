import type { Mode, Session } from './types';

export type StatusResponse = {
  liveAvailable: boolean;
  liveRequiresCode: boolean;
  sampleAvailable: true;
};

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }

  /** The server no longer knows this session (expired, restarted, invalid token). */
  get isSessionLost(): boolean {
    return (
      this.status === 404 ||
      this.status === 410 ||
      /SESSION|TOKEN/i.test(this.code)
    );
  }
}

const DEFAULT_TIMEOUT_MS = 30_000;

async function request<T>(
  path: string,
  init: { method: 'GET' | 'POST'; body?: unknown; timeoutMs?: number; signal?: AbortSignal },
): Promise<T> {
  const controller = new AbortController();
  const timeoutMs = init.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onOuterAbort = () => controller.abort();
  init.signal?.addEventListener('abort', onOuterAbort);

  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method,
      headers: init.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'same-origin',
      redirect: 'error',
    });
  } catch {
    if (init.signal?.aborted) throw new ApiError('CANCELLED', 'Request cancelled.');
    if (timedOut) {
      throw new ApiError(
        'TIMEOUT',
        'The server took too long to respond. Try again in a moment.',
      );
    }
    throw new ApiError(
      'NETWORK_ERROR',
      "Couldn't reach the MindTrace server. Check your connection and try again.",
    );
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', onOuterAbort);
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = (data as { error?: { code?: unknown; message?: unknown } } | null)?.error;
    const code = typeof err?.code === 'string' ? err.code : `HTTP_${res.status}`;
    const message =
      typeof err?.message === 'string' && err.message.trim()
        ? err.message
        : `The server returned an error (${res.status}).`;
    throw new ApiError(code, message, res.status);
  }

  if (data === null) {
    throw new ApiError('BAD_RESPONSE', 'The server sent an unreadable response.', res.status);
  }
  return data as T;
}

export async function getStatus(signal?: AbortSignal): Promise<StatusResponse> {
  // Only retry the read. Replaying a generation POST could spend quota twice.
  for (let attempt = 0; ; attempt++) {
    if (signal?.aborted) throw new ApiError('CANCELLED', 'Request cancelled.');
    try {
      const data = await request<StatusResponse>('/api/status', { method: 'GET', timeoutMs: 5000, signal });
      if (typeof data.liveAvailable !== 'boolean' || typeof data.liveRequiresCode !== 'boolean' || data.sampleAvailable !== true) {
        throw new ApiError('BAD_RESPONSE', 'Invalid availability response.');
      }
      return data;
    } catch (error) {
      if (attempt || signal?.aborted || !(error instanceof ApiError) || (error.status && error.status < 500)) throw error;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
}

export function analyze(
  input: { mode: Mode; text?: string; accessCode?: string },
  signal?: AbortSignal,
) {
  return request<Session>('/api/analyze', {
    method: 'POST',
    body: input,
    // Live generation can legitimately take a while; the sample is fast.
    timeoutMs: input.mode === 'live' ? 75_000 : 20_000,
    signal,
  });
}

export function answer(input: { sessionToken: string; questionId: string; optionId: string }) {
  return request<Session>('/api/answer', { method: 'POST', body: input, timeoutMs: 45_000 });
}

export function continueSession(input: { sessionToken: string }) {
  return request<Session>('/api/continue', { method: 'POST', body: input, timeoutMs: 45_000 });
}
