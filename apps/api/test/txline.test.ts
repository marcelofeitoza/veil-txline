import { createHash } from "node:crypto";

import {
  getResolveMarketInstruction,
  type TxlineProofNode,
  type TxlineStatValidationResponse,
} from "@veil/client";
import { address } from "@solana/kit";
import { describe, expect, it, vi } from "vitest";

import { ApiError, toPublicError } from "../src/errors.js";
import { fetchTxlineFinalScoreProof } from "../src/txline/client.js";
import { prepareResolutionProof } from "../src/txline/proof.js";

function range(start: number): number[] {
  return Array.from({ length: 32 }, (_, index) => (start + index) & 0xff);
}

function node(start: number, isRightSibling: boolean): TxlineProofNode {
  return { hash: range(start), isRightSibling };
}

function goldenResponse(): TxlineStatValidationResponse {
  return {
    summary: {
      fixtureId: 42,
      updateStats: {
        updateCount: 2,
        minTimestamp: "1700000000000",
        maxTimestamp: "1700000299999",
      },
      eventStatsSubTreeRoot: range(0x00),
    },
    subTreeProof: [node(0x20, false)],
    mainTreeProof: [node(0x40, true), node(0x60, false)],
    eventStatRoot: range(0x80),
    statsToProve: [
      { key: 1, value: 2, period: 100 },
      { key: 2, value: 1, period: 100 },
    ],
    statProofs: [[node(0xa0, true)], [node(0xc0, false), node(0xe0, true)]],
  };
}

function sha256(bytes: Iterable<number>): string {
  return createHash("sha256").update(Uint8Array.from(bytes)).digest("hex");
}

describe("TxLINE server boundary", () => {
  it("matches the pinned synthetic V2 golden vector", async () => {
    const prepared = await prepareResolutionProof(goldenResponse(), {
      fixtureId: 42n,
      proofTimestampMs: 1_700_000_000_000n,
    });
    expect(prepared.validationInput).toHaveLength(342);
    expect(sha256(prepared.validationInput)).toBe(
      "6f8272a5bbfdb1b1560d681e71866578a5084ae3763214b24e379430aff820ae",
    );
    expect(prepared.epochDay).toBe(19_675);
    expect(prepared.dailyRoot).toBe(
      "FyLytXEGvCCgYTfwi8QC7DrVCbv37ecWCqvdC2AJWe5R",
    );
    expect(prepared.rootBump).toBe(255);

    const instruction = getResolveMarketInstruction({
      market: address("11111111111111111111111111111111"),
      dailyRoot: prepared.dailyRoot,
      rootBump: prepared.rootBump,
      validationInput: prepared.validationInput,
    });
    const data = instruction.data;
    expect(data).toBeDefined();
    if (data === undefined) throw new Error("missing instruction data");
    expect(data).toHaveLength(345);
    expect([...data.slice(0, 3)]).toEqual([1, 2, 255]);
    expect([...data.slice(3)]).toEqual([...prepared.validationInput]);
    expect(sha256(data)).toBe(
      "2e0b3778c56beb149009a924e33a0826847f3c20383ef99f90c4f730e8012b5d",
    );
  });

  it("allows 23 total proof nodes and rejects 24 before transaction assembly", async () => {
    const response = goldenResponse();
    const proofNodes = Array.from({ length: 24 }, (_, index) =>
      node(index, index % 2 === 0),
    );
    const atLimit: TxlineStatValidationResponse = {
      ...response,
      subTreeProof: proofNodes.slice(0, 6),
      mainTreeProof: proofNodes.slice(6, 12),
      statProofs: [proofNodes.slice(12, 18), proofNodes.slice(18, 23)],
    };
    const prepared = await prepareResolutionProof(atLimit, {
      fixtureId: 42n,
      proofTimestampMs: 1_700_000_000_000n,
    });
    expect(prepared.validationInput).toHaveLength(903);

    const tooLarge: TxlineStatValidationResponse = {
      ...atLimit,
      statProofs: [proofNodes.slice(12, 18), proofNodes.slice(18, 24)],
    };
    await expect(
      prepareResolutionProof(tooLarge, {
        fixtureId: 42n,
        proofTimestampMs: 1_700_000_000_000n,
      }),
    ).rejects.toMatchObject({ code: "PROOF_SHAPE_INVALID" });
  });

  it("sends both secret headers but never exposes them in a public failure", async () => {
    const fetchImpl = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(JSON.stringify(goldenResponse()), {
          headers: { "content-type": "application/json" },
          status: 200,
        }),
      ),
    );
    await fetchTxlineFinalScoreProof(
      {
        baseUrl: "https://txline-dev.txodds.com",
        guestJwt: "guest-secret",
        apiToken: "api-secret",
      },
      42n,
      77n,
      fetchImpl,
    );
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    const urlString =
      typeof url === "string" ? url : url instanceof URL ? url.href : url?.url;
    expect(urlString).toContain("fixtureId=42");
    expect(urlString).toContain("seq=77");
    expect(urlString).toContain("statKeys=1%2C2");
    expect(init?.headers).toMatchObject({
      authorization: "Bearer guest-secret",
      "x-api-token": "api-secret",
    });

    const publicFailure = toPublicError(
      new ApiError("TXLINE_UNAVAILABLE", "TxLINE is temporarily unavailable.", {
        cause: { authorization: "Bearer guest-secret", token: "api-secret" },
      }),
      "request-1",
    );
    expect(JSON.stringify(publicFailure)).not.toContain("guest-secret");
    expect(JSON.stringify(publicFailure)).not.toContain("api-secret");
  });

  it("rejects an oversized chunked response without trusting content-length", async () => {
    const fetchImpl = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response("x".repeat(200_001), {
          headers: { "content-type": "application/json" },
          status: 200,
        }),
      ),
    );

    await expect(
      fetchTxlineFinalScoreProof(
        {
          baseUrl: "https://txline-dev.txodds.com",
          guestJwt: "guest-secret",
          apiToken: "api-secret",
        },
        42n,
        77n,
        fetchImpl,
      ),
    ).rejects.toMatchObject({ code: "PROOF_SHAPE_INVALID" });
  });
});
