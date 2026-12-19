import * as shared from "@/i18n/namespaces/shared";
import * as gita from "@/i18n/namespaces/gita";
import * as astrology from "@/i18n/namespaces/astrology";
import * as account from "@/i18n/namespaces/account";
import * as chat from "@/i18n/namespaces/chat";
import * as onboarding from "@/i18n/namespaces/onboarding";
import * as sadhana from "@/i18n/namespaces/sadhana";
import * as meditation from "@/i18n/namespaces/meditation";
import * as pranayama from "@/i18n/namespaces/pranayama";
import * as community from "@/i18n/namespaces/community";
import * as wallpapers from "@/i18n/namespaces/wallpapers";
import * as guru from "@/i18n/namespaces/guru";

export type AppLang = "en" | "hi";

export const dictionary = {
  en: {
    ...shared.en,
    ...gita.en,
    ...astrology.en,
    ...account.en,
    ...chat.en,
    ...onboarding.en,
    ...sadhana.en,
    ...meditation.en,
    ...guru.en,
    ...pranayama.en,
    ...community.en,
    ...wallpapers.en,
    navHome: "Home",
  },
  hi: {
    ...shared.hi,
    ...gita.hi,
    ...astrology.hi,
    ...account.hi,
    ...chat.hi,
    ...onboarding.hi,
    ...sadhana.hi,
    ...meditation.hi,
    ...guru.hi,
    ...pranayama.hi,
    ...community.hi,
    ...wallpapers.hi,
    navHome: "होम",
  },
} as const;

export type DictKey = keyof typeof dictionary.en;

export function t(lang: AppLang, key: DictKey): string {
  return dictionary[lang][key] ?? dictionary.en[key];
}
