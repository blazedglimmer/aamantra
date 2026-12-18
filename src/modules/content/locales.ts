// Locales (PRODUCT-REQUIREMENTS §3). The enum holds all four engine-level (L1) languages; which
// ones customers may choose comes from configuration (CUSTOMER_LOCALES; beta: en, mr).
export const LOCALES = ["en", "mr", "hi", "gu"] as const;
export type Locale = (typeof LOCALES)[number];
export type LocalizedText = Partial<Record<Locale, string>>;

export const LOCALE_INFO: Record<Locale, { label: string; native: string; script: "Latn" | "Deva" | "Gujr"; bcp47: string; nativeDigits: string }> = {
  en: { label: "English", native: "English", script: "Latn", bcp47: "en-IN", nativeDigits: "latn" },
  mr: { label: "Marathi", native: "मराठी", script: "Deva", bcp47: "mr-IN", nativeDigits: "deva" },
  hi: { label: "Hindi", native: "हिन्दी", script: "Deva", bcp47: "hi-IN", nativeDigits: "deva" },
  gu: { label: "Gujarati", native: "ગુજરાતી", script: "Gujr", bcp47: "gu-IN", nativeDigits: "gujr" },
};

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

// Strict per-locale read: no silent fallback mixing (D45). Returns "" when the locale is missing.
export const tr = (t: LocalizedText | null | undefined, l: Locale) => (t?.[l] ?? "").trim();

// Unicode normalisation for stored text: NFC, trimmed, control characters removed (keeps ZWJ/ZWNJ).
export const cleanText = (s: string) => s.normalize("NFC").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/[ \t]+/g, " ").trim();
