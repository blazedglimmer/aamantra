// Onboarding: consents and the optional language-demand question (PRD §3, ACC-7).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { setupTestDb, teardown, makeUser } from "./setup.ts";

type Account = typeof import("../../src/modules/auth/account.ts");
let account: Account;
let db: typeof import("../../src/lib/db.ts").db;

before(async () => {
  await setupTestDb();
  account = await import("../../src/modules/auth/account.ts");
  db = (await import("../../src/lib/db.ts")).db;
});
after(teardown);

test("language interest is optional, validated, and 'none' is exclusive", () => {
  assert.deepEqual(account.normalizeLanguageInterest(["gu", "hi", "hi", "xx", 5]), ["hi", "gu"]);
  assert.deepEqual(account.normalizeLanguageInterest(["hi", "none"]), ["none"]);
  assert.deepEqual(account.normalizeLanguageInterest("hi"), []);
  assert.deepEqual(account.normalizeLanguageInterest(undefined), []);
});

test("consent stores the demand answer with the consents; no answer leaves it empty", async () => {
  const a = await makeUser("lang-a@example.test");
  await account.recordConsents(a.id, { terms: true, privacy: true, age: true, languageInterest: ["gu", "other", "<script>"] });
  assert.deepEqual((await db().user.findUniqueOrThrow({ where: { id: a.id } })).languageInterest, ["gu", "other"]);
  assert.equal(await db().consentRecord.count({ where: { userId: a.id, granted: true } }), 3);
  const b = await makeUser("lang-b@example.test");
  await account.recordConsents(b.id, { terms: true, privacy: true, age: true });
  assert.deepEqual((await db().user.findUniqueOrThrow({ where: { id: b.id } })).languageInterest, []);
  await assert.rejects(account.recordConsents(b.id, { terms: true, privacy: false, age: true, languageInterest: ["hi"] }), /accept all three/);
});

test("the database refuses values outside the allowed set even if the app check is bypassed", async () => {
  const c = await makeUser("lang-c@example.test");
  await assert.rejects(db().user.update({ where: { id: c.id }, data: { languageInterest: ["fr"] } }), /languageInterest_check|check constraint/i);
});
