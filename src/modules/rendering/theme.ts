// Palettes and voices. Palettes take colour only from regional textiles (UX §1.6), never "wedding
// gold" by default. Names and colours are PENDING SPECIALIST VALIDATION (designer + cultural review);
// the final palettes come from the Gate 2 design specifications (PO decision #20).
export type Palette = { key: string; name: string; inspiration: string; paper: string; ink: string; accent: string; accent2: string; muted: string; line: string };

export const PALETTES: Palette[] = [
  { key: "paithani", name: "Paithani", inspiration: "Peacock green and magenta of Paithani silk", paper: "#fbf6ee", ink: "#2a1a16", accent: "#7a1f5c", accent2: "#0e6b63", muted: "#6d5a52", line: "#b78a3f" },
  { key: "bandhani", name: "Bandhani", inspiration: "Tie-dye red with turmeric dots", paper: "#fff7ef", ink: "#2a1310", accent: "#a8261c", accent2: "#c98a00", muted: "#6f5048", line: "#d9a441" },
  { key: "patola", name: "Patola", inspiration: "Indigo and madder of double-ikat Patola", paper: "#f6f5f1", ink: "#1d1b2c", accent: "#2f3f8f", accent2: "#b9432e", muted: "#5d5a6c", line: "#8c7a5a" },
  { key: "ink", name: "Ink", inspiration: "Single-colour print; survives grayscale home printing", paper: "#ffffff", ink: "#1b1b1b", accent: "#1b1b1b", accent2: "#5c5c5c", muted: "#5c5c5c", line: "#8a8a8a" },
];

export const VOICES = [
  { key: "classical", name: "Classical", description: "Calligraphic display letterforms with a quiet sans for details" },
  { key: "contemporary", name: "Contemporary", description: "Clean sans letterforms throughout" },
] as const;

export const paletteOf = (key: string) => PALETTES.find((p) => p.key === key) ?? PALETTES[0];
