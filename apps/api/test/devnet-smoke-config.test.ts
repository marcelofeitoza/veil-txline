import { describe, expect, it } from "vitest";

import {
  DEVNET_SMOKE_CONFIRMATION,
  parseDevnetSmokeInvocation,
} from "../src/devnet-smoke-config.js";

describe("devnet smoke guard", () => {
  const configured = {
    VEIL_NETWORK: "devnet",
    VEIL_DEVNET_SMOKE_MARKET: "2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ",
  };

  it("requires the exact destructive confirmation flag", () => {
    expect(() => parseDevnetSmokeInvocation([], configured)).toThrow(
      DEVNET_SMOKE_CONFIRMATION,
    );
    expect(() =>
      parseDevnetSmokeInvocation(["--confirm-devnet"], configured),
    ).toThrow(DEVNET_SMOKE_CONFIRMATION);
  });

  it("requires an explicit devnet profile and prepared market", () => {
    expect(() =>
      parseDevnetSmokeInvocation([DEVNET_SMOKE_CONFIRMATION], {
        ...configured,
        VEIL_NETWORK: "surfpool",
      }),
    ).toThrow(/exactly devnet/u);
    expect(() =>
      parseDevnetSmokeInvocation([DEVNET_SMOKE_CONFIRMATION], {
        VEIL_NETWORK: "devnet",
      }),
    ).toThrow(/VEIL_DEVNET_SMOKE_MARKET/u);
  });

  it("accepts only the guarded prepared-market invocation", () => {
    expect(
      parseDevnetSmokeInvocation(["--", DEVNET_SMOKE_CONFIRMATION], configured),
    ).toEqual({ market: configured.VEIL_DEVNET_SMOKE_MARKET });
  });
});
