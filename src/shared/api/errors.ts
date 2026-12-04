import type { components } from "./schema";

type ValidationErrorItem = components["schemas"]["ValidationErrorItem"];
type ProblemDetails = components["schemas"]["ProblemDetails"];
type ExistingRef = components["schemas"]["ExistingRef"];

export class ApiError extends Error {
  readonly status: number;
  readonly title?: string;
  readonly detail?: string;
  readonly errors?: ValidationErrorItem[];
  readonly existing?: ExistingRef;
  readonly cooksInUse?: number;
  /** The cook an edit would duplicate (a `409`), from `same_cook_id` and `same_cook_number`. */
  readonly sameCook?: { id: string; number: number };

  constructor(
    status: number,
    problem?: {
      title?: string;
      detail?: string;
      errors?: ValidationErrorItem[];
      existing?: ExistingRef;
      cooksInUse?: number;
      sameCook?: { id: string; number: number };
    },
  ) {
    super(problem?.title ?? `HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.title = problem?.title;
    this.detail = problem?.detail;
    this.errors = problem?.errors;
    this.existing = problem?.existing;
    this.cooksInUse = problem?.cooksInUse;
    this.sameCook = problem?.sameCook;
  }
}

function isProblemDetails(body: unknown): body is ProblemDetails {
  return (
    typeof body === "object" &&
    body !== null &&
    typeof (body as { status?: unknown }).status === "number" &&
    typeof (body as { title?: unknown }).title === "string"
  );
}

export function toApiError(response: Response, body: unknown): ApiError {
  if (!isProblemDetails(body)) {
    return new ApiError(response.status);
  }
  return new ApiError(response.status, {
    title: body.title,
    detail: body.detail ?? undefined,
    errors: body.errors ?? undefined,
    existing: body.existing ?? undefined,
    cooksInUse: body.cooks_in_use ?? undefined,
    sameCook:
      body.same_cook_id != null && body.same_cook_number != null
        ? { id: body.same_cook_id, number: body.same_cook_number }
        : undefined,
  });
}

export function unwrap<T>(result: {
  data?: T;
  error?: unknown;
  response: Response;
}): T {
  if (result.response.ok) {
    return result.data as T;
  }
  throw toApiError(result.response, result.error);
}

/**
 * Whether a failure means the backend cannot be reached: a network failure, or
 * a 502, 503 or 504 (the be itself never emits them; the proxy or a gateway does).
 */
export function isUnreachable(error: unknown): boolean {
  if (error === null || error === undefined) return false;
  if (!(error instanceof ApiError)) return true;
  return error.status === 502 || error.status === 503 || error.status === 504;
}
