-- Phase 2: Teacher Department Affiliation
-- Adds department column to teacher_profiles for faculty/department tracking
-- Compatible with PostgreSQL 16 and idempotent

ALTER TABLE teacher_profiles ADD COLUMN IF NOT EXISTS department VARCHAR(150) DEFAULT NULL;
CREATE INDEX IF NOT EXISTS idx_teacher_profiles_department ON teacher_profiles (department);

