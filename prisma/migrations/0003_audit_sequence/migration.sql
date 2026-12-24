-- 0003_audit_sequence (24 Dec 2026, F-4): every audit entry gets a number. Changes to one celebration are
-- made under its row lock, so the numbers give their true order, whatever the servers' clocks say. A number
-- missing from a log export shows that a line was lost, so a restore replay cannot overlook it.
-- Existing rows are numbered in the order they are stored (the table is append-only).
ALTER TABLE "AuditLog" ADD COLUMN "seq" SERIAL NOT NULL;
CREATE INDEX "AuditLog_seq_idx" ON "AuditLog"("seq");
