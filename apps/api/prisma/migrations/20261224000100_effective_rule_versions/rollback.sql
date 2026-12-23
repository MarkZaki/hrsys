DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "RuleVersion") THEN
    RAISE EXCEPTION 'Rollback blocked: RuleVersion contains persisted history. Export/reconcile it before rollback.';
  END IF;
  IF EXISTS (SELECT 1 FROM "RuleChange" WHERE "effectiveFrom" IS NOT NULL) THEN
    RAISE EXCEPTION 'Rollback blocked: RuleChange contains effective dates. Export/reconcile them before rollback.';
  END IF;
END $$;

DROP TABLE "RuleVersion";
ALTER TABLE "RuleChange" DROP COLUMN "effectiveFrom";
