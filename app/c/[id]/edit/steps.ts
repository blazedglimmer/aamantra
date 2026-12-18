export const STEPS = [
  { key: "basics", label: "Basics" },
  { key: "names", label: "Names" },
  { key: "events", label: "Events & places" },
  { key: "family", label: "Family" },
  { key: "words", label: "Wording" },
  { key: "design", label: "Design" },
  { key: "photos", label: "Photos" },
  { key: "review", label: "Review" },
] as const;
export type StepKey = (typeof STEPS)[number]["key"];
export const nextStep = (k: StepKey) => STEPS[STEPS.findIndex((s) => s.key === k) + 1]?.key ?? "review";
