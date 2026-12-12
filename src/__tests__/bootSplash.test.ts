/** @jest-environment node */

import fs from "fs";
import path from "path";
import zlib from "zlib";

import app from "../../app.json";

type PluginEntry = string | [string, Record<string, unknown>];

function splashOptions(): Record<string, unknown> {
  const plugins = app.expo.plugins as unknown as PluginEntry[];
  const entry = plugins.find((p) => (Array.isArray(p) ? p[0] : p) === "expo-splash-screen");
  if (!entry || !Array.isArray(entry)) throw new Error("expo-splash-screen is not configured");
  return entry[1];
}

/**
 * True when an 8-bit RGBA PNG has every pixel at 0 (fully transparent).
 * PNG row filters (None/Sub/Up/Average/Paeth) map an all-zero image to
 * all-zero filtered bytes, so checking the inflated data is enough.
 */
function isFullyTransparentPng(file: string): boolean {
  const buf = fs.readFileSync(file);
  let offset = 8; // PNG signature
  let width = 0;
  let height = 0;
  const idat: Buffer[] = [];
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const bitDepth = data[8];
      const colorType = data[9];
      if (bitDepth !== 8 || colorType !== 6) return false; // not 8-bit RGBA
    } else if (type === "IDAT") {
      idat.push(data);
    }
    offset += 12 + length;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = 1 + width * 4;
  if (raw.length !== stride * height) return false;
  for (let row = 0; row < height; row++) {
    for (let i = row * stride + 1; i < (row + 1) * stride; i++) {
      if (raw[i] !== 0) return false;
    }
  }
  return true;
}

describe("native splash", () => {
  // The native splash shows while JS, fonts and the boot still load. It must
  // stay a plain void so the first artwork people see is the BootReveal
  // still, not the lotus logo.
  it("uses the void background", () => {
    expect(splashOptions().backgroundColor).toBe("#07090f");
  });

  it("shows no logo (the splash image is fully transparent)", () => {
    const image = splashOptions().image as string;
    const file = path.join(__dirname, "../..", image);
    expect(fs.existsSync(file)).toBe(true);
    expect(isFullyTransparentPng(file)).toBe(true);
  });
});
