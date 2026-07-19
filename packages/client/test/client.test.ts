import { AccountRole, address, getAddressEncoder } from "@solana/kit";
import { describe, expect, it } from "vitest";

import {
  ByteReader,
  ByteWriter,
  MarketMode,
  Opcode,
  VEIL_PROGRAM_ADDRESS,
  bytesToHex,
  computeTicketCommitment,
  deriveMarketPda,
  derivePositionPda,
  deriveVaultPda,
  encodeDemoSessionOwnershipProof,
  encodeTicketPreimage,
  encodeTxlineStatValidationInput,
  getInitializeMarketInstruction,
  getRevealWinnerInstruction,
  type TicketFields,
} from "../src/index.js";

const authority = address("5vYBRiY5HNLw8uWn5Dw3hJxHy8gC3ZHAeK3kNfHtcF5F");
const recipient = address("9xQeWvG816bUx9EPfEZ9QHYqcnqK6fQHgP49iTTB9LLL");

describe("checked byte codec", () => {
  it("round trips integer boundaries", () => {
    const bytes = new ByteWriter()
      .u8(7)
      .i32(-5)
      .u64(2n ** 64n - 1n)
      .finish();
    const reader = new ByteReader(bytes);
    expect(reader.u8()).toBe(7);
    expect(reader.i32()).toBe(-5);
    expect(reader.u64()).toBe(2n ** 64n - 1n);
    reader.expectEof();
  });

  it("rejects truncation and overflow", () => {
    expect(() => new ByteReader(new Uint8Array(7)).u64()).toThrow(/truncated/u);
    expect(() => new ByteWriter().u64(2n ** 64n)).toThrow(/range/u);
  });
});

describe("ticket commitment", () => {
  it("has a fixed 185-byte preimage and binds funder", async () => {
    const [market] = await deriveMarketPda(authority, 1n);
    const fields: TicketFields = {
      market,
      outcome: 1,
      fixedStake: 50_000_000n,
      recipient,
      funder: authority,
      nonce: new Uint8Array(32).fill(0x2a),
    };
    expect(encodeTicketPreimage(fields)).toHaveLength(185);
    const commitment = await computeTicketCommitment(fields);
    expect(bytesToHex(commitment)).toMatch(/^[0-9a-f]{64}$/u);
    const changed = await computeTicketCommitment({
      ...fields,
      funder: recipient,
    });
    expect(changed).not.toEqual(commitment);

    const [position] = await derivePositionPda(market, authority, commitment);
    const [copiedPosition] = await derivePositionPda(
      market,
      recipient,
      commitment,
    );
    expect(copiedPosition).not.toBe(position);
  });
});

describe("demo identity ownership proof", () => {
  it("binds the recipient and idempotency request ID", () => {
    const first = encodeDemoSessionOwnershipProof(
      authority,
      "00000000-0000-4000-8000-000000000001",
    );
    const changedRecipient = encodeDemoSessionOwnershipProof(
      recipient,
      "00000000-0000-4000-8000-000000000001",
    );
    const changedRequest = encodeDemoSessionOwnershipProof(
      authority,
      "00000000-0000-4000-8000-000000000002",
    );

    expect(first).not.toEqual(changedRecipient);
    expect(first).not.toEqual(changedRequest);
  });
});

describe("manual instruction builders", () => {
  it("encodes initialization and account roles exactly", async () => {
    const [market] = await deriveMarketPda(authority, 9n);
    const [vault] = await deriveVaultPda(market);
    const instruction = getInitializeMarketInstruction({
      authority,
      market,
      vault,
      marketId: 9n,
      fixtureId: 18_241_006n,
      fixedStake: 50_000_000n,
      commitDeadline: 2_000_000_000n,
      resolutionDeadline: 2_000_000_600n,
      revealDuration: 60n,
      settlementDuration: 300n,
      replayProofTimestampMs: 0n,
      mode: MarketMode.Live,
      sweepRecipient: authority,
    });
    expect(instruction.programAddress).toBe(VEIL_PROGRAM_ADDRESS);
    expect(instruction.data).toHaveLength(99);
    expect(instruction.data?.slice(0, 2)).toEqual(
      new Uint8Array([1, Opcode.InitializeMarket]),
    );
    expect(instruction.accounts?.map((account) => account.role)).toEqual([
      AccountRole.WRITABLE_SIGNER,
      AccountRole.WRITABLE,
      AccountRole.WRITABLE,
      AccountRole.READONLY,
    ]);
  });

  it("encodes reveal without exposing anything beyond its opening", async () => {
    const [market] = await deriveMarketPda(authority, 10n);
    const commitment = new Uint8Array(32).fill(9);
    const [position] = await derivePositionPda(market, authority, commitment);
    const instruction = getRevealWinnerInstruction({
      recipient,
      market,
      position,
      outcome: 0,
      nonce: new Uint8Array(32).fill(7),
    });
    expect(instruction.data).toHaveLength(35);
    expect(instruction.accounts?.[0]?.role).toBe(AccountRole.READONLY_SIGNER);
  });
});

describe("TxLINE raw V2 codec", () => {
  it("encodes the exact zero-proof Borsh shape", () => {
    const payload = encodeTxlineStatValidationInput({
      summary: {
        fixtureId: 42,
        updateStats: {
          updateCount: 1,
          minTimestamp: 1_700_000_000_000n,
          maxTimestamp: 1_700_000_000_000n,
        },
        eventStatsSubTreeRoot: new Uint8Array(32).fill(7),
      },
      subTreeProof: [],
      mainTreeProof: [],
      eventStatRoot: new Uint8Array(32).fill(8),
      statsToProve: [
        { key: 1, value: 2, period: 100 },
        { key: 2, value: 1, period: 100 },
      ],
      statProofs: [[], []],
    });
    expect(payload).toHaveLength(144);
    expect(new DataView(payload.buffer).getBigInt64(0, true)).toBe(
      1_700_000_000_000n,
    );
  });

  it("rejects reordered stats and malformed hashes", () => {
    const base = {
      summary: {
        fixtureId: 42,
        updateStats: { updateCount: 1, minTimestamp: 1n, maxTimestamp: 1n },
        eventStatsSubTreeRoot: new Uint8Array(32),
      },
      subTreeProof: [],
      mainTreeProof: [],
      eventStatRoot: new Uint8Array(32),
      statProofs: [[], []],
    } as const;
    expect(() =>
      encodeTxlineStatValidationInput({
        ...base,
        statsToProve: [
          { key: 2, value: 0, period: 100 },
          { key: 1, value: 0, period: 100 },
        ],
      }),
    ).toThrow(/score pair/u);
    expect(() =>
      encodeTxlineStatValidationInput({
        ...base,
        summary: { ...base.summary, eventStatsSubTreeRoot: new Uint8Array(31) },
        statsToProve: [
          { key: 1, value: 0, period: 100 },
          { key: 2, value: 0, period: 100 },
        ],
      }),
    ).toThrow(/32 bytes/u);
  });
});

describe("program constants", () => {
  it("has a valid 32-byte program address", () => {
    expect(getAddressEncoder().encode(VEIL_PROGRAM_ADDRESS)).toHaveLength(32);
  });
});
