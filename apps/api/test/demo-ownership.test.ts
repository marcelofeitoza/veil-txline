import { bytesToHex, encodeDemoSessionOwnershipProof } from "@veil/client";
import { generateKeyPairSigner } from "@solana/kit";
import { describe, expect, it } from "vitest";

import {
  parseDemoSessionRequest,
  verifyDemoSessionOwnership,
} from "../src/demo-ownership";

const requestId = "00000000-0000-4000-8000-000000000001";

describe("demo identity ownership", () => {
  it("accepts only a signature from the requested recipient", async () => {
    const signer = await generateKeyPairSigner(false);
    const [signed] = await signer.signMessages([
      {
        content: encodeDemoSessionOwnershipProof(signer.address, requestId),
        signatures: {},
      },
    ]);
    const signature = signed?.[signer.address];
    expect(signature).toBeDefined();
    if (signature === undefined) throw new Error("missing test signature");

    await expect(
      verifyDemoSessionOwnership(
        signer.address,
        requestId,
        bytesToHex(signature),
      ),
    ).resolves.toBeUndefined();
    await expect(
      verifyDemoSessionOwnership(
        signer.address,
        "00000000-0000-4000-8000-000000000002",
        bytesToHex(signature),
      ),
    ).rejects.toMatchObject({ code: "INVALID_REQUEST" });
  });

  it("requires the ownership signature field", () => {
    expect(() =>
      parseDemoSessionRequest({ recipient: "x", requestId }),
    ).toThrow(/ownership signature/u);
  });
});
