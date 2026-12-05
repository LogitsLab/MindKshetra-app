import { MOON_FROM_MOON, houseFromMoon, moonToday, signOfQuarter } from "../moonTransit";
import { houseOrdinal, nakshatraIndex } from "../jyotishNames";
import { verseIdFor } from "../../utils/verseRef";

describe("moon transit by Moon sign", () => {
  it("finds a nakshatra in any common spelling", () => {
    expect(nakshatraIndex("Ashwini")).toBe(0);
    expect(nakshatraIndex("Aslesha")).toBe(8);
    expect(nakshatraIndex("Purva Ashadha")).toBe(19);
    expect(nakshatraIndex("Poorvashadha")).toBe(19);
    expect(nakshatraIndex("Revati")).toBe(26);
    expect(nakshatraIndex("Nowhere")).toBeNull();
  });

  it("puts nine quarters in each sign", () => {
    expect(signOfQuarter(0, 1)).toBe(0); // Ashwini 1: Mesha
    expect(signOfQuarter(2, 1)).toBe(0); // Krittika 1: still Mesha
    expect(signOfQuarter(2, 2)).toBe(1); // Krittika 2: Vrishabha
    expect(signOfQuarter(8, 4)).toBe(3); // Ashlesha 4: Karka
    expect(signOfQuarter(9, 1)).toBe(4); // Magha 1: Simha
    expect(signOfQuarter(26, 4)).toBe(11); // Revati 4: Meena
  });

  it("knows when the sign changes as the nakshatra ends", () => {
    // Ashlesha ends exactly where Karka ends (the board's “until 09:43, then into Simha”).
    expect(moonToday("Ashlesha", 2)).toEqual({ sign: 3, next: 4, change: "at" });
    // Krittika 1 is Mesha but the star ends in Vrishabha: the change comes first.
    expect(moonToday("Krittika", 1)).toEqual({ sign: 0, next: 1, change: "before" });
    // Rohini is wholly inside Vrishabha and Mrigashira begins there too.
    expect(moonToday("Rohini", 3)).toEqual({ sign: 1, next: 2, change: null });
    expect(moonToday("Rohini", 0)).toBeNull();
  });

  it("counts houses from the reader's Moon sign", () => {
    expect(houseFromMoon(3, 3)).toBe(1);
    expect(houseFromMoon(4, 3)).toBe(2);
    expect(houseFromMoon(2, 3)).toBe(12);
    expect(houseFromMoon(10, 3)).toBe(8);
  });

  it("has twelve bilingual readings, each with a real verse", () => {
    expect(MOON_FROM_MOON).toHaveLength(12);
    for (const r of MOON_FROM_MOON) {
      for (const pair of [r.head, r.body, r.action, r.verseLabel]) {
        expect(pair[0].length).toBeGreaterThan(0);
        expect(pair[1]).toMatch(/[ऀ-ॿ]/);
      }
      expect(verseIdFor(r.verse)).not.toBeNull();
    }
  });

  it("writes house ordinals in both languages", () => {
    expect(houseOrdinal(1, "en")).toBe("1st");
    expect(houseOrdinal(2, "en")).toBe("2nd");
    expect(houseOrdinal(3, "en")).toBe("3rd");
    expect(houseOrdinal(11, "en")).toBe("11th");
    expect(houseOrdinal(12, "en")).toBe("12th");
    expect(houseOrdinal(8, "hi")).toBe("आठवें");
  });
});
