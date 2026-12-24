import { formatDateShort } from "@/src/modules/content/format.ts";
import type { Locale, LocalizedText } from "@/src/modules/content/locales.ts";
import { common as ui } from "@/src/ui/text.ts";

export const nameLine = (names: LocalizedText[], l: Locale) => names.map((n) => n[l] || n.en || Object.values(n)[0] || "").filter(Boolean).join(" & ") || ui.untitledCelebration;
export const shortDate = (d: Date | null) => (d ? formatDateShort(d.toISOString().slice(0, 10), "en") : ui.dateNotSet);

export function statusChip(status: string, review: string) {
  if (status === "TAKEN_DOWN") return { cls: "chip chip-alert", text: ui.takenOffline };
  if (review === "PENDING") return { cls: "chip chip-pending", text: status === "PUBLISHED" ? ui.liveUpdateInReview : ui.inReview };
  if (review === "REJECTED") return { cls: "chip chip-alert", text: ui.needsChanges };
  if (status === "PUBLISHED") return { cls: "chip chip-live", text: ui.live };
  if (status === "UNPUBLISHED") return { cls: "chip chip-draft", text: ui.offline };
  return { cls: "chip chip-draft", text: ui.draft };
}
