// The CI workflow (D54) must keep running every suite, stay read-only, and never hide the P3 failure.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { commitsSince } from "../../scripts/ci-commits.ts";
import { CHROME_VERSION } from "../visual/pinned.ts";

const dir = ".github/workflows", read = (f: string) => fs.readFileSync(`${dir}/${f}`, "utf8").replace(/\r\n/g, "\n").replace(/^\s*#.*$/gm, "");
const ci = read("ci.yml"), code = read("checks.yml"), both = ci + code;
const scripts = (JSON.parse(fs.readFileSync("package.json", "utf8")) as { scripts: Record<string, string> }).scripts;
const ran = new Set([...code.matchAll(/npm run (?:-s )?([\w:]+)/g)].map((m) => m[1]));

test("every commit of a push to main is checked, not only the newest one", () => {
  assert.match(ci, /^on:\n  push:\n    branches: \[main\]\n/m);
  assert.match(ci, /fail-fast: false\n      matrix:\n        sha: \$\{\{ fromJSON\(needs\.commits\.outputs\.shas\) \}\}\n    uses: \.\/\.github\/workflows\/checks\.yml\n    with:\n      sha: \$\{\{ matrix\.sha \}\}/);
  // Each job looks at the commit it was given; without the ref it would test the newest one again.
  assert.equal(code.match(/uses: actions\/checkout@/g)!.length, code.match(/with: \{ ref: "\$\{\{ inputs\.sha \}\}", persist-credentials: false \}/g)!.length);
  const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8" }).trim(), head = git("rev-parse", "HEAD");
  for (const none of ["", "0".repeat(40), "f".repeat(40), "main; rm -rf /"]) assert.deepEqual(commitsSince(none), [head]);
  // CI clones one commit only; the list itself is made in a job with the whole history.
  if (git("rev-parse", "--is-shallow-repository") === "false") {
    const before = git("rev-parse", "HEAD~3"), shas = commitsSince(before);
    assert.equal(shas.length, Number(git("rev-list", "--count", `${before}..HEAD`))); assert.ok(shas.length >= 3); assert.equal(shas.at(-1), head); assert.ok(!shas.includes(before));
  }
});

test("runs every suite", () => {
  assert.doesNotMatch(both, /paths(-ignore)?:|cancel-in-progress|\[skip/);
  for (const s of ran) assert.ok(scripts[s], `npm run ${s} does not exist`);
  for (const s of ["typecheck", "lint", "test:unit", "test:integration", "test:pdf", "test:visual", "test:e2e", "build", "check:bundle", "db:migrate"]) assert.ok(ran.has(s), `${s} is not run`);
  assert.match(code, /npm audit/);
  // A new folder of tests must be given to a script that CI runs.
  for (const d of fs.readdirSync("test", { withFileTypes: true }).filter((x) => x.isDirectory())) if ((fs.readdirSync(`test/${d.name}`, { recursive: true }) as string[]).some((f) => f.endsWith(".test.ts"))) assert.ok([...ran].some((s) => scripts[s].includes(`test/${d.name}/`)), `test/${d.name} is not run`);
  assert.ok(code.includes(`CHROME_VERSION: "${CHROME_VERSION}"`), "CI installs the browser build the goldens were drawn with");
});

test("no failure is hidden: the print job fails while P3 is open", () => {
  assert.doesNotMatch(both, /continue-on-error|\|\| *true|\|\| *:|set \+e|always\(\)|--no-verify/);
  assert.match(code, /\n  print:\n[\s\S]*npm run test:pdf/);
  assert.match(code, /needs: \[static, dependencies, integration, e2e, goldens\]/);
});

test("checks only: no secrets, no write access, no deployment, every action and image pinned", () => {
  assert.deepEqual(fs.readdirSync(dir).sort(), ["checks.yml", "ci.yml"]);
  for (const f of [ci, code]) { assert.match(f, /^permissions:\n  contents: read\n/m); assert.equal(f.match(/permissions:/g)!.length, 1); }
  assert.doesNotMatch(both, /secrets\.|vercel|neon|resend|deploy|pull_request_target|goldens:update|: write/i);
  const uses = [...both.matchAll(/uses: (\S+)/g)].map((m) => m[1]).filter((u) => u !== "./.github/workflows/checks.yml");
  assert.ok(uses.length > 0); for (const u of uses) assert.match(u, /^actions\/[\w-]+@[0-9a-f]{40}$/);
  // Written out in full (no YAML aliases); each job that needs the database has all of it.
  assert.doesNotMatch(both, /: [&*]\w|- [&*]\w/);
  const jobs = code.slice(code.indexOf("\njobs:")).split(/\n(?=  [\w-]+:\n)/).slice(1);
  assert.equal(jobs.length, 7);
  for (const j of jobs) {
    assert.match(j, /\n    runs-on: (ubuntu-24\.04|windows-2025)\n    timeout-minutes: \d+\n|\n    timeout-minutes: \d+\n/);
    if (/db:setup|test:integration/.test(j)) assert.match(j, /\n    services:\n      postgres:\n        image: \S+\n        env: \{ POSTGRES_PASSWORD: throwaway-ci-only \}\n        ports: \["54329:5432"\]\n        options: --health-cmd .*\n    env:\n      CI_PG_SUPER_PASSWORD: throwaway-ci-only\n    steps:\n/);
    if (/test:(integration|pdf|visual|e2e)/.test(j)) assert.match(j, /CHROMIUM_PATH=/);
  }
  for (const m of code.matchAll(/image: (\S+)/g)) assert.match(m[1], /@sha256:[0-9a-f]{64}$/);
});
