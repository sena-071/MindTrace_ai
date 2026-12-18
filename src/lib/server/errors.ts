import "server-only";

export class ApiFailure extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function invalidSession() {
  return new ApiFailure(400, "INVALID_SESSION", "This session is invalid or expired. Restart the lesson.");
}

export function unavailable() {
  return new ApiFailure(503, "AI_UNAVAILABLE", "We couldn't generate a checked lesson. Try again or open the sample demo.");
}
