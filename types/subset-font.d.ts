// Minimal types for subset-font (HarfBuzz hb-subset wrapper), used only by scripts/fonts-build.ts.
declare module "subset-font" {
  export default function subsetFont(font: Buffer, text: string, options?: { targetFormat?: "sfnt" | "truetype" | "woff" | "woff2"; keepFeatures?: string[]; preserveNameIds?: number[] }): Promise<Buffer>;
}
