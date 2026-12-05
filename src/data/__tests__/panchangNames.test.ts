import {
  clockOfMinutes,
  dayWindows,
  karanaLabel,
  nextKarana,
  nextYogaLabel,
  ekadashiName,
  observanceLabel,
  rituLabel,
  tithiLabel,
  vaarLabel,
  wallMinutes,
  yogaLabel,
} from "../panchangNames";

describe("panchang names and the day's windows", () => {
  it("names tithis with their paksha, in both languages", () => {
    expect(tithiLabel(0, "en")).toBe("Shukla Pratipada");
    expect(tithiLabel(10, "en")).toBe("Shukla Ekadashi");
    expect(tithiLabel(14, "en")).toBe("Purnima");
    expect(tithiLabel(21, "en")).toBe("Krishna Saptami");
    expect(tithiLabel(21, "hi")).toBe("कृष्ण सप्तमी");
    expect(tithiLabel(29, "hi")).toBe("अमावस्या");
  });

  it("knows what follows each limb", () => {
    expect(yogaLabel("Indra", "hi")).toBe("इन्द्र");
    expect(nextYogaLabel("Indra", "en")).toBe("Vaidhriti");
    expect(nextYogaLabel("Vaidhriti", "en")).toBe("Vishkambha");
    expect(karanaLabel("Vishti", "en")).toBe("Vishti (Bhadra)");
    // Krishna Saptami opens with Vishti; Bava takes the second half, which
    // ends with the tithi itself.
    expect(nextKarana(21, "Vishti", "en")).toEqual({ label: "Bava", endsWithTithi: false });
    expect(nextKarana(21, "Bava", "en")).toEqual({ label: "Balava", endsWithTithi: true });
    expect(nextKarana(0, "Kimstughna", "en")).toEqual({ label: "Bava", endsWithTithi: false });
    expect(nextKarana(28, "Shakuni", "en")).toEqual({ label: "Chatushpada", endsWithTithi: true });
  });

  it("names the day and the season", () => {
    expect(vaarLabel(1, "en")).toBe("Somvar, Monday");
    expect(vaarLabel(1, "hi")).toBe("सोमवार");
    expect(rituLabel(223.6, "en")).toBe("Hemanta ritu");
    expect(rituLabel(345, "en")).toBe("Vasanta ritu");
    expect(rituLabel(5, "hi")).toBe("वसंत ऋतु");
    expect(rituLabel(undefined, "en")).toBeNull();
  });

  it("reads the city's clock straight off the server time", () => {
    expect(wallMinutes("2026-11-30T06:57:00+05:30")).toBe(417);
    expect(clockOfMinutes(417)).toBe("06:57");
    expect(clockOfMinutes(1440 + 12)).toBe("00:12");
  });

  it("works out the classical windows from sunrise and sunset (the board's Monday)", () => {
    const w = Object.fromEntries(dayWindows(417, 1043, 1).map((x) => [x.id, `${clockOfMinutes(x.start)}–${clockOfMinutes(x.end)}`]));
    expect(w).toEqual({
      brahma: "05:21–06:09",
      abhijit: "11:46–12:34",
      rahu: "08:15–09:33",
      yamaganda: "10:51–12:10",
      gulika: "13:28–14:46",
    });
    expect(dayWindows(600, 600, 1)).toEqual([]);
  });

  it("names observances from the server's label", () => {
    expect(observanceLabel({ kind: "festival", label: "Gita Jayanti", festivalId: "gita-jayanti" }, 10, "hi")).toBe("गीता जयंती");
    expect(observanceLabel({ kind: "ekadashi", label: "Krishna Ekadashi" }, 25, "en")).toBe("Krishna Ekadashi");
    expect(observanceLabel({ kind: "sankranti", label: "Dhanu Sankranti" }, null, "hi")).toBe("धनु संक्रांति");
    expect(observanceLabel({ kind: "purnima", label: "Purnima" }, null, "hi")).toBe("पूर्णिमा");
    expect(observanceLabel({ name: "Older payload" }, null, "en")).toBe("Older payload");
  });

  it("prefers the server's names when it sends both languages", () => {
    const o = { kind: "ekadashi", label: "Mokshada Ekadashi", labelHi: "मोक्षदा एकादशी" };
    expect(observanceLabel(o, 10, "en")).toBe("Mokshada Ekadashi");
    expect(observanceLabel(o, 10, "hi")).toBe("मोक्षदा एकादशी");
    const amavasya = { kind: "amavasya", label: "Kartika Amavasya", labelHi: "कार्तिक अमावस्या" };
    expect(observanceLabel(amavasya, 29, "hi")).toBe("कार्तिक अमावस्या");
  });

  it("names the Ekadashi kept today, falling back on older servers", () => {
    const named = { nameEn: "Utpanna Ekadashi", nameHi: "उत्पन्ना एकादशी" };
    expect(ekadashiName({ ekadashi: named, isEkadashi: true, tithiIndex: 25 }, "hi")).toBe("उत्पन्ना एकादशी");
    // Kept on a day it never meets sunrise: the sunrise tithi is Dashami.
    expect(ekadashiName({ ekadashi: named, isEkadashi: false, tithiIndex: 24 }, "en")).toBe("Utpanna Ekadashi");
    // The second sunrise of a repeated Ekadashi: kept yesterday.
    expect(ekadashiName({ ekadashi: null, isEkadashi: true, tithiIndex: 10 }, "en")).toBeNull();
    // An older server: no field at all.
    expect(ekadashiName({ isEkadashi: true, tithiIndex: 10 }, "en")).toBe("Shukla Ekadashi");
    expect(ekadashiName({ isEkadashi: false, tithiIndex: 3 }, "en")).toBeNull();
  });
});
