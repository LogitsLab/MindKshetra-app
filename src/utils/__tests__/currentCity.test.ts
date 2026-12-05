import * as Location from "expo-location";
import { cityForPoint, locateCity, nearestListed, roundPoint } from "../currentCity";
import type { PanchangCity } from "@/hooks/usePanchangCity";

jest.mock("expo-location", () => ({
  Accuracy: { Low: 2 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
}));

const loc = Location as jest.Mocked<typeof Location>;

const LIST: PanchangCity[] = [
  { name: "New Delhi", nameHi: "नई दिल्ली", lat: 28.6139, lng: 77.209, tz: "Asia/Kolkata" },
  { name: "Mumbai", nameHi: "मुंबई", lat: 19.076, lng: 72.8777, tz: "Asia/Kolkata" },
];

const granted = { granted: true, canAskAgain: true, status: "granted" } as never;
const fix = (latitude: number, longitude: number) => ({ coords: { latitude, longitude } }) as never;

beforeEach(() => jest.resetAllMocks());

describe("current city helpers", () => {
  it("rounds a position to 0.1°", () => {
    expect(roundPoint(28.4595, 77.0266)).toEqual({ lat: 28.5, lng: 77 });
    expect(roundPoint(-33.8688, 151.2093)).toEqual({ lat: -33.9, lng: 151.2 });
  });

  it("names a point after a listed city within 25 km, keeping the rounded point", () => {
    const gurugram = roundPoint(28.4595, 77.0266);
    expect(nearestListed(gurugram, LIST, 25)?.name).toBe("New Delhi");
    expect(cityForPoint(gurugram, LIST)).toEqual({ ...LIST[0], lat: 28.5, lng: 77 });
  });

  it("uses the geocoder's name further away, else 'Your location'", () => {
    const pune = roundPoint(18.5204, 73.8567);
    expect(nearestListed(pune, LIST, 25)).toBeNull();
    expect(cityForPoint(pune, LIST, "Pune")).toMatchObject({ name: "Pune", lat: 18.5, lng: 73.9 });
    expect(cityForPoint(pune, LIST, null)).toMatchObject({ name: "Your location", nameHi: "आपका स्थान" });
  });
});

describe("locateCity", () => {
  it("stops at a refusal, telling a blocked one apart", async () => {
    loc.getForegroundPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false } as never);
    await expect(locateCity(LIST)).resolves.toEqual({ ok: false, reason: "blocked" });
    expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();

    loc.getForegroundPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true } as never);
    loc.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true } as never);
    await expect(locateCity(LIST)).resolves.toEqual({ ok: false, reason: "denied" });
    expect(loc.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it("asks at low accuracy and sends only the rounded point to the geocoder", async () => {
    loc.getForegroundPermissionsAsync.mockResolvedValue(granted);
    loc.getCurrentPositionAsync.mockResolvedValue(fix(18.52043, 73.85674));
    loc.reverseGeocodeAsync.mockResolvedValue([{ city: "Pune" }] as never);
    const r = await locateCity(LIST);
    expect(loc.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: Location.Accuracy.Low });
    expect(loc.reverseGeocodeAsync).toHaveBeenCalledWith({ latitude: 18.5, longitude: 73.9 });
    expect(r).toMatchObject({ ok: true, city: { name: "Pune", lat: 18.5, lng: 73.9 } });
  });

  it("skips the geocoder near a listed city and falls back to the last fix", async () => {
    loc.getForegroundPermissionsAsync.mockResolvedValue(granted);
    loc.getCurrentPositionAsync.mockRejectedValue(new Error("no fix"));
    loc.getLastKnownPositionAsync.mockResolvedValue(fix(19.1, 72.9));
    const r = await locateCity(LIST);
    expect(loc.reverseGeocodeAsync).not.toHaveBeenCalled();
    expect(r).toMatchObject({ ok: true, city: { name: "Mumbai", nameHi: "मुंबई", lat: 19.1, lng: 72.9 } });
  });

  it("reports no fix as unavailable", async () => {
    loc.getForegroundPermissionsAsync.mockResolvedValue(granted);
    loc.getCurrentPositionAsync.mockRejectedValue(new Error("off"));
    loc.getLastKnownPositionAsync.mockResolvedValue(null);
    await expect(locateCity(LIST)).resolves.toEqual({ ok: false, reason: "unavailable" });
  });
});
