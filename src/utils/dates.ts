import { localDigits } from "@/hooks/useYou";

/** "2 September" / "२ सितंबर" (no year unless asked). */
export function dayMonth(input: string | number | Date, lang: string, withYear = false): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  try {
    const label = d.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-GB", {
      day: "numeric",
      month: "long",
      ...(withYear ? { year: "numeric" } : {}),
    });
    return localDigits(label, lang);
  } catch {
    return localDigits(d.toDateString(), lang);
  }
}

/** "29 Nov" / "२९ नव॰" for dense rows. */
export function dayShort(input: string | number | Date, lang: string): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  try {
    return localDigits(
      d.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-GB", { day: "numeric", month: "short" }),
      lang
    );
  } catch {
    return localDigits(d.toDateString(), lang);
  }
}

/** "November" / "नवंबर". */
export function monthName(input: Date, lang: string, withYear = false): string {
  try {
    return localDigits(
      input.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-GB", {
        month: "long",
        ...(withYear ? { year: "numeric" } : {}),
      }),
      lang
    );
  } catch {
    return "";
  }
}

/** Local YYYY-MM-DD for a date. */
export function dayStamp(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** "06:30" / "०६:३०" from an hour of the day. */
export function hourLabel(hour: number, lang: string): string {
  return localDigits(`${String(hour).padStart(2, "0")}:00`, lang);
}
