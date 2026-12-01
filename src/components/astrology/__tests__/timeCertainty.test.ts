/** @jest-environment node */

import { claimsOf, factKnown, timeCertaintyOf } from "../timeCertainty";

describe("timeCertainty readers", () => {
  const exact = { tobUnknown: false };
  const legacyUnknown = { tobUnknown: true };
  const unknown = {
    tobUnknown: true,
    timeCertainty: {
      precision: "unknown",
      facts: {
        lagna: { status: "varies" },
        "planet.sign.saturn": { status: "fixed" },
      },
    },
  };

  it("falls back to tobUnknown for charts cast before engine 2.3", () => {
    expect(timeCertaintyOf(exact)).toBeNull();
    expect(factKnown(exact, "lagna")).toBe(true);
    expect(factKnown(legacyUnknown, "lagna")).toBe(false);
  });

  it("reads each fact's status when the engine sends them", () => {
    expect(factKnown(unknown, "lagna")).toBe(false);
    expect(factKnown(unknown, "planet.sign.saturn")).toBe(true);
    expect(factKnown(unknown, "kp.cusp.7")).toBe(false);
  });

  it("keeps only well-formed claims", () => {
    const claims = claimsOf({
      claims: [
        { claimId: "marriage_supported", title: { en: "x", hi: "y" }, domain: "marriage" },
        { claimId: 3 },
        null,
      ],
    });
    expect(claims.map((c) => c.claimId)).toEqual(["marriage_supported"]);
    expect(claimsOf({})).toEqual([]);
  });
});
