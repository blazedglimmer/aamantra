-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Locale" AS ENUM ('en', 'mr', 'hi', 'gu');

-- CreateEnum
CREATE TYPE "CelebrationType" AS ENUM ('WEDDING', 'ENGAGEMENT', 'CUSTOM');

-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('OWNER', 'EDITOR', 'VIEWER');

-- CreateEnum
CREATE TYPE "VenueKind" AS ENUM ('VENUE', 'HOME', 'ONLINE', 'OTHER');

-- CreateEnum
CREATE TYPE "VenuePrecision" AS ENUM ('EXACT', 'AREA', 'CITY', 'HIDDEN');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'TAKEN_DOWN');

-- CreateEnum
CREATE TYPE "SlugStatus" AS ENUM ('ACTIVE', 'REDIRECT', 'RETIRED');

-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('IMAGE', 'VIDEO');

-- CreateEnum
CREATE TYPE "MediaStatus" AS ENUM ('UPLOADING', 'UPLOADED', 'READY', 'FAILED', 'REJECTED', 'HELD');

-- CreateEnum
CREATE TYPE "ReviewState" AS ENUM ('NONE', 'PENDING', 'REJECTED');

-- CreateEnum
CREATE TYPE "ExportKind" AS ENUM ('PDF_A5', 'PDF_A4', 'PNG_STORY', 'PNG_PORTRAIT', 'OG');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('PENDING', 'RENDERING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "ConsentPurpose" AS ENUM ('TERMS', 'PRIVACY_NOTICE', 'AGE_ATTESTATION', 'PUBLISH_ATTESTATION', 'MARKETING_EMAIL');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'ACTIONED', 'DISMISSED');

-- CreateTable
CREATE TABLE "Celebration" (
    "id" UUID NOT NULL,
    "type" "CelebrationType" NOT NULL,
    "typeLabel" JSONB,
    "traditionPack" TEXT NOT NULL,
    "contentLocales" "Locale"[],
    "primaryLocale" "Locale" NOT NULL,
    "designKey" TEXT,
    "designOptions" JSONB NOT NULL DEFAULT '{}',
    "content" JSONB NOT NULL DEFAULT '{}',
    "revision" INTEGER NOT NULL DEFAULT 0,
    "policyVersion" INTEGER NOT NULL,
    "clientDraftId" UUID,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "legalHoldUntil" TIMESTAMP(3),

    CONSTRAINT "Celebration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" UUID NOT NULL,
    "celebrationId" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "MemberRole" NOT NULL DEFAULT 'OWNER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FamilyGroup" (
    "id" UUID NOT NULL,
    "celebrationId" UUID NOT NULL,
    "label" JSONB NOT NULL,
    "sortKey" INTEGER NOT NULL,

    CONSTRAINT "FamilyGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Person" (
    "id" UUID NOT NULL,
    "celebrationId" UUID NOT NULL,
    "name" JSONB NOT NULL,
    "honorific" JSONB,
    "roleLabel" JSONB,
    "principalOrder" INTEGER,
    "kinLabel" JSONB,
    "groupId" UUID,
    "relativeOfId" UUID,
    "partnerId" UUID,
    "photoId" UUID,
    "isMemorial" BOOLEAN NOT NULL DEFAULT false,
    "withFamily" BOOLEAN NOT NULL DEFAULT false,
    "sortKey" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Venue" (
    "id" UUID NOT NULL,
    "celebrationId" UUID NOT NULL,
    "kind" "VenueKind" NOT NULL,
    "name" JSONB NOT NULL,
    "address" JSONB,
    "city" JSONB,
    "mapsUrl" TEXT,
    "precision" "VenuePrecision" NOT NULL,
    "note" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Venue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" UUID NOT NULL,
    "celebrationId" UUID NOT NULL,
    "name" JSONB NOT NULL,
    "packKey" TEXT,
    "date" DATE,
    "startTime" TIME(0),
    "endTime" TIME(0),
    "timePhrase" JSONB,
    "traditionalDate" JSONB,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "venueId" UUID,
    "note" JSONB,
    "sortKey" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" UUID NOT NULL,
    "celebrationId" UUID NOT NULL,
    "kind" "MediaKind" NOT NULL DEFAULT 'IMAGE',
    "status" "MediaStatus" NOT NULL DEFAULT 'UPLOADING',
    "uploadKey" TEXT,
    "masterKey" TEXT,
    "variants" JSONB,
    "publicVariants" JSONB,
    "width" INTEGER,
    "height" INTEGER,
    "bytes" INTEGER,
    "sha256" TEXT,
    "blurhash" TEXT,
    "focalPoint" JSONB,
    "alt" JSONB,
    "galleryOrder" INTEGER,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "failureCode" TEXT,
    "removedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "id" UUID NOT NULL,
    "celebrationId" UUID NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'DRAFT',
    "liveVersionId" UUID,
    "firstPublishedAt" TIMESTAMP(3),
    "availableUntil" TIMESTAMP(3),
    "keepsakeAt" TIMESTAMP(3),
    "reviewTokenVersion" INTEGER NOT NULL DEFAULT 1,
    "ogStatus" "JobStatus",
    "takenDownAt" TIMESTAMP(3),
    "takedownReason" TEXT,
    "pendingVersionId" UUID,
    "reviewState" "ReviewState" NOT NULL DEFAULT 'NONE',
    "reviewReason" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvitationVersion" (
    "id" UUID NOT NULL,
    "invitationId" UUID NOT NULL,
    "versionNo" INTEGER NOT NULL,
    "idocSchema" INTEGER NOT NULL,
    "idoc" JSONB NOT NULL,
    "designKey" TEXT NOT NULL,
    "rendererVersion" TEXT NOT NULL,
    "mediaAssetIds" UUID[],
    "publishedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InvitationVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Slug" (
    "id" UUID NOT NULL,
    "slug" TEXT,
    "slugHash" TEXT NOT NULL,
    "invitationId" UUID,
    "status" "SlugStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retiredAt" TIMESTAMP(3),

    CONSTRAINT "Slug_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExportArtifact" (
    "id" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "kind" "ExportKind" NOT NULL,
    "locale" "Locale" NOT NULL,
    "rendererVersion" TEXT NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'PENDING',
    "storageKey" TEXT,
    "bytes" INTEGER,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExportArtifact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorType" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "meta" JSONB,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AbuseReport" (
    "id" UUID NOT NULL,
    "invitationId" UUID,
    "slugHash" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "details" TEXT,
    "reporterEmail" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,

    CONSTRAINT "AbuseReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsentRecord" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "purpose" "ConsentPurpose" NOT NULL,
    "noticeVersion" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "celebrationId" UUID,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyInvitationStats" (
    "invitationId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "shares" INTEGER NOT NULL DEFAULT 0,
    "downloads" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DailyInvitationStats_pkey" PRIMARY KEY ("invitationId","day")
);

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "name" TEXT NOT NULL,
    "image" TEXT,
    "twoFactorEnabled" BOOLEAN DEFAULT false,
    "deletionRequestedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "twoFactor" (
    "id" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "backupCodes" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "verified" BOOLEAN DEFAULT true,
    "failedVerificationCount" INTEGER DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),

    CONSTRAINT "twoFactor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Celebration_clientDraftId_key" ON "Celebration"("clientDraftId");

-- CreateIndex
CREATE INDEX "Membership_userId_idx" ON "Membership"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_celebrationId_userId_key" ON "Membership"("celebrationId", "userId");

-- CreateIndex
CREATE INDEX "FamilyGroup_celebrationId_sortKey_idx" ON "FamilyGroup"("celebrationId", "sortKey");

-- CreateIndex
CREATE UNIQUE INDEX "Person_partnerId_key" ON "Person"("partnerId");

-- CreateIndex
CREATE INDEX "Person_celebrationId_sortKey_idx" ON "Person"("celebrationId", "sortKey");

-- CreateIndex
CREATE INDEX "Person_groupId_idx" ON "Person"("groupId");

-- CreateIndex
CREATE INDEX "Person_relativeOfId_idx" ON "Person"("relativeOfId");

-- CreateIndex
CREATE INDEX "Person_photoId_idx" ON "Person"("photoId");

-- CreateIndex
CREATE INDEX "Venue_celebrationId_idx" ON "Venue"("celebrationId");

-- CreateIndex
CREATE INDEX "Event_celebrationId_date_idx" ON "Event"("celebrationId", "date");

-- CreateIndex
CREATE INDEX "Event_venueId_idx" ON "Event"("venueId");

-- CreateIndex
CREATE INDEX "MediaAsset_celebrationId_status_idx" ON "MediaAsset"("celebrationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_celebrationId_key" ON "Invitation"("celebrationId");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_liveVersionId_key" ON "Invitation"("liveVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_pendingVersionId_key" ON "Invitation"("pendingVersionId");

-- CreateIndex
CREATE INDEX "Invitation_status_keepsakeAt_idx" ON "Invitation"("status", "keepsakeAt");

-- CreateIndex
CREATE INDEX "Invitation_status_availableUntil_idx" ON "Invitation"("status", "availableUntil");

-- CreateIndex
CREATE INDEX "Invitation_reviewState_updatedAt_idx" ON "Invitation"("reviewState", "updatedAt");

-- CreateIndex
CREATE INDEX "InvitationVersion_mediaAssetIds_idx" ON "InvitationVersion" USING GIN ("mediaAssetIds");

-- CreateIndex
CREATE UNIQUE INDEX "InvitationVersion_invitationId_versionNo_key" ON "InvitationVersion"("invitationId", "versionNo");

-- CreateIndex
CREATE UNIQUE INDEX "Slug_slug_key" ON "Slug"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Slug_slugHash_key" ON "Slug"("slugHash");

-- CreateIndex
CREATE INDEX "Slug_invitationId_idx" ON "Slug"("invitationId");

-- CreateIndex
CREATE INDEX "ExportArtifact_status_updatedAt_idx" ON "ExportArtifact"("status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExportArtifact_versionId_kind_locale_rendererVersion_key" ON "ExportArtifact"("versionId", "kind", "locale", "rendererVersion");

-- CreateIndex
CREATE INDEX "AuditLog_targetType_targetId_at_idx" ON "AuditLog"("targetType", "targetId", "at");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_at_idx" ON "AuditLog"("actorId", "at");

-- CreateIndex
CREATE INDEX "AuditLog_at_idx" ON "AuditLog"("at");

-- CreateIndex
CREATE INDEX "AbuseReport_status_createdAt_idx" ON "AbuseReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AbuseReport_invitationId_idx" ON "AbuseReport"("invitationId");

-- CreateIndex
CREATE INDEX "ConsentRecord_userId_purpose_at_idx" ON "ConsentRecord"("userId", "purpose", "at");

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE INDEX "twoFactor_userId_idx" ON "twoFactor"("userId");

-- CreateIndex
CREATE INDEX "twoFactor_secret_idx" ON "twoFactor"("secret");

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_celebrationId_fkey" FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FamilyGroup" ADD CONSTRAINT "FamilyGroup_celebrationId_fkey" FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_celebrationId_fkey" FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "FamilyGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_relativeOfId_fkey" FOREIGN KEY ("relativeOfId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venue" ADD CONSTRAINT "Venue_celebrationId_fkey" FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_celebrationId_fkey" FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_celebrationId_fkey" FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_celebrationId_fkey" FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_liveVersionId_fkey" FOREIGN KEY ("liveVersionId") REFERENCES "InvitationVersion"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_pendingVersionId_fkey" FOREIGN KEY ("pendingVersionId") REFERENCES "InvitationVersion"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvitationVersion" ADD CONSTRAINT "InvitationVersion_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "Invitation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Slug" ADD CONSTRAINT "Slug_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "Invitation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExportArtifact" ADD CONSTRAINT "ExportArtifact_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "InvitationVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbuseReport" ADD CONSTRAINT "AbuseReport_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "Invitation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyInvitationStats" ADD CONSTRAINT "DailyInvitationStats_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "Invitation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "twoFactor" ADD CONSTRAINT "twoFactor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- =====================================================================================
-- Objects Prisma's schema cannot express (DATABASE-DESIGN §6). Hand-written; reviewed.
-- =====================================================================================

-- CHECK constraints ----------------------------------------------------------------------
ALTER TABLE "Celebration" ADD CONSTRAINT "celebration_locales_nonempty" CHECK (cardinality("contentLocales") >= 1);
ALTER TABLE "Celebration" ADD CONSTRAINT "celebration_primary_in_locales" CHECK ("primaryLocale" = ANY("contentLocales"));
ALTER TABLE "Celebration" ADD CONSTRAINT "celebration_revision_nonneg" CHECK ("revision" >= 0);
ALTER TABLE "Person" ADD CONSTRAINT "person_principal_order_pos" CHECK ("principalOrder" IS NULL OR "principalOrder" > 0);
ALTER TABLE "Person" ADD CONSTRAINT "person_partner_not_self" CHECK ("partnerId" IS NULL OR "partnerId" <> "id");
ALTER TABLE "Person" ADD CONSTRAINT "person_relative_not_self" CHECK ("relativeOfId" IS NULL OR "relativeOfId" <> "id");
ALTER TABLE "Invitation" ADD CONSTRAINT "invitation_published_needs_live" CHECK ("status" <> 'PUBLISHED' OR "liveVersionId" IS NOT NULL);
ALTER TABLE "Invitation" ADD CONSTRAINT "invitation_review_pending_iff_version" CHECK (("reviewState" = 'PENDING') = ("pendingVersionId" IS NOT NULL));
ALTER TABLE "Invitation" ADD CONSTRAINT "invitation_pending_not_live" CHECK ("pendingVersionId" IS DISTINCT FROM "liveVersionId" OR "pendingVersionId" IS NULL);
ALTER TABLE "InvitationVersion" ADD CONSTRAINT "version_no_pos" CHECK ("versionNo" > 0);
ALTER TABLE "Slug" ADD CONSTRAINT "slug_retired_iff_unlinked" CHECK (("status" = 'RETIRED') = ("slug" IS NULL AND "invitationId" IS NULL));
ALTER TABLE "MediaAsset" ADD CONSTRAINT "media_ready_needs_variants" CHECK ("status" <> 'READY' OR "variants" IS NOT NULL);
ALTER TABLE "ExportArtifact" ADD CONSTRAINT "export_ready_needs_key" CHECK ("status" <> 'READY' OR "storageKey" IS NOT NULL);
ALTER TABLE "DailyInvitationStats" ADD CONSTRAINT "stats_nonneg" CHECK ("views" >= 0 AND "sessions" >= 0 AND "shares" >= 0 AND "downloads" >= 0);

-- Partial unique and partial indexes (kept in SQL: Prisma 7 needs a preview feature, S8) ----
CREATE UNIQUE INDEX "slug_one_active_per_invitation" ON "Slug" ("invitationId") WHERE "status" = 'ACTIVE';
CREATE UNIQUE INDEX "media_one_cover" ON "MediaAsset" ("celebrationId") WHERE "isCover" AND "removedAt" IS NULL;
CREATE INDEX "media_uploaded_sweep" ON "MediaAsset" ("updatedAt") WHERE "status" = 'UPLOADED';
CREATE INDEX "media_cleanup" ON "MediaAsset" ("updatedAt") WHERE "status" IN ('UPLOADING', 'FAILED', 'REJECTED');
CREATE INDEX "media_removed" ON "MediaAsset" ("removedAt") WHERE "removedAt" IS NOT NULL;
CREATE INDEX "export_expiry" ON "ExportArtifact" ("expiresAt") WHERE "expiresAt" IS NOT NULL;
CREATE INDEX "celebration_deleted" ON "Celebration" ("deletedAt") WHERE "deletedAt" IS NOT NULL;

-- Trigger: InvitationVersion is immutable (DELETE allowed for pruning and purge) ---------------
CREATE FUNCTION aamantra_version_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'InvitationVersion rows are immutable' USING ERRCODE = 'check_violation';
END $$;
CREATE TRIGGER invitation_version_immutable BEFORE UPDATE ON "InvitationVersion"
  FOR EACH ROW EXECUTE FUNCTION aamantra_version_immutable();

-- Trigger: every referenced media asset is a READY asset of the same celebration --------------
CREATE FUNCTION aamantra_version_media_valid() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE cel uuid; bad int;
BEGIN
  SELECT "celebrationId" INTO cel FROM "Invitation" WHERE id = NEW."invitationId";
  SELECT count(*) INTO bad FROM unnest(NEW."mediaAssetIds") AS a(id)
    WHERE NOT EXISTS (SELECT 1 FROM "MediaAsset" m WHERE m.id = a.id AND m."celebrationId" = cel AND m.status = 'READY');
  IF bad > 0 THEN
    RAISE EXCEPTION 'InvitationVersion references % media asset(s) that are not READY assets of this celebration', bad USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER invitation_version_media_valid BEFORE INSERT ON "InvitationVersion"
  FOR EACH ROW EXECUTE FUNCTION aamantra_version_media_valid();

-- Trigger: Person references stay inside the celebration; partner links do not chain ----------
CREATE FUNCTION aamantra_person_refs() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."groupId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "FamilyGroup" g WHERE g.id = NEW."groupId" AND g."celebrationId" = NEW."celebrationId") THEN
    RAISE EXCEPTION 'Person.groupId must belong to the same celebration' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."relativeOfId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Person" p WHERE p.id = NEW."relativeOfId" AND p."celebrationId" = NEW."celebrationId") THEN
    RAISE EXCEPTION 'Person.relativeOfId must belong to the same celebration' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."photoId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "MediaAsset" m WHERE m.id = NEW."photoId" AND m."celebrationId" = NEW."celebrationId") THEN
    RAISE EXCEPTION 'Person.photoId must belong to the same celebration' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."partnerId" IS NOT NULL AND (TG_OP = 'INSERT' OR NEW."partnerId" IS DISTINCT FROM OLD."partnerId") THEN
    IF NOT EXISTS (SELECT 1 FROM "Person" p WHERE p.id = NEW."partnerId" AND p."celebrationId" = NEW."celebrationId") THEN
      RAISE EXCEPTION 'Person.partnerId must belong to the same celebration' USING ERRCODE = 'check_violation';
    END IF;
    IF EXISTS (SELECT 1 FROM "Person" p WHERE p.id = NEW."partnerId" AND p."partnerId" IS NOT NULL) THEN
      RAISE EXCEPTION 'Partner links are stored in one direction; the target already has a partner' USING ERRCODE = 'check_violation';
    END IF;
    IF EXISTS (SELECT 1 FROM "Person" p WHERE p."partnerId" = NEW.id) THEN
      RAISE EXCEPTION 'Partner links are stored in one direction; this person is already a partner target' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER person_refs_same_celebration BEFORE INSERT OR UPDATE OF "groupId", "partnerId", "relativeOfId", "photoId" ON "Person"
  FOR EACH ROW EXECUTE FUNCTION aamantra_person_refs();

-- Trigger: Event.venueId stays inside the celebration --------------------------------------
CREATE FUNCTION aamantra_event_venue() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."venueId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Venue" v WHERE v.id = NEW."venueId" AND v."celebrationId" = NEW."celebrationId") THEN
    RAISE EXCEPTION 'Event.venueId must belong to the same celebration' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER event_venue_same_celebration BEFORE INSERT OR UPDATE OF "venueId" ON "Event"
  FOR EACH ROW EXECUTE FUNCTION aamantra_event_venue();

-- Trigger: live and pending versions belong to this invitation ------------------------------
CREATE FUNCTION aamantra_invitation_versions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."liveVersionId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "InvitationVersion" v WHERE v.id = NEW."liveVersionId" AND v."invitationId" = NEW.id) THEN
    RAISE EXCEPTION 'liveVersionId must be a version of this invitation' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."pendingVersionId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "InvitationVersion" v WHERE v.id = NEW."pendingVersionId" AND v."invitationId" = NEW.id) THEN
    RAISE EXCEPTION 'pendingVersionId must be a version of this invitation' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER invitation_live_version_belongs BEFORE INSERT OR UPDATE OF "liveVersionId", "pendingVersionId" ON "Invitation"
  FOR EACH ROW EXECUTE FUNCTION aamantra_invitation_versions();

-- Trigger: slugs are tombstones; never deleted, RETIRED is final -----------------------------
CREATE FUNCTION aamantra_slug_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Slug rows are never deleted' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status = 'RETIRED' THEN
    RAISE EXCEPTION 'A RETIRED slug is final' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."slugHash" IS DISTINCT FROM OLD."slugHash" THEN
    RAISE EXCEPTION 'slugHash is permanent' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER slug_tombstone_guard BEFORE UPDATE OR DELETE ON "Slug"
  FOR EACH ROW EXECUTE FUNCTION aamantra_slug_guard();

-- Trigger: no TRUNCATE on versions, slugs and the audit log (row triggers do not fire on it) --
CREATE FUNCTION aamantra_no_truncate() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'TRUNCATE is not allowed on %', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END $$;
CREATE TRIGGER invitation_version_no_truncate BEFORE TRUNCATE ON "InvitationVersion" FOR EACH STATEMENT EXECUTE FUNCTION aamantra_no_truncate();
CREATE TRIGGER slug_no_truncate BEFORE TRUNCATE ON "Slug" FOR EACH STATEMENT EXECUTE FUNCTION aamantra_no_truncate();
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON "AuditLog" FOR EACH STATEMENT EXECUTE FUNCTION aamantra_no_truncate();
