import { isIP } from "node:net";

import { ApiError } from "@veil/api";

const WINDOW_MS = 60 * 60 * 1_000;
const MAX_SESSIONS_PER_IP = 5;
const MAX_SESSIONS_GLOBAL = 100;

interface Bucket {
  count: number;
  readonly sessionKeys: Set<string>;
  windowStartedAt: number;
}

function resetExpired(bucket: Bucket, now: number): void {
  if (now - bucket.windowStartedAt < WINDOW_MS) return;
  bucket.count = 0;
  bucket.sessionKeys.clear();
  bucket.windowStartedAt = now;
}

function clientIp(request: Request): string | undefined {
  const candidate =
    request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim() ??
    request.headers.get("x-real-ip")?.trim();
  return candidate !== undefined && isIP(candidate) !== 0
    ? candidate
    : undefined;
}

export class DemoRateLimiter {
  readonly #buckets = new Map<string, Bucket>();
  readonly #globalBucket: Bucket = {
    count: 0,
    sessionKeys: new Set(),
    windowStartedAt: Date.now(),
  };

  enforce(ip: string, sessionKey: string, now = Date.now()): void {
    resetExpired(this.#globalBucket, now);
    if (this.#globalBucket.sessionKeys.has(sessionKey)) return;

    const existing = this.#buckets.get(ip);
    if (existing !== undefined) resetExpired(existing, now);
    const bucket = existing ?? {
      count: 0,
      sessionKeys: new Set<string>(),
      windowStartedAt: now,
    };

    if (bucket.sessionKeys.has(sessionKey)) return;
    if (
      bucket.count >= MAX_SESSIONS_PER_IP ||
      this.#globalBucket.count >= MAX_SESSIONS_GLOBAL
    ) {
      throw new ApiError(
        "INVALID_REQUEST",
        "The hosted demo session limit has been reached; retry later.",
        { status: 429, retryable: true },
      );
    }

    // Do not retain a new IP bucket until the reservation succeeds. This keeps
    // rejected spoofed addresses from growing the map after the global cap.
    this.#buckets.set(ip, bucket);
    bucket.count += 1;
    bucket.sessionKeys.add(sessionKey);
    this.#globalBucket.count += 1;
    this.#globalBucket.sessionKeys.add(sessionKey);

    if (this.#buckets.size > MAX_SESSIONS_GLOBAL) {
      for (const [key, value] of this.#buckets) {
        if (now - value.windowStartedAt >= WINDOW_MS) this.#buckets.delete(key);
      }
    }
  }
}

const hostedDemoRateLimiter = new DemoRateLimiter();

export function enforceDemoRateLimit(
  request: Request,
  sessionKey: string,
): void {
  if (process.env.VEIL_NETWORK !== "devnet") return;
  const ip = clientIp(request);
  if (ip === undefined) {
    throw new ApiError(
      "INVALID_REQUEST",
      "The hosted demo could not identify the requesting client.",
      { status: 403 },
    );
  }
  hostedDemoRateLimiter.enforce(ip, sessionKey);
}
