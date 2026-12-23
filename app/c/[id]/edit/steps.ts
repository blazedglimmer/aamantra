// Approved order (PRODUCT-REQUIREMENTS §4, UX §6): the design comes straight after the names, so people
// see their own names in it early. Steps can be visited in any order.
export const STEPS = [
  { key: "basics", label: "Basics" },
  { key: "names", label: "Names" },
  { key: "design", label: "Design" },
  { key: "events", label: "Events & places" },
  { key: "family", label: "Family" },
  { key: "photos", label: "Photos" },
  { key: "words", label: "Wording" },
  { key: "review", label: "Review" },
] as const;
export type StepKey = (typeof STEPS)[number]["key"];
export const nextStep = (k: StepKey) => STEPS[STEPS.findIndex((s) => s.key === k) + 1]?.key ?? "review";
