import { address, getAddressEncoder, type Address } from "@solana/kit";

import { ByteWriter, bytesEqual, bytesToHex, hexToBytes } from "./bytes";
import { TICKET_DOMAIN, VEIL_PROGRAM_ADDRESS } from "./constants";

export type Outcome = 0 | 1;

export interface TicketFields {
  readonly market: Address;
  readonly outcome: Outcome;
  readonly fixedStake: bigint;
  readonly recipient: Address;
  readonly funder: Address;
  readonly nonce: Readonly<Uint8Array>;
}

export interface TicketJson {
  readonly version: 1;
  readonly program: string;
  readonly market: string;
  readonly outcome: Outcome;
  readonly fixedStake: string;
  readonly recipient: string;
  readonly funder: string;
  readonly nonce: string;
  readonly commitment: string;
}

const addressEncoder = getAddressEncoder();

function assertOutcome(value: unknown): asserts value is Outcome {
  if (value !== 0 && value !== 1) {
    throw new RangeError("outcome must be zero or one");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function createNonce(): Uint8Array {
  const nonce = new Uint8Array(32);
  crypto.getRandomValues(nonce);
  return nonce;
}

export function encodeTicketPreimage(fields: TicketFields): Uint8Array {
  assertOutcome(fields.outcome);
  if (fields.fixedStake <= 0n) throw new RangeError("stake must be positive");
  if (fields.nonce.length !== 32)
    throw new RangeError("nonce must be 32 bytes");
  return new ByteWriter()
    .bytes(TICKET_DOMAIN)
    .bytes(addressEncoder.encode(VEIL_PROGRAM_ADDRESS))
    .bytes(addressEncoder.encode(fields.market))
    .u8(fields.outcome)
    .u64(fields.fixedStake)
    .bytes(addressEncoder.encode(fields.recipient))
    .bytes(addressEncoder.encode(fields.funder))
    .bytes(fields.nonce)
    .finish();
}

export async function computeTicketCommitment(
  fields: TicketFields,
): Promise<Uint8Array> {
  const preimage = encodeTicketPreimage(fields);
  const digestInput = preimage.slice().buffer;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", digestInput));
}

export async function ticketToJson(fields: TicketFields): Promise<TicketJson> {
  const commitment = await computeTicketCommitment(fields);
  return {
    version: 1,
    program: VEIL_PROGRAM_ADDRESS,
    market: fields.market,
    outcome: fields.outcome,
    fixedStake: fields.fixedStake.toString(10),
    recipient: fields.recipient,
    funder: fields.funder,
    nonce: bytesToHex(fields.nonce),
    commitment: bytesToHex(commitment),
  };
}

export async function verifyTicketJson(ticket: unknown): Promise<boolean> {
  try {
    if (
      !isRecord(ticket) ||
      ticket.version !== 1 ||
      ticket.program !== VEIL_PROGRAM_ADDRESS ||
      typeof ticket.market !== "string" ||
      typeof ticket.fixedStake !== "string" ||
      typeof ticket.recipient !== "string" ||
      typeof ticket.funder !== "string" ||
      typeof ticket.nonce !== "string" ||
      typeof ticket.commitment !== "string" ||
      !/^[1-9][0-9]*$/u.test(ticket.fixedStake)
    ) {
      return false;
    }
    assertOutcome(ticket.outcome);
    const fields: TicketFields = {
      market: address(ticket.market),
      outcome: ticket.outcome,
      fixedStake: BigInt(ticket.fixedStake),
      recipient: address(ticket.recipient),
      funder: address(ticket.funder),
      nonce: hexToBytes(ticket.nonce, 32),
    };
    const expected = await computeTicketCommitment(fields);
    return bytesEqual(expected, hexToBytes(ticket.commitment, 32));
  } catch {
    return false;
  }
}
