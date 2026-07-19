import {
  getAddressEncoder,
  getProgramDerivedAddress,
  type Address,
  type ProgramDerivedAddress,
} from "@solana/kit";

import { ByteWriter } from "./bytes";
import {
  MARKET_SEED,
  POSITION_SEED,
  TXLINE_DEVNET_PROGRAM_ADDRESS,
  TXLINE_ROOT_SEED,
  VAULT_SEED,
  VEIL_PROGRAM_ADDRESS,
} from "./constants";

const addressEncoder = getAddressEncoder();

export function deriveMarketPda(
  authority: Address,
  marketId: bigint,
): Promise<ProgramDerivedAddress> {
  return getProgramDerivedAddress({
    programAddress: VEIL_PROGRAM_ADDRESS,
    seeds: [
      MARKET_SEED,
      addressEncoder.encode(authority),
      new ByteWriter().u64(marketId).finish(),
    ],
  });
}

export function deriveVaultPda(
  market: Address,
): Promise<ProgramDerivedAddress> {
  return getProgramDerivedAddress({
    programAddress: VEIL_PROGRAM_ADDRESS,
    seeds: [VAULT_SEED, addressEncoder.encode(market)],
  });
}

export function derivePositionPda(
  market: Address,
  funder: Address,
  commitment: Readonly<Uint8Array>,
): Promise<ProgramDerivedAddress> {
  if (commitment.length !== 32) {
    throw new RangeError("commitment must be 32 bytes");
  }
  return getProgramDerivedAddress({
    programAddress: VEIL_PROGRAM_ADDRESS,
    seeds: [
      POSITION_SEED,
      addressEncoder.encode(market),
      addressEncoder.encode(funder),
      new Uint8Array(commitment),
    ],
  });
}

export function deriveTxlineRootPda(
  epochDay: number,
): Promise<ProgramDerivedAddress> {
  if (!Number.isInteger(epochDay) || epochDay < 0 || epochDay > 0xffff) {
    throw new RangeError("epoch day must fit u16");
  }
  const day = new Uint8Array(2);
  new DataView(day.buffer).setUint16(0, epochDay, true);
  return getProgramDerivedAddress({
    programAddress: TXLINE_DEVNET_PROGRAM_ADDRESS,
    seeds: [TXLINE_ROOT_SEED, day],
  });
}
