import type {
  DemoSessionResponse,
  MarketResponse,
  PublicErrorBody,
  ResolveMarketResult,
} from "@veil/api";

export class BrowserApiError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(body: PublicErrorBody) {
    super(body.error.message);
    this.name = "BrowserApiError";
    this.code = body.error.code;
    this.retryable = body.error.retryable;
  }
}

async function jsonRequest<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(input, { cache: "no-store", ...init });
  const body: unknown = await response.json();
  if (!response.ok) throw new BrowserApiError(body as PublicErrorBody);
  return body as T;
}

export function createSession(
  recipient: string,
  requestId: string,
  ownershipSignature: string,
): Promise<DemoSessionResponse> {
  return jsonRequest<DemoSessionResponse>("/api/demo/session", {
    body: JSON.stringify({ ownershipSignature, recipient, requestId }),
    headers: { "content-type": "application/json", "x-request-id": requestId },
    method: "POST",
  });
}

export function fetchMarket(
  market: string,
  position?: string,
): Promise<MarketResponse> {
  const params = new URLSearchParams();
  if (position !== undefined) params.set("position", position);
  const query = params.size === 0 ? "" : `?${params.toString()}`;
  return jsonRequest<MarketResponse>(
    `/api/markets/${encodeURIComponent(market)}${query}`,
  );
}

export function resolveMarket(market: string): Promise<ResolveMarketResult> {
  return jsonRequest<ResolveMarketResult>(
    `/api/markets/${encodeURIComponent(market)}/resolve`,
    {
      method: "POST",
    },
  );
}
