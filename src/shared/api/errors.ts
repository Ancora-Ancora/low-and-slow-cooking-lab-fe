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

  constructor(
    status: number,
    problem?: {
      title?: string;
      detail?: string;
      errors?: ValidationErrorItem[];
      existing?: ExistingRef;
      cooksInUse?: number;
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
