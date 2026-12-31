import { useStore } from "../store";
import type { Lang } from "../store/types";
import { de } from "./de";
import { en, type Dictionary } from "./en";
import { es } from "./es";

export type { Dictionary };
export const dictionaries: Record<Lang, Dictionary> = { en, es, de };

/** A text in every language: a missing translation is a compile error. */
export type Localized<T = string> = Record<Lang, T>;

const LOCALE: Record<Lang, string> = { en: "en-GB", es: "es-CL", de: "de-DE" };

export const formatNumber = (v: number, digits: number, lang: Lang): string =>
  Number.isFinite(v) ? v.toLocaleString(LOCALE[lang], { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false }) : "–";

export function useI18n() {
  const lang = useStore((s) => s.lang);
  return {
    lang,
    t: dictionaries[lang],
    pick: <T,>(l: Localized<T>): T => l[lang],
    num: (v: number, digits = 0) => formatNumber(v, digits, lang),
  };
}
