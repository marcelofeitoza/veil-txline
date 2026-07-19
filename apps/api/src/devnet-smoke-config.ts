export const DEVNET_SMOKE_CONFIRMATION = "--confirm-devnet-smoke";

export interface DevnetSmokeInvocation {
  readonly market: string;
}

export function parseDevnetSmokeInvocation(
  rawArgs: readonly string[],
  source: NodeJS.ProcessEnv,
): DevnetSmokeInvocation {
  const args = rawArgs.filter((value) => value !== "--");
  if (args.length !== 1 || args[0] !== DEVNET_SMOKE_CONFIRMATION) {
    throw new Error(
      `Refusing to submit a devnet resolution without ${DEVNET_SMOKE_CONFIRMATION}.`,
    );
  }
  if (source.VEIL_NETWORK !== "devnet") {
    throw new Error(
      "VEIL_NETWORK must be exactly devnet for the real smoke test.",
    );
  }
  const market = source.VEIL_DEVNET_SMOKE_MARKET?.trim();
  if (market === undefined || market.length === 0) {
    throw new Error(
      "VEIL_DEVNET_SMOKE_MARKET must identify the prepared unresolved replay market.",
    );
  }
  return { market };
}
