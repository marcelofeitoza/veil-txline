import { ApiError } from "@veil/api";

export function enforceSameOriginRequest(
  request: Request,
  options: { readonly requireOrigin: boolean },
): void {
  const origin = request.headers.get("origin");
  const expectedOrigin = new URL(request.url).origin;
  if (
    (options.requireOrigin && origin === null) ||
    (origin !== null && origin !== expectedOrigin)
  ) {
    throw new ApiError(
      "INVALID_REQUEST",
      "Cross-origin demo requests are not allowed.",
      { status: 403 },
    );
  }

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite !== null && fetchSite !== "same-origin") {
    throw new ApiError(
      "INVALID_REQUEST",
      "Cross-site demo requests are not allowed.",
      { status: 403 },
    );
  }
}

export async function readBoundedRequestText(
  request: Request,
  maxBytes: number,
): Promise<string> {
  const declaredLength = request.headers.get("content-length");
  if (
    declaredLength !== null &&
    /^\d+$/u.test(declaredLength) &&
    Number(declaredLength) > maxBytes
  ) {
    throw new ApiError("INVALID_REQUEST", "The request body is too large.", {
      status: 413,
    });
  }
  if (request.body === null) return "";

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    let chunk = await reader.read();
    while (!chunk.done) {
      total += chunk.value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new ApiError(
          "INVALID_REQUEST",
          "The request body is too large.",
          { status: 413 },
        );
      }
      text += decoder.decode(chunk.value, { stream: true });
      chunk = await reader.read();
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}
