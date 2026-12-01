-- ACAD-005: CLO Question Bank Quotas per Difficulty (Easy / Medium / Hard) & CLO Bloom Inheritance
-- Compatible with PostgreSQL 16; idempotent and safe to run multiple times.

-- 1. ADD QUESTION QUOTA COLUMNS TO COURSE_CLOS
ALTER TABLE course_clos ADD COLUMN IF NOT EXISTS quota_easy INTEGER NOT NULL DEFAULT 0;
ALTER TABLE course_clos ADD COLUMN IF NOT EXISTS quota_medium INTEGER NOT NULL DEFAULT 0;
ALTER TABLE course_clos ADD COLUMN IF NOT EXISTS quota_hard INTEGER NOT NULL DEFAULT 0;

-- 2. SYNCHRONIZE QUESTIONS.BLOOM_LEVEL WITH THEIR ASSIGNED CLO'S BLOOM_LEVEL
UPDATE questions q
SET bloom_level = cc.bloom_level
FROM question_clos qc
JOIN course_clos cc ON cc.id = qc.clo_id
WHERE qc.question_id = q.id
  AND cc.bloom_level IS NOT NULL
  AND (q.bloom_level IS NULL OR q.bloom_level != cc.bloom_level);
