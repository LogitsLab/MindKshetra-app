/**
 * expo-location's library manifest declares a location foreground service
 * for background tracking. The app only asks for a coarse position once, in
 * the foreground (Panchang city), so the service is removed from the merged
 * manifest: no background location can ever start, and the binary declares no
 * location foreground service for Play's review.
 */
const { withAndroidManifest } = require("expo/config-plugins");

const SERVICE = "expo.modules.location.services.LocationTaskService";

function withoutLocationTaskService(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    manifest.$ = { ...(manifest.$ ?? {}), "xmlns:tools": "http://schemas.android.com/tools" };
    const app = manifest.application?.[0];
    if (!app) return mod;
    const services = (app.service ?? []).filter((s) => s?.$?.["android:name"] !== SERVICE);
    services.push({ $: { "android:name": SERVICE, "tools:node": "remove" } });
    app.service = services;
    return mod;
  });
}

module.exports = withoutLocationTaskService;
