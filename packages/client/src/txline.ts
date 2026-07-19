import { ByteWriter } from "./bytes";
import { MAX_TXLINE_INPUT_LENGTH, MILLISECONDS_PER_DAY } from "./constants";

export interface TxlineProofNode {
  readonly hash: Readonly<Uint8Array> | ReadonlyArray<number>;
  readonly isRightSibling: boolean;
}

export interface TxlineScoreStat {
  readonly key: number;
  readonly value: number;
  readonly period: number;
}

export interface TxlineStatValidationResponse {
  readonly summary: {
    readonly fixtureId: number | string | bigint;
    readonly updateStats: {
      readonly updateCount: number;
      readonly minTimestamp: number | string | bigint;
      readonly maxTimestamp: number | string | bigint;
    };
    readonly eventStatsSubTreeRoot:
      | Readonly<Uint8Array>
      | ReadonlyArray<number>;
  };
  readonly subTreeProof: ReadonlyArray<TxlineProofNode>;
  readonly mainTreeProof: ReadonlyArray<TxlineProofNode>;
  readonly eventStatRoot: Readonly<Uint8Array> | ReadonlyArray<number>;
  readonly statsToProve: ReadonlyArray<TxlineScoreStat>;
  readonly statProofs: ReadonlyArray<ReadonlyArray<TxlineProofNode>>;
}

function hash32(
  value: Readonly<Uint8Array> | ReadonlyArray<number>,
): Uint8Array {
  const bytes = new Uint8Array(value);
  if (bytes.length !== 32) throw new RangeError("TxLINE hash must be 32 bytes");
  return bytes;
}

function proof(
  writer: ByteWriter,
  nodes: ReadonlyArray<TxlineProofNode>,
): void {
  if (nodes.length > 24) throw new RangeError("TxLINE proof is too deep");
  writer.u32(nodes.length);
  for (const node of nodes) {
    writer.bytes(hash32(node.hash)).bool(node.isRightSibling);
  }
}

export function epochDayFromTimestampMs(timestampMs: bigint): number {
  if (timestampMs < 0n) throw new RangeError("negative TxLINE timestamp");
  const day = timestampMs / MILLISECONDS_PER_DAY;
  if (day > 0xffffn) throw new RangeError("TxLINE epoch day exceeds u16");
  return Number(day);
}

export function encodeTxlineStatValidationInput(
  response: TxlineStatValidationResponse,
): Uint8Array {
  const fixtureId = BigInt(response.summary.fixtureId);
  const minTimestamp = BigInt(response.summary.updateStats.minTimestamp);
  const maxTimestamp = BigInt(response.summary.updateStats.maxTimestamp);
  if (
    response.summary.updateStats.updateCount <= 0 ||
    minTimestamp < 0n ||
    minTimestamp > maxTimestamp ||
    response.statsToProve.length !== 2 ||
    response.statProofs.length !== 2
  ) {
    throw new TypeError("invalid TxLINE validation response shape");
  }
  const [score0, score1] = response.statsToProve;
  if (
    score0 === undefined ||
    score1 === undefined ||
    score0.key !== 1 ||
    score1.key !== 2 ||
    score0.period !== 100 ||
    score1.period !== 100 ||
    score0.value < 0 ||
    score1.value < 0
  ) {
    throw new TypeError("TxLINE response is not the Veil final-score pair");
  }

  epochDayFromTimestampMs(minTimestamp);
  const writer = new ByteWriter()
    .i64(minTimestamp)
    .i64(fixtureId)
    .i32(response.summary.updateStats.updateCount)
    .i64(minTimestamp)
    .i64(maxTimestamp)
    .bytes(hash32(response.summary.eventStatsSubTreeRoot));
  proof(writer, response.subTreeProof);
  proof(writer, response.mainTreeProof);
  writer.bytes(hash32(response.eventStatRoot)).u32(2);
  for (let index = 0; index < 2; index += 1) {
    const stat = response.statsToProve[index];
    const statProof = response.statProofs[index];
    if (stat === undefined || statProof === undefined) {
      throw new TypeError("missing TxLINE score proof");
    }
    writer.u32(stat.key).i32(stat.value).i32(stat.period);
    proof(writer, statProof);
  }
  const payload = writer.finish();
  if (payload.length > MAX_TXLINE_INPUT_LENGTH) {
    throw new RangeError("TxLINE V2 proof exceeds Veil instruction limit");
  }
  return payload;
}
