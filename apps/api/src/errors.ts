export type PublicErrorCode =
  | "CONFIGURATION_ERROR"
  | "INVALID_REQUEST"
  | "MARKET_NOT_FOUND"
  | "MARKET_NOT_RESOLVABLE"
  | "PROOF_NOT_FINAL"
  | "PROOF_SHAPE_INVALID"
  | "TXLINE_UNAVAILABLE"
  | "ONCHAIN_VALIDATION_FAILED";

export class ApiError extends Error {
  readonly code: PublicErrorCode;
  readonly status: number;
  readonly retryable: boolean;

  constructor(
    code: PublicErrorCode,
    message: string,
    options: {
      readonly status?: number;
      readonly retryable?: boolean;
      readonly cause?: unknown;
    } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "ApiError";
    this.code = code;
    this.status = options.status ?? 400;
    this.retryable = options.retryable ?? false;
  }
}

export interface PublicErrorBody {
  readonly error: {
    readonly code: PublicErrorCode;
    readonly message: string;
    readonly retryable: boolean;
    readonly requestId: string;
  };
}

export function toPublicError(
  error: unknown,
  requestId: string,
): {
  readonly body: PublicErrorBody;
  readonly status: number;
} {
  const safe =
    error instanceof ApiError
      ? error
      : new ApiError(
          "ONCHAIN_VALIDATION_FAILED",
          "The request could not be completed.",
          {
            status: 500,
            retryable: true,
            cause: error,
          },
        );
  return {
    status: safe.status,
    body: {
      error: {
        code: safe.code,
        message: safe.message,
        retryable: safe.retryable,
        requestId,
      },
    },
  };
}
