import { builder as ui } from "@/src/ui/text.ts";
// Approved order (PRODUCT-REQUIREMENTS §4, UX §6): the design comes straight after the names, so people
// see their own names in it early. Steps can be visited in any order.
export const STEPS = [
  { key: "basics", label: ui.basics },
  { key: "names", label: ui.names },
  { key: "design", label: ui.design },
  { key: "events", label: ui.eventsPlaces },
  { key: "family", label: ui.family },
  { key: "photos", label: ui.photos },
  { key: "words", label: ui.wording },
  { key: "review", label: ui.review },
] as const;
export type StepKey = (typeof STEPS)[number]["key"];
export const nextStep = (k: StepKey) => STEPS[STEPS.findIndex((s) => s.key === k) + 1]?.key ?? "review";
