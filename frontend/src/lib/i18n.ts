import en from "../../public/locales/en.json";
import ne from "../../public/locales/ne.json";
import type { Locale } from "@/store/useAppStore";

export const dictionaries = { en, ne } as const;

export function getDict(locale: Locale) {
  return dictionaries[locale] || dictionaries.en;
}
