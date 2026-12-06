/**
 * The Panchang's names in English letters and Devanagari, and the arithmetic
 * of the day that needs nothing beyond what the server already sends: the
 * next limb after each one, the ritu from the Sun's sign, and the classical
 * day windows (Rahu kaal, Yamaganda, Gulika, Abhijit, Brahma muhurat) from
 * the city's own sunrise and sunset.
 */
type Pair = [en: string, hi: string];

const TITHI: Pair[] = [
  ["Pratipada", "प्रतिपदा"],
  ["Dwitiya", "द्वितीया"],
  ["Tritiya", "तृतीया"],
  ["Chaturthi", "चतुर्थी"],
  ["Panchami", "पंचमी"],
  ["Shashthi", "षष्ठी"],
  ["Saptami", "सप्तमी"],
  ["Ashtami", "अष्टमी"],
  ["Navami", "नवमी"],
  ["Dashami", "दशमी"],
  ["Ekadashi", "एकादशी"],
  ["Dwadashi", "द्वादशी"],
  ["Trayodashi", "त्रयोदशी"],
  ["Chaturdashi", "चतुर्दशी"],
];

const YOGA: Pair[] = [
  ["Vishkambha", "विष्कम्भ"],
  ["Priti", "प्रीति"],
  ["Ayushman", "आयुष्मान"],
  ["Saubhagya", "सौभाग्य"],
  ["Shobhana", "शोभन"],
  ["Atiganda", "अतिगण्ड"],
  ["Sukarma", "सुकर्मा"],
  ["Dhriti", "धृति"],
  ["Shula", "शूल"],
  ["Ganda", "गण्ड"],
  ["Vriddhi", "वृद्धि"],
  ["Dhruva", "ध्रुव"],
  ["Vyaghata", "व्याघात"],
  ["Harshana", "हर्षण"],
  ["Vajra", "वज्र"],
  ["Siddhi", "सिद्धि"],
  ["Vyatipata", "व्यतीपात"],
  ["Variyan", "वरीयान"],
  ["Parigha", "परिघ"],
  ["Shiva", "शिव"],
  ["Siddha", "सिद्ध"],
  ["Sadhya", "साध्य"],
  ["Shubha", "शुभ"],
  ["Shukla", "शुक्ल"],
  ["Brahma", "ब्रह्म"],
  ["Indra", "इन्द्र"],
  ["Vaidhriti", "वैधृति"],
];

const KARANA: Pair[] = [
  ["Bava", "बव"],
  ["Balava", "बालव"],
  ["Kaulava", "कौलव"],
  ["Taitila", "तैतिल"],
  ["Gara", "गर"],
  ["Vanija", "वणिज"],
  ["Vishti (Bhadra)", "विष्टि (भद्रा)"],
  ["Shakuni", "शकुनि"],
  ["Chatushpada", "चतुष्पद"],
  ["Naga", "नाग"],
  ["Kimstughna", "किंस्तुघ्न"],
];

const VAAR: Pair[] = [
  ["Ravivar", "रविवार"],
  ["Somvar", "सोमवार"],
  ["Mangalvar", "मंगलवार"],
  ["Budhvar", "बुधवार"],
  ["Guruvar", "गुरुवार"],
  ["Shukravar", "शुक्रवार"],
  ["Shanivar", "शनिवार"],
];
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const RITU: Pair[] = [
  ["Vasanta", "वसंत"],
  ["Grishma", "ग्रीष्म"],
  ["Varsha", "वर्षा"],
  ["Sharad", "शरद"],
  ["Hemanta", "हेमंत"],
  ["Shishira", "शिशिर"],
];

const FESTIVAL_HI: Record<string, string> = {
  "gita-jayanti": "गीता जयंती",
  "rama-navami": "राम नवमी",
  "krishna-janmashtami": "कृष्ण जन्माष्टमी",
  "guru-purnima": "गुरु पूर्णिमा",
};

const SIGN_HI: Record<string, string> = {
  mesha: "मेष",
  vrishabha: "वृषभ",
  mithuna: "मिथुन",
  karka: "कर्क",
  simha: "सिंह",
  kanya: "कन्या",
  tula: "तुला",
  vrischika: "वृश्चिक",
  vrishchika: "वृश्चिक",
  dhanu: "धनु",
  makara: "मकर",
  kumbha: "कुंभ",
  meena: "मीन",
};

const hi = (lang: string) => lang === "hi";
const plain = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** 0–29 → "Krishna Saptami" / "कृष्ण सप्तमी"; Purnima and Amavasya stand alone. */
/** The tithi without its paksha: "Trayodashi" / "त्रयोदशी", "Purnima". */
export function tithiShortLabel(index: number, lang: string): string {
  const i = ((index % 30) + 30) % 30;
  if (i === 14 || i === 29) return tithiLabel(i, lang);
  const name = TITHI[i % 15];
  return hi(lang) ? name[1] : name[0];
}

export function tithiLabel(index: number, lang: string): string {
  const i = ((index % 30) + 30) % 30;
  if (i === 14) return hi(lang) ? "पूर्णिमा" : "Purnima";
  if (i === 29) return hi(lang) ? "अमावस्या" : "Amavasya";
  const name = TITHI[i % 15];
  return i < 15
    ? hi(lang)
      ? `शुक्ल ${name[1]}`
      : `Shukla ${name[0]}`
    : hi(lang)
      ? `कृष्ण ${name[1]}`
      : `Krishna ${name[0]}`;
}

function indexIn(list: Pair[], name: string | null | undefined): number {
  if (!name) return -1;
  const k = plain(name);
  return list.findIndex(([en]) => plain(en) === k || plain(en).startsWith(k));
}

export function yogaLabel(name: string | null | undefined, lang: string): string {
  const i = indexIn(YOGA, name);
  return i < 0 ? (name ?? "—") : YOGA[i][hi(lang) ? 1 : 0];
}

export function nextYogaLabel(name: string | null | undefined, lang: string): string | null {
  const i = indexIn(YOGA, name);
  return i < 0 ? null : YOGA[(i + 1) % 27][hi(lang) ? 1 : 0];
}

export function karanaLabel(name: string | null | undefined, lang: string): string {
  const i = indexIn(KARANA, name);
  return i < 0 ? (name ?? "—") : KARANA[i][hi(lang) ? 1 : 0];
}

/** Karana of a half-tithi slot 0–59, as the engine counts them. */
function karanaOfSlot(slot: number): number {
  const s = ((slot % 60) + 60) % 60;
  if (s === 0) return 10;
  if (s >= 57) return 7 + (s - 57);
  return (s - 1) % 7;
}

/**
 * The karana after this one. A karana is half a tithi: the second half ends
 * exactly when the tithi ends, so then its end time is known.
 */
export function nextKarana(
  tithiIndex: number,
  name: string | null | undefined,
  lang: string
): { label: string; endsWithTithi: boolean } | null {
  const k = indexIn(KARANA, name);
  if (k < 0) return null;
  const first = tithiIndex * 2;
  const slot = karanaOfSlot(first + 1) === k ? first + 1 : karanaOfSlot(first) === k ? first : null;
  if (slot == null) return null;
  return { label: KARANA[karanaOfSlot(slot + 1)][hi(lang) ? 1 : 0], endsWithTithi: slot === first + 1 };
}

/** "Somvar, Monday" in English; "सोमवार" in Hindi. */
export function vaarLabel(weekday: number, lang: string): string {
  const d = ((weekday % 7) + 7) % 7;
  return hi(lang) ? VAAR[d][1] : `${VAAR[d][0]}, ${WEEKDAY[d]}`;
}

/** The season from the Sun's sidereal sign: Meena and Mesha are Vasanta, and so on. */
export function rituLabel(sunLongitude: number | null | undefined, lang: string): string | null {
  if (sunLongitude == null || !Number.isFinite(sunLongitude)) return null;
  const sign = Math.floor((((sunLongitude % 360) + 360) % 360) / 30);
  const r = RITU[Math.floor(((sign + 1) % 12) / 2)];
  return hi(lang) ? `${r[1]} ऋतु` : `${r[0]} ritu`;
}

/**
 * The Ekadashi kept today by name ("Utpanna Ekadashi"), from newer servers.
 * An older server sends no name, so a sunrise Ekadashi keeps its tithi name.
 * Null on any other day, and on the second day of an Ekadashi that held at
 * two sunrises (it is kept on the first).
 */
export function ekadashiName(
  p: { ekadashi?: { nameEn: string; nameHi: string } | null; isEkadashi?: boolean; tithiIndex: number },
  lang: string
): string | null {
  if (p.ekadashi) return hi(lang) ? p.ekadashi.nameHi : p.ekadashi.nameEn;
  if (p.ekadashi === undefined && p.isEkadashi) return tithiLabel(p.tithiIndex, lang);
  return null;
}

/** A calendar observance in the reader's language. */
export function observanceLabel(
  o: { kind?: string; label?: string; labelHi?: string; name?: string; festivalId?: string },
  tithiIndex: number | null,
  lang: string
): string {
  const label = o.label ?? o.name ?? "";
  // Newer servers name every observance in both languages ("Mokshada Ekadashi").
  if (o.labelHi && label) return hi(lang) ? o.labelHi : label;
  if (o.kind === "festival") return hi(lang) ? (o.festivalId && FESTIVAL_HI[o.festivalId]) || label : label;
  if (o.kind === "ekadashi") return tithiIndex != null ? tithiLabel(tithiIndex, lang) : label;
  if (o.kind === "purnima") return tithiLabel(14, lang);
  if (o.kind === "amavasya") return tithiLabel(29, lang);
  if (o.kind === "sankranti" && hi(lang)) {
    const sign = SIGN_HI[plain(label.split(" ")[0] ?? "")];
    return sign ? `${sign} संक्रांति` : label;
  }
  return label;
}

/** Minutes after midnight on the city's own clock, read off "…T06:57:12+05:30". */
export function wallMinutes(iso: string | null | undefined): number | null {
  const m = iso?.match(/T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]) + Number(m[3] ?? 0) / 60;
}

/** "08:15" from minutes after midnight (wrapping past midnight). */
export function clockOfMinutes(min: number): string {
  const m = Math.floor((((min % 1440) + 1440) % 1440) + 1e-6);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export type DayWindow = { id: "brahma" | "abhijit" | "rahu" | "yamaganda" | "gulika"; start: number; end: number };

// Which eighth of the daytime each period takes, Sunday first.
const RAHU = [8, 2, 7, 5, 6, 4, 3];
const YAMAGANDA = [5, 4, 3, 2, 1, 7, 6];
const GULIKA = [7, 6, 5, 4, 3, 2, 1];

/** The classical windows of a day from sunrise and sunset on the city's clock. */
export function dayWindows(sunrise: number, sunset: number, weekday: number): DayWindow[] {
  const day = sunset - sunrise;
  if (!(day > 0)) return [];
  const eighth = day / 8;
  const part = (n: number) => ({ start: sunrise + (n - 1) * eighth, end: sunrise + n * eighth });
  const noon = sunrise + day / 2;
  const d = ((weekday % 7) + 7) % 7;
  return [
    { id: "brahma", start: sunrise - 96, end: sunrise - 48 },
    { id: "abhijit", start: noon - 24, end: noon + 24 },
    { id: "rahu", ...part(RAHU[d]) },
    { id: "yamaganda", ...part(YAMAGANDA[d]) },
    { id: "gulika", ...part(GULIKA[d]) },
  ];
}
