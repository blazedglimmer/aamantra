// Seeds the LOCAL development database with synthetic data only (example.test addresses, invented
// names). Refuses to run unless APP_ENV=local. Idempotent per user: re-running adds nothing twice.
//   npm run db:seed
import "./load-env.ts";

if (process.env.APP_ENV !== "local") { console.error("db:seed runs only with APP_ENV=local"); process.exit(1); }
const { db } = await import("../src/lib/db.ts");
const svc = await import("../src/modules/celebrations/service.ts");
const pub = await import("../src/modules/publishing/service.ts");
const { hasCurrentConsents } = await import("../src/modules/auth/consent.ts");
const { recordConsents } = await import("../src/modules/auth/account.ts");

// Local test runs (e2e) start with fresh shared rate-limit counters.
await db().rateLimitBucket.deleteMany({});

async function user(email: string, name: string) {
  return (await db().user.findUnique({ where: { email } })) ?? db().user.create({ data: { id: crypto.randomUUID(), email, name, emailVerified: true } });
}

const creator = await user("creator@example.test", "Synthetic Creator");
const admin = await user((process.env.ADMIN_EMAILS ?? "admin@example.test").split(",")[0].trim(), "Synthetic Admin");

// Nothing opens before an admin has two-step verification (F-5). setup-admin@example.test, if ADMIN_EMAILS
// lists it, is enrolled here with a secret nobody keeps, so that the first admin can enrol in the browser.
const { adminReady } = await import("../src/modules/auth/setup.ts");
const SETUP = "setup-admin@example.test";
let approver = admin;
if ((process.env.ADMIN_EMAILS ?? "").split(",").map((x) => x.trim()).includes(SETUP)) {
  approver = await user(SETUP, "Synthetic Setup Admin");
  if (!(await db().twoFactor.count({ where: { userId: approver.id } }))) await db().twoFactor.create({ data: { id: crypto.randomUUID(), userId: approver.id, secret: crypto.randomUUID(), backupCodes: crypto.randomUUID(), verified: true } });
  await db().user.update({ where: { id: approver.id }, data: { twoFactorEnabled: true } });
}
if (!(await adminReady())) {
  console.log(`Accounts created, no invitations: nothing opens before an admin has two-step verification. Sign in as ${admin.email}, set it up at /admin, then run the seed again. Or add ${SETUP} to ADMIN_EMAILS.`);
  await db().$disconnect(); process.exit(0);
}

// The services refuse people who have not accepted the notices; the admin accepts them in the browser.
if (!(await hasCurrentConsents(creator.id))) await recordConsents(creator.id, { terms: true, privacy: true, age: true });

if ((await svc.listCelebrations(creator.id)).length === 0) {
  const c = await svc.createCelebration(creator.id, { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: ["mr", "en"], primaryLocale: "mr", numerals: "native" });
  let rev = c.revision;
  rev = await svc.savePrincipals(creator.id, c.id, rev, { principals: [
    { name: { mr: "अनुश्री", en: "Anushree" }, roleLabel: { mr: "वधू", en: "Bride" }, parentName: { mr: "श्री. सुधीर व सौ. माधुरी कुलकर्णी", en: "Sudhir & Madhuri Kulkarni" }, parentKin: { mr: "यांची कन्या", en: "daughter of" } },
    { name: { mr: "सिद्धार्थ", en: "Siddharth" }, roleLabel: { mr: "वर", en: "Groom" }, parentName: { mr: "श्री. अजय व सौ. स्मिता देशपांडे", en: "Ajay & Smita Deshpande" }, parentKin: { mr: "यांचे चिरंजीव", en: "son of" } },
  ] });
  rev = await svc.saveEvents(creator.id, c.id, rev, {
    venues: [{ id: "new-venue1", kind: "VENUE", name: { mr: "स्वानंद मंगल कार्यालय", en: "Swanand Mangal Karyalay" }, address: { mr: "कर्वे रस्ता", en: "Karve Road" }, city: { mr: "पुणे", en: "Pune" }, precision: "EXACT" }],
    events: [
      { name: { mr: "हळद", en: "Haldi" }, packKey: "mr.haldi", date: "2027-02-12", startTime: "09:00", venueId: "new-venue1" },
      { name: { mr: "शुभविवाह", en: "Wedding" }, packKey: "mr.lagna", date: "2027-02-13", startTime: "11:35", venueId: "new-venue1" },
    ],
  });
  rev = await svc.saveWords(creator.id, c.id, rev, { intro: { mr: "आमच्या घरी शुभकार्य ठरले आहे. आपण सहकुटुंब उपस्थित राहून आशीर्वाद द्यावेत.", en: "With joy, we invite you and your family to bless the couple." } });
  await svc.saveDesign(creator.id, c.id, rev, { designKey: "akshar", palette: "paithani", voice: "classical" });
  const sub = await pub.submitForReview(creator.id, c.id, { accepted: true });
  const { slug } = await pub.approve({ type: "ADMIN", id: approver.id }, sub.invitationId, sub.versionId);
  console.log(`Published sample: /i/${slug}`);

  const d = await svc.createCelebration(creator.id, { type: "ENGAGEMENT", typeLabel: null, traditionPack: "mr-engagement@1", contentLocales: ["en"], primaryLocale: "en", numerals: "latin" });
  await svc.savePrincipals(creator.id, d.id, d.revision, { principals: [{ name: { en: "Aarav" } }, { name: { en: "Meera" } }] });
  console.log("Draft sample created.");
} else console.log("Synthetic creator already has celebrations; nothing added.");
console.log(`Sign in as ${creator.email} (or ${admin.email}); codes appear at /dev/outbox.`);
await db().$disconnect();
