// The commits a push brought to main, oldest first, as a GitHub job matrix (D54: every commit is checked).
// BEFORE is where main was. Without it (a manual run), or if it is not an ancestor (rewritten history), only
// the newest commit is listed. GitHub allows 256 entries: more is an error, never a silent cut.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
export function commitsSince(before: string): string[] {
  const head = git("rev-parse", "HEAD");
  if (!/^[0-9a-f]{40}$/.test(before) || /^0+$/.test(before)) return [head];
  try { git("merge-base", "--is-ancestor", before, head); } catch { return [head]; }
  const shas = git("rev-list", "--reverse", `${before}..${head}`).split("\n").filter(Boolean);
  if (shas.length > 256) throw new Error(`${shas.length} commits in one push: GitHub can check 256 at most. Push in smaller parts.`);
  return shas.length ? shas : [head];
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) console.log(`shas=${JSON.stringify(commitsSince(process.env.BEFORE ?? ""))}`);
