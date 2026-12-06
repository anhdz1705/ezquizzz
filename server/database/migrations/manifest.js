/**
 * Ordered migration manifest.
 *
 * The .sql files in this directory have no numeric prefixes, so THIS FILE is
 * the single source of truth for execution order. Order was derived from git
 * first-add history plus the dependency chain between files:
 *
 *   - quiz_community_contributions needs quizzes.quiz_type   (quiz_access_portal)
 *   - community_quiz_rewards needs community_reviewed_by     (quiz_community_contributions)
 *     and ai_credit_balances                                 (teacher_subscription_ai_credits)
 *   - community_quiz_reviews_versions needs
 *     community_reward_granted_at                            (community_quiz_rewards)
 *   - subscription_entitlements + zalopay_subscription_payment
 *     need subscription_plans                                (teacher_subscription_ai_credits)
 *
 * `inSchemaSnapshot: true` means the migration's effects are already folded
 * into database/schema/database_schema.sql. On a database freshly created from
 * that schema, `db-migrate up --baseline-from-schema` records those entries as
 * "baselined" without executing them, and executes only the remaining ones.
 *
 * Rules for adding a NEW migration:
 *   1. Append the entry at the END of this list with inSchemaSnapshot: false.
 *   2. The SQL must run through mysql2 (multipleStatements): no DELIMITER /
 *      stored-procedure blocks — the runner refuses them.
 *   3. Target engine is MySQL 8 (see docs/adr/ADR-0002-db-engine-migrations.md):
 *      no MariaDB-only syntax such as `ADD COLUMN IF NOT EXISTS`. Guard with
 *      information_schema checks or plain idempotent statements instead.
 *   4. Never edit an already-applied migration file (checksum drift is reported
 *      by `db-migrate status`); write a new migration instead.
 */
const path = require('node:path');

const MIGRATIONS_DIRECTORY = __dirname;

const MIGRATIONS = [
    { name: 'migrate_category_scope.sql', inSchemaSnapshot: true },
    { name: 'migrate_quiz_security.sql', inSchemaSnapshot: true },
    { name: 'migrate_anticheat_report.sql', inSchemaSnapshot: true },
    { name: 'migrate_ai_question_generator.sql', inSchemaSnapshot: true },
    { name: 'migrate_quiz_access_portal.sql', inSchemaSnapshot: true },
    { name: 'migrate_quiz_result_visibility.sql', inSchemaSnapshot: true },
    { name: 'migrate_teacher_subscription_ai_credits.sql', inSchemaSnapshot: false },
    { name: 'migrate_zalopay_subscription_payment.sql', inSchemaSnapshot: false },
    { name: 'migrate_google_auth_passwords.sql', inSchemaSnapshot: true },
    { name: 'migrate_auth_sessions.sql', inSchemaSnapshot: true },
    { name: 'migrate_quiz_community_contributions.sql', inSchemaSnapshot: true },
    { name: 'migrate_community_quiz_rewards.sql', inSchemaSnapshot: true },
    { name: 'migrate_subscription_entitlements.sql', inSchemaSnapshot: false },
    { name: 'migrate_community_quiz_reviews_versions.sql', inSchemaSnapshot: true },
    { name: 'migrate_attempt_answer_snapshots.sql', inSchemaSnapshot: true },
    { name: 'migrate_persist_attempt_shuffle_order.sql', inSchemaSnapshot: true },
    { name: 'migrate_quiz_attempt_immutable_snapshot.sql', inSchemaSnapshot: true },
    { name: 'migrate_attempt_state_machine.sql', inSchemaSnapshot: true },
    { name: 'migrate_remove_teacher_verification_institution.sql', inSchemaSnapshot: true },
    { name: 'migrate_hash_password_reset_token.sql', inSchemaSnapshot: false },
    { name: 'migrate_exam_anticheat_enforcement.sql', inSchemaSnapshot: false },
    { name: 'migrate_data_lifecycle_integrity.sql', inSchemaSnapshot: false },
    { name: 'migrate_ops_maintenance_indexes.sql', inSchemaSnapshot: false },
    { name: 'migrate_feat_platform_capabilities.sql', inSchemaSnapshot: false },
    { name: 'migrate_clo_outcomes.sql', inSchemaSnapshot: false },
    { name: 'migrate_academic_classes.sql', inSchemaSnapshot: false },
    { name: 'migrate_quiz_academic_targeting.sql', inSchemaSnapshot: false },
    { name: 'migrate_remove_saas_and_academic_schema_v2.sql', inSchemaSnapshot: false },
    { name: 'migrate_teacher_department.sql', inSchemaSnapshot: false },
    { name: 'migrate_university_exam_workflow_v3.sql', inSchemaSnapshot: false },
    { name: 'migrate_schema_cleanup_and_indexes_v4.sql', inSchemaSnapshot: false },
    { name: 'migrate_clo_question_quotas.sql', inSchemaSnapshot: false },
    { name: 'migrate_assessment_component_kthp.sql', inSchemaSnapshot: false },
    { name: 'migrate_multicriteria_rubric_and_class_ban.sql', inSchemaSnapshot: false },
];

module.exports = {
    MIGRATIONS,
    MIGRATIONS_DIRECTORY,
    resolveMigrationPath(name) {
        return path.join(MIGRATIONS_DIRECTORY, name);
    },
};
