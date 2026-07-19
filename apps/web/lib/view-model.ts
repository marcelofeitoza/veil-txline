import type { MarketReadModel, PositionReadModel } from "@veil/api";
import type { Outcome } from "@veil/client";

export type PrimaryAction =
  | "commit"
  | "resolve"
  | "cancel"
  | "reveal"
  | "finalize"
  | "claim"
  | "refund"
  | "wait"
  | "complete";

export function primaryAction(input: {
  readonly market: MarketReadModel;
  readonly position?: PositionReadModel;
  readonly ticketOutcome?: Outcome;
  readonly now: bigint;
}): PrimaryAction {
  const { market, position, ticketOutcome, now } = input;
  if (market.status === "open") {
    if (position === undefined && now < BigInt(market.commitDeadline))
      return "commit";
    if (now < BigInt(market.commitDeadline)) return "wait";
    if (now < BigInt(market.resolutionDeadline)) return "resolve";
    return "cancel";
  }
  if (market.status === "reveal") {
    if (now >= BigInt(market.revealDeadline)) return "finalize";
    if (
      position?.state === "committed" &&
      ticketOutcome !== undefined &&
      ticketOutcome === market.winningOutcome
    ) {
      return "reveal";
    }
    return "wait";
  }
  if (market.status === "claims") {
    return position?.state === "revealed" ? "claim" : "complete";
  }
  if (market.status === "refunds") {
    return position?.state === "committed" ? "refund" : "complete";
  }
  return "complete";
}
