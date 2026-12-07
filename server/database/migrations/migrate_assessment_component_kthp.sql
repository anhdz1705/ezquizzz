-- ACAD-006: Add Thi KTHP (Final Exam QĐ 180) flag on assessment_components
-- Compatible with PostgreSQL 16; idempotent and safe to run multiple times.

ALTER TABLE assessment_components
    ADD COLUMN IF NOT EXISTS is_final_exam BOOLEAN NOT NULL DEFAULT FALSE;
