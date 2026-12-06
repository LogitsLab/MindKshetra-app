/**
 * Sidereal names as the boards write them: rashis in their Sanskrit names
 * (Simha, Karka…) and the 27 nakshatras, in English letters and Devanagari.
 */
const RASHI: Record<string, [string, string]> = {
  aries: ["Mesha", "मेष"],
  taurus: ["Vrishabha", "वृषभ"],
  gemini: ["Mithuna", "मिथुन"],
  cancer: ["Karka", "कर्क"],
  leo: ["Simha", "सिंह"],
  virgo: ["Kanya", "कन्या"],
  libra: ["Tula", "तुला"],
  scorpio: ["Vrishchika", "वृश्चिक"],
  sagittarius: ["Dhanu", "धनु"],
  capricorn: ["Makara", "मकर"],
  aquarius: ["Kumbha", "कुंभ"],
  pisces: ["Meena", "मीन"],
};

const NAKSHATRA: Array<[string, string]> = [
  ["Ashwini", "अश्विनी"],
  ["Bharani", "भरणी"],
  ["Krittika", "कृत्तिका"],
  ["Rohini", "रोहिणी"],
  ["Mrigashira", "मृगशिरा"],
  ["Ardra", "आर्द्रा"],
  ["Punarvasu", "पुनर्वसु"],
  ["Pushya", "पुष्य"],
  ["Ashlesha", "आश्लेषा"],
  ["Magha", "मघा"],
  ["Purva Phalguni", "पूर्वा फाल्गुनी"],
  ["Uttara Phalguni", "उत्तरा फाल्गुनी"],
  ["Hasta", "हस्त"],
  ["Chitra", "चित्रा"],
  ["Swati", "स्वाती"],
  ["Vishakha", "विशाखा"],
  ["Anuradha", "अनुराधा"],
  ["Jyeshtha", "ज्येष्ठा"],
  ["Mula", "मूल"],
  ["Purva Ashadha", "पूर्वाषाढ़ा"],
  ["Uttara Ashadha", "उत्तराषाढ़ा"],
  ["Shravana", "श्रवण"],
  ["Dhanishta", "धनिष्ठा"],
  ["Shatabhisha", "शतभिषा"],
  ["Purva Bhadrapada", "पूर्वा भाद्रपद"],
  ["Uttara Bhadrapada", "उत्तरा भाद्रपद"],
  ["Revati", "रेवती"],
];

const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
const NAK_BY_KEY = new Map(NAKSHATRA.map(([en, hi]) => [key(en), [en, hi] as [string, string]]));
// Spellings engines use for the same stars.
const NAK_ALIASES: Record<string, string> = {
  aswini: "ashwini",
  mrigasira: "mrigashira",
  aridra: "ardra",
  pushyami: "pushya",
  aslesha: "ashlesha",
  ashlesa: "ashlesha",
  purvaphalguni: "purvaphalguni",
  poorvaphalguni: "purvaphalguni",
  svati: "swati",
  visakha: "vishakha",
  jyestha: "jyeshtha",
  moola: "mula",
  purvashadha: "purvaashadha",
  poorvashadha: "purvaashadha",
  uttarashadha: "uttaraashadha",
  sravana: "shravana",
  dhanishtha: "dhanishta",
  satabhisha: "shatabhisha",
  shatabhishak: "shatabhisha",
  purvabhadra: "purvabhadrapada",
  uttarabhadra: "uttarabhadrapada",
};

export function rashiName(sign: string | null | undefined, lang: string): string {
  if (!sign) return "—";
  const row = RASHI[sign.toLowerCase()];
  if (!row) return sign.charAt(0).toUpperCase() + sign.slice(1);
  return lang === "hi" ? row[1] : row[0];
}

export function nakshatraName(name: string | null | undefined, lang: string): string {
  if (!name || name === "—") return "—";
  const k = key(name);
  const row = NAK_BY_KEY.get(NAK_ALIASES[k] ?? k);
  if (!row) return name;
  return lang === "hi" ? row[1] : row[0];
}

/** "6°04′" from a degree inside a sign. */
export function degLabel(deg: number | null | undefined): string {
  if (deg == null || !Number.isFinite(deg)) return "";
  const d = Math.floor(deg);
  const m = Math.floor((deg - d) * 60);
  return `${d}°${String(m).padStart(2, "0")}′`;
}

/** Relationship of a saved chart to its owner. */
export function relationLabel(rel: string | null | undefined, lang: string): string {
  const map: Record<string, [string, string]> = {
    self: ["Myself", "स्वयं"],
    spouse: ["Spouse", "जीवनसाथी"],
    partner: ["Partner", "साथी"],
    child: ["Child", "संतान"],
    parent: ["Parent", "माता-पिता"],
    friend: ["Friend", "मित्र"],
    sibling: ["Sibling", "भाई-बहन"],
    other: ["Other", "अन्य"],
  };
  const row = map[(rel ?? "other").toLowerCase()] ?? map.other;
  return lang === "hi" ? row[1] : row[0];
}

/** The nakshatra at 0–26 (wrapping), e.g. the one after today's. */
export function nakshatraByIndex(index: number, lang: string): string {
  const row = NAKSHATRA[((index % 27) + 27) % 27];
  return lang === "hi" ? row[1] : row[0];
}

/** 0–26 for a nakshatra name in any of the spellings above, else null. */
export function nakshatraIndex(name: string | null | undefined): number | null {
  if (!name) return null;
  const k = key(name);
  const canon = NAK_ALIASES[k] ?? k;
  const i = NAKSHATRA.findIndex(([en]) => key(en) === canon);
  return i >= 0 ? i : null;
}

const HI_ORDINAL_OBLIQUE = [
  "पहले",
  "दूसरे",
  "तीसरे",
  "चौथे",
  "पाँचवें",
  "छठे",
  "सातवें",
  "आठवें",
  "नौवें",
  "दसवें",
  "ग्यारहवें",
  "बारहवें",
];

/** "4th" in English; "चौथे" (as in “चौथे भाव में”) in Hindi. */
export function houseOrdinal(n: number, lang: string): string {
  if (lang === "hi") return HI_ORDINAL_OBLIQUE[n - 1] ?? `${n}वें`;
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${n}${suffix}`;
}
