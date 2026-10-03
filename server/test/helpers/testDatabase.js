const fs = require('node:fs/promises');
const path = require('node:path');
const { Client, Pool, types } = require('pg');
const dotenv = require('dotenv');
const { preparePostgresQuery, formatPostgresResult } = require('../../src/infrastructure/database/sqlConverter');
const { MIGRATIONS } = require('../../database/migrations/manifest');

// Parse BIGINT (oid 20) as Number for backward compatibility with mysql2
types.setTypeParser(20, (val) => (val === null ? null : parseInt(val, 10)));
// Parse NUMERIC/DECIMAL (oid 1700) as Float if valid
types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));

const SERVER_ROOT = path.resolve(__dirname, '..', '..');
const POSTGRES_SCHEMA_PATH = path.join(SERVER_ROOT, 'database', 'schema', 'database_schema_postgres.sql');

dotenv.config({ path: path.join(SERVER_ROOT, '.env') });

function requireSafeTestDatabaseName(value) {
    const database = String(value || '').trim();
    if (!/^[a-zA-Z0-9_]+$/.test(database) || !database.toLowerCase().endsWith('_test')) {
        throw new Error('TEST_DB_NAME must contain only letters, numbers, underscores and end with "_test".');
    }

    const developmentDatabase = String(
        process.env.DEVELOPMENT_DB_NAME ?? process.env.DB_NAME ?? ''
    ).trim().toLowerCase();
    if (developmentDatabase && database.toLowerCase() === developmentDatabase) {
        throw new Error('Refusing to run integration tests against DB_NAME (development database).');
    }

    return database;
}

function getTestDatabaseConfig() {
    const database = requireSafeTestDatabaseName(process.env.TEST_DB_NAME || 'ezquizz_test');
    const port = Number(process.env.TEST_DB_PORT || process.env.DB_PORT || 5432);
    if (!Number.isInteger(port) || port <= 0) {
        throw new Error('TEST_DB_PORT must be a valid TCP port.');
    }

    return {
        host: process.env.TEST_DB_HOST || process.env.DB_HOST || '127.0.0.1',
        port,
        user: process.env.TEST_DB_USER || process.env.DB_USER || 'postgres',
        password: process.env.TEST_DB_PASSWORD ?? process.env.DB_PASSWORD ?? '',
        database,
    };
}

async function createTestDatabase(config = getTestDatabaseConfig()) {
    const adminClient = new Client({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: 'postgres',
    });

    await adminClient.connect();
    try {
        await adminClient.query(`DROP DATABASE IF EXISTS "${config.database}" WITH (FORCE);`);
        await adminClient.query(`CREATE DATABASE "${config.database}";`);
    } finally {
        await adminClient.end();
    }

    const schemaClient = new Client({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
    });

    await schemaClient.connect();
    try {
        const schemaSql = await fs.readFile(POSTGRES_SCHEMA_PATH, 'utf8');
        await schemaClient.query(schemaSql);

        for (const entry of MIGRATIONS) {
            const status = entry.inSchemaSnapshot ? 'baselined' : 'applied';
            await schemaClient.query(
                `INSERT INTO schema_migrations (name, checksum, status, execution_ms)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT (name) DO NOTHING`,
                [entry.name, 'manifest_checksum', status, 1]
            );
        }
    } finally {
        await schemaClient.end();
    }
}

async function dropTestDatabase(config = getTestDatabaseConfig()) {
    const adminClient = new Client({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: 'postgres',
    });

    await adminClient.connect();
    try {
        await adminClient.query(`DROP DATABASE IF EXISTS "${config.database}" WITH (FORCE);`);
    } finally {
        await adminClient.end();
    }
}

function createTestPool(config = getTestDatabaseConfig()) {
    const rawPool = new Pool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        max: 8,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
        options: '-c timezone=UTC',
    });

    function wrapClient(rawClient) {
        return {
            rawClient,
            async query(sql, params) {
                const { sql: preparedSql, params: preparedParams, aliasMap } = preparePostgresQuery(sql, params);
                const result = await rawClient.query(preparedSql, preparedParams);
                return formatPostgresResult(result, aliasMap);
            },
            async beginTransaction() {
                await rawClient.query('BEGIN');
            },
            async commit() {
                await rawClient.query('COMMIT');
            },
            async rollback() {
                await rawClient.query('ROLLBACK');
            },
            release(destroy) {
                return rawClient.release(destroy);
            },
        };
    }

    const testPool = {
        rawPool,
        async query(sql, params) {
            const { sql: preparedSql, params: preparedParams, aliasMap } = preparePostgresQuery(sql, params);
            const result = await rawPool.query(preparedSql, preparedParams);
            return formatPostgresResult(result, aliasMap);
        },
        async getConnection() {
            const rawClient = await rawPool.connect();
            return wrapClient(rawClient);
        },
        on(event, listener) {
            rawPool.on(event, listener);
            return testPool;
        },
        end() {
            return rawPool.end();
        },
    };

    return testPool;
}

async function runDatabaseMigration(filename, config = getTestDatabaseConfig()) {
    const safeFilename = path.basename(String(filename || ''));
    if (safeFilename !== filename || !safeFilename.endsWith('.sql')) {
        throw new Error('Migration filename must be a SQL file in server/database/migrations.');
    }

    const client = new Client({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
    });

    await client.connect();
    try {
        if (safeFilename === 'migrate_remove_teacher_verification_institution.sql') {
            await client.query(`
                DROP TABLE IF EXISTS teacher_requests CASCADE;
                DROP TABLE IF EXISTS teacher_email_verifications CASCADE;
                DROP TABLE IF EXISTS institution_domains CASCADE;
                DROP TABLE IF EXISTS education_institutions CASCADE;
                ALTER TABLE teacher_profiles
                    DROP COLUMN IF EXISTS institution,
                    DROP COLUMN IF EXISTS department,
                    DROP COLUMN IF EXISTS title,
                    DROP COLUMN IF EXISTS employee_id,
                    DROP COLUMN IF EXISTS specialization;
                DELETE FROM notifications WHERE link LIKE '/admin/dashboard?tab=requests%';
                DELETE FROM activity_logs WHERE action = 'teacher_request_approved';
            `);
        } else if (safeFilename === 'migrate_quiz_attempt_immutable_snapshot.sql') {
            await client.query(`
                INSERT INTO attempt_config_snapshots (
                    attempt_id, quiz_title, quiz_type, access_type, community_status,
                    duration_minutes, passing_score, show_result_after, show_explanation,
                    close_at, shuffle_questions, shuffle_options, scoring_policy,
                    anti_cheat_enabled, max_tab_switches, fullscreen_mode, owner_user_id,
                    snapshot_source, created_at
                )
                SELECT
                    a.id, q.title, COALESCE(q.quiz_type, 'exam'), COALESCE(q.access_type, 'private'), COALESCE(q.community_status, 'none'),
                    COALESCE(q.duration, 0), COALESCE(q.passing_score, 60),
                    COALESCE(qs.show_result_after, 'immediately'),
                    COALESCE(qs.show_explanation, TRUE),
                    qs.close_at,
                    COALESCE(qs.shuffle_questions, FALSE),
                    COALESCE(qs.shuffle_options, FALSE),
                    COALESCE(qs.scoring_policy, 'equal_weight_percent'),
                    COALESCE(qs.anti_cheat_enabled, FALSE),
                    COALESCE(qs.max_tab_switches, 5),
                    COALESCE(qs.fullscreen_mode, FALSE),
                    q.created_by,
                    'legacy_current_backfill',
                    a.started_at
                FROM quiz_attempts a
                JOIN quizzes q ON q.id = a.quiz_id
                LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
                WHERE NOT EXISTS (
                    SELECT 1 FROM attempt_config_snapshots acs WHERE acs.attempt_id = a.id
                )
                ON CONFLICT (attempt_id) DO NOTHING;

                INSERT INTO attempt_question_snapshots (
                    attempt_id, question_id, original_question_id, question_text, question_type,
                    points, difficulty, explanation, display_order, created_at
                )
                SELECT
                    a.id, qu.id, qu.id, qu.content, qu.question_type,
                    COALESCE(qq.score, 1.00), qu.difficulty, qu.explanation,
                    COALESCE(qq.order_number, 1),
                    a.started_at
                FROM quiz_attempts a
                JOIN quiz_questions qq ON qq.quiz_id = a.quiz_id
                JOIN questions qu ON qu.id = qq.question_id
                WHERE NOT EXISTS (
                    SELECT 1 FROM attempt_question_snapshots aqs WHERE aqs.attempt_id = a.id
                )
                ON CONFLICT DO NOTHING;

                INSERT INTO attempt_option_snapshots (
                    attempt_id, question_id, option_id, attempt_question_snapshot_id,
                    original_question_id, original_option_id, option_text,
                    is_correct, option_order, display_order, created_at
                )
                SELECT
                    aqs.attempt_id,
                    aqs.question_id,
                    qo.id,
                    aqs.id,
                    aqs.original_question_id,
                    qo.id,
                    qo.option_text,
                    qo.is_correct,
                    qo.sort_order,
                    qo.sort_order,
                    aqs.created_at
                FROM attempt_question_snapshots aqs
                JOIN question_options qo ON qo.question_id = aqs.question_id
                WHERE NOT EXISTS (
                    SELECT 1 FROM attempt_option_snapshots aos
                    WHERE aos.attempt_question_snapshot_id = aqs.id
                )
                ON CONFLICT DO NOTHING;

                UPDATE attempt_question_snapshots aqs
                SET display_order = normalized.row_num
                FROM (
                    SELECT id, ROW_NUMBER() OVER (PARTITION BY attempt_id ORDER BY display_order ASC, id ASC) AS row_num
                    FROM attempt_question_snapshots
                ) normalized
                WHERE aqs.id = normalized.id;

                UPDATE attempt_option_snapshots aos
                SET display_order = normalized.row_num
                FROM (
                    SELECT id, ROW_NUMBER() OVER (PARTITION BY attempt_question_snapshot_id ORDER BY display_order ASC, id ASC) AS row_num
                    FROM attempt_option_snapshots
                ) normalized
                WHERE aos.id = normalized.id;
            `);
        }
        // Other migrations are idempotent and no-op since PostgreSQL consolidated schema
        // already includes all target tables, columns, indexes, and constraints.
    } finally {
        await client.end();
    }
}

module.exports = {
    SERVER_ROOT,
    createTestDatabase,
    createTestPool,
    dropTestDatabase,
    getTestDatabaseConfig,
    runDatabaseMigration,
};
