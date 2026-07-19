import { describe, expect, it, vi } from "vitest";

vi.mock("@veil/api", () => ({
  ApiError: class extends Error {
    readonly status: number;

    constructor(
      _code: string,
      message: string,
      options: { readonly status?: number } = {},
    ) {
      super(message);
      this.status = options.status ?? 400;
    }
  },
}));

import {
  enforceSameOriginRequest,
  readBoundedRequestText,
} from "../lib/server-request";

function post(headers: HeadersInit = {}, body = "{}"): Request {
  return new Request("https://veil.example/api/demo/session", {
    body,
    headers,
    method: "POST",
  });
}

describe("server request boundary", () => {
  it("requires an exact same-origin browser request for hosted devnet", () => {
    expect(() => {
      enforceSameOriginRequest(post(), { requireOrigin: true });
    }).toThrow(/cross-origin/iu);
    expect(() => {
      enforceSameOriginRequest(post({ origin: "https://attacker.example" }), {
        requireOrigin: true,
      });
    }).toThrow(/cross-origin/iu);
    expect(() => {
      enforceSameOriginRequest(
        post({
          origin: "https://veil.example",
          "sec-fetch-site": "same-origin",
        }),
        { requireOrigin: true },
      );
    }).not.toThrow();
  });

  it("rejects cross-site fetch metadata even with a forged matching Origin", () => {
    expect(() => {
      enforceSameOriginRequest(
        post({
          origin: "https://veil.example",
          "sec-fetch-site": "cross-site",
        }),
        { requireOrigin: true },
      );
    }).toThrow(/cross-site/iu);
  });

  it("stops reading a streamed body at the byte limit", async () => {
    await expect(
      readBoundedRequestText(post({}, "12345"), 4),
    ).rejects.toMatchObject({ status: 413 });
    await expect(readBoundedRequestText(post({}, "éé"), 4)).resolves.toBe("éé");
  });
});
