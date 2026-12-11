import { coverRect, paintingStyle } from "../Painting";

// The paintings are 3:2 files (meditation.jpg is 1264 x 848).
const FILE = { width: 1264, height: 848 };
// Practice's hero card on a 393-point-wide phone: 353 x 360.
const CARD = { width: 353, height: 360 };

describe("paintings fill their frame", () => {
  it("covers the frame and keeps the file's proportions", () => {
    const r = coverRect(CARD, FILE);
    expect(r.height).toBeCloseTo(360);
    expect(r.width).toBeCloseTo(1264 * (360 / 848));
    expect(r.width).toBeGreaterThanOrEqual(CARD.width);
    expect(r.width / r.height).toBeCloseTo(FILE.width / FILE.height);
  });

  it("places the focal point as CSS object-position does", () => {
    const centred = coverRect(CARD, FILE);
    expect(centred.left).toBeCloseTo((CARD.width - centred.width) / 2);
    expect(centred.top).toBeCloseTo(0);

    // Practice and Gita: object-position 30% 60%.
    const r = coverRect(CARD, FILE, [0.3, 0.6]);
    expect(r.left).toBeCloseTo((CARD.width - r.width) * 0.3);
    expect(r.left).toBeLessThanOrEqual(0);
    expect(r.left + r.width).toBeGreaterThanOrEqual(CARD.width);

    // A wide, short frame crops top and bottom instead.
    const strip = coverRect({ width: 393, height: 120 }, FILE, [0.5, 0.62]);
    expect(strip.width).toBeCloseTo(393);
    expect(strip.top).toBeCloseTo((120 - strip.height) * 0.62);
  });

  it("always gives the picture a width and a height", () => {
    // Before layout, or for a picture of unknown size, it fills the frame.
    for (const s of [paintingStyle(null, FILE), paintingStyle(CARD, null), paintingStyle({ width: 0, height: 0 }, FILE)]) {
      expect(s).toMatchObject({ position: "absolute", width: "100%", height: "100%" });
    }
    const s = paintingStyle(CARD, FILE, [0.3, 0.6]);
    expect(typeof s.width).toBe("number");
    expect(typeof s.height).toBe("number");
    expect(s.width as number).toBeLessThan(FILE.width);
  });
});
