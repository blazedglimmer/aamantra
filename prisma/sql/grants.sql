-- Runtime role privileges (DATABASE-DESIGN §6, D49). Run as the migration role (table owner)
-- after every migration: `npm run db:migrate` does this. Idempotent.
-- aamantra_app never owns a table, so it cannot disable triggers, and it has no TRUNCATE or DDL.
GRANT USAGE ON SCHEMA public TO aamantra_app;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM aamantra_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO aamantra_app;
-- Immutable versions: no UPDATE (DELETE only from pruning and purge code paths).
REVOKE UPDATE ON "InvitationVersion" FROM aamantra_app;
-- Slug tombstones: never deleted.
REVOKE DELETE ON "Slug" FROM aamantra_app;
-- Audit log: append-only for the application.
REVOKE UPDATE, DELETE ON "AuditLog" FROM aamantra_app;
-- Migration bookkeeping is not the application's business.
REVOKE ALL ON "_prisma_migrations" FROM aamantra_app;
