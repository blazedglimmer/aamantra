// Local tool paths. Override with env vars; defaults point at the PoC tools folder (outside the repo).
import os from 'node:os'; import path from 'node:path';
const T = process.env.POC_TOOLS || path.join(os.homedir(), '.aamantra-poc-tools');
const HB = process.env.HB_BIN || path.join(T, 'dl-harfbuzz/x/harfbuzz-win64');
const POP = process.env.POPPLER_BIN || path.join(T, 'dl-poppler/x/poppler-26.09.0/Library/bin');
const exe = process.platform === 'win32' ? '.exe' : '';
export const HB_VECTOR = path.join(HB, 'hb-vector' + exe);
export const HB_SHAPE = path.join(HB, 'hb-shape' + exe);
export const HB_VIEW = path.join(HB, 'hb-view' + exe);
export const PDFFONTS = path.join(POP, 'pdffonts' + exe);
export const PDFTOPPM = path.join(POP, 'pdftoppm' + exe);
export const PDFTOTEXT = path.join(POP, 'pdftotext' + exe);
export const PDFINFO = path.join(POP, 'pdfinfo' + exe);
export const PDFIMAGES = path.join(POP, 'pdfimages' + exe);
