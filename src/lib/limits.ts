// Policy limits, stamped with policyVersion (D16). Later policies may only be more generous for
// existing celebrations. Read through this one module (MVP-SCOPE §3).
export const POLICY_VERSION = 1;

export const LIMITS = {
  photosPerCelebration: 30,
  uploadMaxBytes: 15 * 1024 * 1024,
  uploadMaxSide: 12_000,
  uploadMaxPixels: 40_000_000,
  masterMaxSide: 3600,
  variantWidths: [480, 960, 1600] as const,
  uploadsPerUserPerHour: 60,
  rendersPerUserPerHour: 40,
  exportTimeoutMs: 15_000,
  exportMaxAttempts: 3,
  downloadExportTtlDays: 90,
  supersededOgTtlDays: 90,
  // Public photo copies and preview images: browsers and CDNs may keep a withdrawn file this long.
  publicMediaMaxAgeSec: 3600,
  versionsRetained: 10,
  versionPruneAgeDays: 30,
  restoreWindowDays: 30,
  legalHoldDays: 180,
  availabilityYearsAfterLastEvent: 3,
  keepsakeDaysAfterLastEvent: 90,
  reviewLinkDays: 30,
  celebrationsPerUser: 20,
  reportsPerIpPerHour: 10,
  // Text-field caps (characters) for LocalizedText values.
  text: { short: 120, name: 120, label: 80, line: 240, paragraph: 1200 },
  peoplePerCelebration: 200,
  groupsPerCelebration: 20,
  eventsPerCelebration: 20,
  venuesPerCelebration: 20,
  rejectedMediaPurgeDays: 7,
  rawUploadStaleMinutes: 60,
  uploadedSweepMinutes: 10,
} as const;
