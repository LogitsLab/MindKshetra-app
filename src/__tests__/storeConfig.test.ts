/** @jest-environment node */

import fs from "fs";
import path from "path";

import app from "../../app.json";
import listing from "../../store/listing.json";

type PluginEntry = string | [string, Record<string, unknown>];

function pluginOptions(name: string): Record<string, unknown> {
  const plugins = app.expo.plugins as unknown as PluginEntry[];
  const entry = plugins.find((p) => (Array.isArray(p) ? p[0] : p) === name);
  if (!entry) throw new Error(`${name} is not in app.json plugins`);
  return Array.isArray(entry) ? entry[1] : {};
}

describe("iOS purpose strings", () => {
  // App Store Connect rejected 3.0.0 (29) with error 90683: expo-location
  // links CoreMotion, and `motionUsagePermission: false` removed
  // NSMotionUsageDescription from Info.plist.
  it("expo-location keeps a motion purpose string", () => {
    const value = pluginOptions("expo-location").motionUsagePermission;
    expect(typeof value).toBe("string");
    expect((value as string).trim().length).toBeGreaterThan(20);
  });

  it("expo-location keeps the when-in-use location string", () => {
    const value = pluginOptions("expo-location").locationWhenInUsePermission;
    expect(typeof value).toBe("string");
    expect((value as string).trim().length).toBeGreaterThan(20);
  });

  it("every *UsageDescription in infoPlist is a non-empty string", () => {
    const plist = app.expo.ios.infoPlist as Record<string, unknown>;
    for (const [key, value] of Object.entries(plist)) {
      if (!key.endsWith("UsageDescription")) continue;
      expect([key, typeof value]).toEqual([key, "string"]);
      expect((value as string).trim().length).toBeGreaterThan(0);
    }
  });
});

describe("store listing", () => {
  const languages = ["en", "hi"] as const;

  it.each(languages)("%s fits the store limits", (lang) => {
    const copy = listing[lang];
    expect(copy.subtitle.length).toBeGreaterThan(0);
    expect(copy.subtitle.length).toBeLessThanOrEqual(30); // App Store subtitle
    expect(copy.shortDescription.length).toBeLessThanOrEqual(80); // Play
    const iosDescription = `${copy.fullDescription}\n${listing.ios.descriptionExtraLines[lang]}`;
    expect(iosDescription.length).toBeLessThanOrEqual(4000);
  });

  it("points support, marketing and privacy URLs at mindkshetra.in", () => {
    for (const url of [
      listing.supportUrl,
      listing.marketingUrl,
      listing.privacyPolicyUrl,
      listing.ios.supportUrl,
      listing.ios.marketingUrl,
    ]) {
      expect(url).toMatch(/^https:\/\/mindkshetra\.in(\/|$)/);
    }
  });

  it("has release notes for the current version", () => {
    const notes = path.join(__dirname, "../../store/release-notes", `${app.expo.version}.md`);
    expect(fs.existsSync(notes)).toBe(true);
  });
});
