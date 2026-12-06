import { buildSkyTimeline, dayStart } from "../todaysSkyTimeline";
import type { PanchangDay } from "@/types";

jest.mock("../../../widgets/TodaysSky", () => ({}));

const base = {
  pada: 1,
  yoga: "Shobhana",
  karana: "Gara",
  vaar: "Sunday",
  ianaTz: "Asia/Kolkata",
  isEkadashi: false,
  isPurnima: false,
  isAmavasya: false,
};

// New Delhi, 6 and 7 December 2026 (a Sunday and a Monday).
const today: PanchangDay = {
  ...base,
  date: "2026-12-06",
  tithi: "Krishna Trayodashi",
  tithiIndex: 27,
  nakshatra: "Swati",
  sunrise: "2026-12-06T07:04:00+05:30",
  sunset: "2026-12-06T17:19:00+05:30",
  tithiEndsAt: "2026-12-07T02:22:00+05:30",
  nakshatraEndsAt: "2026-12-06T13:38:00+05:30",
};
const tomorrow: PanchangDay = {
  ...base,
  vaar: "Monday",
  date: "2026-12-07",
  tithi: "Krishna Chaturdashi",
  tithiIndex: 28,
  nakshatra: "Vishakha",
  sunrise: "2026-12-07T07:05:00+05:30",
  sunset: "2026-12-07T17:19:00+05:30",
  tithiEndsAt: "2026-12-08T00:40:00+05:30",
  nakshatraEndsAt: "2026-12-07T12:10:00+05:30",
};

const at = (iso: string) => new Date(iso).getTime();

describe("Today's Sky timeline", () => {
  const entries = buildSkyTimeline(today, tomorrow, "en", new Date("2026-12-06T09:00:00+05:30"));
  const when = (iso: string) => entries.find((e) => e.date.getTime() === at(iso))!;

  it("starts now and changes at each end and at the city's midnight", () => {
    expect(entries.map((e) => e.date.toISOString())).toEqual(
      [
        "2026-12-06T09:00:00+05:30",
        "2026-12-06T13:38:00+05:30",
        "2026-12-07T00:00:00+05:30",
        "2026-12-07T02:22:00+05:30",
        "2026-12-07T07:05:00+05:30",
        "2026-12-07T12:10:00+05:30",
        "2026-12-08T00:40:00+05:30",
      ].map((s) => new Date(s).toISOString())
    );
    expect(dayStart(tomorrow)).toBe(at("2026-12-07T00:00:00+05:30"));
  });

  it("shows what holds at each moment, not only at sunrise", () => {
    const now = entries[0].props;
    expect(now.title).toBe("Krishna Trayodashi");
    expect(now.moon).toBe("Moon in Swati");
    expect(now.rahu).toBe("Rahu kaal 16:02–17:19");
    expect(now.short).toBe("Trayodashi · Swati");
    expect(now.dial).toBe("13");
    expect(now.dialSub).toBe("Krishna");
    expect(when("2026-12-06T13:38:00+05:30").props.moon).toBe("Moon in Vishakha");
    // Past midnight: Monday's Rahu kaal, but Trayodashi until 02:22.
    const midnight = when("2026-12-07T00:00:00+05:30").props;
    expect(midnight.title).toBe("Krishna Trayodashi");
    expect(midnight.rahu).toBe("Rahu kaal 08:21–09:38");
    expect(when("2026-12-07T02:22:00+05:30").props.title).toBe("Krishna Chaturdashi");
    expect(when("2026-12-08T00:40:00+05:30").props.title).toBe("Amavasya");
  });

  it("writes Hindi with Devanagari digits", () => {
    const [hi] = buildSkyTimeline(today, tomorrow, "hi", new Date("2026-12-06T09:00:00+05:30"));
    expect(hi.props.title).toBe("कृष्ण त्रयोदशी");
    expect(hi.props.dial).toBe("१३");
    expect(hi.props.dialSub).toBe("कृष्ण");
    expect(hi.props.rahu).toBe("राहु काल १६:०२–१७:१९");
    expect(hi.props.label).toBe("आज का आकाश");
  });

  it("names the Ekadashi kept today while it holds, even when it meets no sunrise", () => {
    const dashami: PanchangDay = {
      ...today,
      date: "2026-11-20",
      tithi: "Shukla Dashami",
      tithiIndex: 9,
      sunrise: "2026-11-20T06:50:00+05:30",
      sunset: "2026-11-20T17:25:00+05:30",
      tithiEndsAt: "2026-11-20T08:00:00+05:30",
      ekadashi: { id: "devutthana", nameEn: "Devutthana Ekadashi", nameHi: "देवउठनी एकादशी" },
    };
    const dwadashi: PanchangDay = {
      ...dashami,
      date: "2026-11-21",
      tithi: "Shukla Dwadashi",
      tithiIndex: 11,
      sunrise: "2026-11-21T06:51:00+05:30",
      sunset: "2026-11-21T17:25:00+05:30",
      tithiEndsAt: "2026-11-22T05:00:00+05:30",
      ekadashi: null,
    };
    const list = buildSkyTimeline(dashami, dwadashi, "en", new Date("2026-11-20T07:00:00+05:30"));
    expect(list[0].props.title).toBe("Shukla Dashami");
    expect(list.find((e) => e.date.getTime() === at("2026-11-20T08:00:00+05:30"))!.props.title).toBe("Devutthana Ekadashi");
    expect(list.find((e) => e.date.getTime() === at("2026-11-21T06:51:00+05:30"))!.props.title).toBe("Shukla Dwadashi");
  });

  it("still works without tomorrow", () => {
    const list = buildSkyTimeline(today, null, "en", new Date("2026-12-06T09:00:00+05:30"));
    expect(list.length).toBe(3);
    expect(list[list.length - 1].props.title).toBe("Krishna Chaturdashi");
  });
});
