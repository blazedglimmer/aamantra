import { formatDateShort } from "@/src/modules/content/format.ts";
import type { Locale, LocalizedText } from "@/src/modules/content/locales.ts";

export const nameLine = (names: LocalizedText[], l: Locale) => names.map((n) => n[l] || n.en || Object.values(n)[0] || "").filter(Boolean).join(" & ") || "Untitled celebration";
export const shortDate = (d: Date | null) => (d ? formatDateShort(d.toISOString().slice(0, 10), "en") : "Date not set");

export function statusChip(status: string, review: string) {
  if (status === "TAKEN_DOWN") return { cls: "chip chip-alert", text: "Taken offline" };
  if (review === "PENDING") return { cls: "chip chip-pending", text: status === "PUBLISHED" ? "Live · update in review" : "In review" };
  if (review === "REJECTED") return { cls: "chip chip-alert", text: "Needs changes" };
  if (status === "PUBLISHED") return { cls: "chip chip-live", text: "Live" };
  if (status === "UNPUBLISHED") return { cls: "chip chip-draft", text: "Offline" };
  return { cls: "chip chip-draft", text: "Draft" };
}
