// Export kinds and labels (no rendering dependencies; safe to import from pages).
export const EXPORT_KINDS = ["PDF_A5", "PDF_A4", "PNG_STORY", "PNG_PORTRAIT"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number] | "OG";
export const EXPORT_LABEL: Record<ExportKind, string> = { PDF_A5: "A5 PDF (print)", PDF_A4: "A4 PDF (print)", PNG_STORY: "Story image (9:16)", PNG_PORTRAIT: "Portrait image (4:5)", OG: "Link preview" };
