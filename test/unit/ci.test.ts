// The CI workflow (D54) must keep running every suite, stay read-only, and never hide the P3 failure.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CHROME_VERSION } from "../visual/pinned.ts";

const dir = ".github/workflows", yml = fs.readFileSync(`${dir}/ci.yml`, "utf8").replace(/\r\n/g, "\n"), code = yml.replace(/^\s*#.*$/gm, "");
const scripts = (JSON.parse(fs.readFileSync("package.json", "utf8")) as { scripts: Record<string, string> }).scripts;
const ran = new Set([...code.matchAll(/npm run (?:-s )?([\w:]+)/g)].map((m) => m[1]));

test("runs on every push to main, and runs every suite", () => {
  assert.match(code, /^on:\n  push:\n    branches: \[main\]\n/m);
  assert.doesNotMatch(code, /paths(-ignore)?:|cancel-in-progress|\[skip/);
  for (const s of ran) assert.ok(scripts[s], `npm run ${s} does not exist`);
  for (const s of ["typecheck", "lint", "test:unit", "test:integration", "test:pdf", "test:visual", "test:e2e", "build", "check:bundle", "db:migrate"]) assert.ok(ran.has(s), `${s} is not run`);
  assert.match(code, /npm audit/);
  // A new folder of tests must be given to a script that CI runs.
  for (const d of fs.readdirSync("test", { withFileTypes: true }).filter((x) => x.isDirectory())) if ((fs.readdirSync(`test/${d.name}`, { recursive: true }) as string[]).some((f) => f.endsWith(".test.ts"))) assert.ok([...ran].some((s) => scripts[s].includes(`test/${d.name}/`)), `test/${d.name} is not run`);
  assert.ok(code.includes(`CHROME_VERSION: "${CHROME_VERSION}"`), "CI installs the browser build the goldens were drawn with");
});

test("no failure is hidden: the print job fails while P3 is open", () => {
  assert.doesNotMatch(code, /continue-on-error|\|\| *true|\|\| *:|set \+e|always\(\)|--no-verify/);
  assert.match(code, /\n  print:\n[\s\S]*npm run test:pdf/);
  assert.match(code, /needs: \[static, dependencies, integration, e2e, goldens\]/);
});

test("checks only: no secrets, no write access, no deployment, every action and image pinned", () => {
  assert.deepEqual(fs.readdirSync(dir), ["ci.yml"]);
  assert.match(code, /^permissions:\n  contents: read\n/m);
  assert.equal(code.match(/permissions:/g)!.length, 1);
  assert.doesNotMatch(code, /secrets\.|vercel|neon|resend|deploy|pull_request_target|goldens:update|: write/i);
  const uses = [...code.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
  assert.ok(uses.length > 0); for (const u of uses) assert.match(u, /^actions\/[\w-]+@[0-9a-f]{40}$/);
  // Written out in full (no YAML aliases); each job that needs the database has all of it.
  assert.doesNotMatch(code, /: [&*]\w|- [&*]\w/);
  const jobs = code.slice(code.indexOf("\njobs:")).split(/\n(?=  [\w-]+:\n)/).slice(1);
  assert.equal(jobs.length, 7);
  for (const j of jobs) {
    assert.match(j, /\n    runs-on: (ubuntu-24\.04|windows-2025)\n    timeout-minutes: \d+\n|\n    timeout-minutes: \d+\n/);
    if (/db:setup|test:integration/.test(j)) assert.match(j, /\n    services:\n      postgres:\n        image: \S+\n        env: \{ POSTGRES_PASSWORD: throwaway-ci-only \}\n        ports: \["54329:5432"\]\n        options: --health-cmd .*\n    env:\n      CI_PG_SUPER_PASSWORD: throwaway-ci-only\n    steps:\n/);
    if (/test:(integration|pdf|visual|e2e)/.test(j)) assert.match(j, /CHROMIUM_PATH=/);
  }
  for (const m of code.matchAll(/image: (\S+)/g)) assert.match(m[1], /@sha256:[0-9a-f]{64}$/);
});
