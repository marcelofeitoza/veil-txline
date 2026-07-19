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

import { DemoRateLimiter } from "../lib/demo-rate-limit";

describe("hosted demo rate limiter", () => {
  it("limits unique identities per IP while preserving idempotent retries", () => {
    const limiter = new DemoRateLimiter();
    const now = Date.now();
    for (let index = 0; index < 5; index += 1) {
      limiter.enforce("203.0.113.1", `recipient-${String(index)}`, now);
    }

    expect(() => {
      limiter.enforce("203.0.113.1", "recipient-5", now);
    }).toThrow(/session limit/u);
    expect(() => {
      limiter.enforce("203.0.113.99", "recipient-0", now);
    }).not.toThrow();
  });

  it("enforces a process-wide budget even when source addresses change", () => {
    const limiter = new DemoRateLimiter();
    const now = Date.now();
    for (let index = 0; index < 100; index += 1) {
      limiter.enforce(
        `2001:db8::${index.toString(16)}`,
        `recipient-${String(index)}`,
        now,
      );
    }

    expect(() => {
      limiter.enforce("2001:db8::ffff", "recipient-over-budget", now);
    }).toThrow(/session limit/u);
  });

  it("starts a fresh budget window after one hour", () => {
    const limiter = new DemoRateLimiter();
    const now = Date.now();
    for (let index = 0; index < 5; index += 1) {
      limiter.enforce("203.0.113.2", `old-${String(index)}`, now);
    }

    expect(() => {
      limiter.enforce("203.0.113.2", "new", now + 3_600_001);
    }).not.toThrow();
  });
});
