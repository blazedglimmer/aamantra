// Where local development keeps its files (blobs, dev outbox). Never used outside APP_ENV=local.
// turbopackIgnore: otherwise the build sees "some path under the project" and packs the whole local
// .data folder (database files, emailed codes) into every server function. Checked by check:bundle.
import path from "node:path";

export const localDataDir = (...parts: string[]) => path.join(/*turbopackIgnore: true*/ process.env.LOCAL_DATA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), ".data"), ...parts);
