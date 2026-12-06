/**
 * First-party usage counts, switchable in Settings › Privacy and data. The
 * choice is read once at launch (storage/local) and checked synchronously
 * here, so this module stays free of storage imports.
 */
let allowed = true;

export function usageCountsAllowed(): boolean {
  return allowed;
}

export function setUsageCountsFlag(on: boolean): void {
  allowed = on;
}
