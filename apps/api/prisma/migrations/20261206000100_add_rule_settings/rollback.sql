-- Rollback only when you intend to discard rule configuration and its history.
DROP TABLE IF EXISTS "RuleChange";
DROP TABLE IF EXISTS "EmployeeRuleOverride";
DROP TABLE IF EXISTS "RuleSettings";
