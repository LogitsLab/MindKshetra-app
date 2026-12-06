import { reelExists, reelUrlFor } from "../reel";

describe("reelUrlFor", () => {
  it("points at the day's video in the public audio bucket", () => {
    expect(reelUrlFor("2026-12-05", "https://abc.supabase.co/")).toBe(
      "https://abc.supabase.co/storage/v1/object/public/audio/votd/2026-12-05/verse-of-day.mp4"
    );
  });

  it("is null without a project or a real day", () => {
    expect(reelUrlFor("2026-12-05", "")).toBeNull();
    expect(reelUrlFor("2026-12-05", undefined)).toBeNull();
    expect(reelUrlFor("../etc", "https://abc.supabase.co")).toBeNull();
  });
});

describe("reelExists", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it("asks with HEAD and trusts only a 2xx", async () => {
    const fetchMock = jest.fn().mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false });
    global.fetch = fetchMock as unknown as typeof fetch;
    await expect(reelExists("https://x/v.mp4")).resolves.toBe(true);
    await expect(reelExists("https://x/v.mp4")).resolves.toBe(false);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "HEAD" });
  });

  it("says no when offline", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
    await expect(reelExists("https://x/v.mp4")).resolves.toBe(false);
  });
});
