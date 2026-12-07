/**
 * Minimal migration runner backed by a `schema_migrations` ledger table.
 *
 * No external dependencies beyond mysql2 (already used by the app).
 * Execution order comes exclusively from database/migrations/manifest.js.
 *
 * Modes:
 *   up(config)                              — execute every pending migration in order.
 *   up(config, { baselineFromSchema:true }) — for a database freshly created from
 *       database_schema.sql: record `inSchemaSnapshot` entries as "baselined"
 *       (no SQL executed) and execute only the rest.
 *   baseline(config)                        — adopt an EXISTING hand-managed database:
 *       records ALL manifest entries as "baselined". Refuses unless the ledger
 *       is empty; the operator asserts the database is already up to date.
 *   status(config)                          — report applied / baselined / pending
 *       entries, checksum drift and unmanifested .sql files. Never mutates.
 */
const fs = require('node:fs/promises');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { Client } = require('pg');
const { preparePostgresQuery, formatPostgresResult } = require('./sqlConverter');
const { buildPgClientOptions } = require('./connectionConfig');
const {
    MIGRATIONS,
    MIGRATIONS_DIRECTORY,
    resolveMigrationPath,
} = require('../../../database/migrations/manifest');

const LEDGER_TABLE = 'schema_migrations';
const CREATE_LEDGER_SQL_POSTGRES = `
CREATE TABLE IF NOT EXISTS ${LEDGER_TABLE} (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    checksum CHAR(64) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'applied',
    execution_ms INT NULL,
    applied_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`;

const CREATE_LEDGER_SQL_MYSQL = `
CREATE TABLE IF NOT EXISTS ${LEDGER_TABLE} (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    checksum CHAR(64) NULL,
    status ENUM('applied', 'baselined') NOT NULL DEFAULT 'applied',
    execution_ms INT NULL,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

function isPostgresConfig(config) {
    return (process.env.DB_CLIENT || '').toLowerCase() === 'postgres'
        || Number(config.port) === 5432
        || config.client === 'postgres'
        || !process.env.DB_CLIENT;
}

function getLogger(logger) {
    if (logger === null) return () => {};
    const target = logger || console;
    return (...args) => target.log(...args);
}

function computeChecksum(sql) {
    // Normalize line endings so checksums match across CRLF/LF checkouts.
    return crypto.createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
}

function containsDelimiter(sql) {
    return /^\s*DELIMITER\b/im.test(sql);
}

async function readMigration(name) {
    const sql = await fs.readFile(resolveMigrationPath(name), 'utf8');
    return { sql, checksum: computeChecksum(sql) };
}

async function checkManifestAgainstDirectory() {
    const files = (await fs.readdir(MIGRATIONS_DIRECTORY))
        .filter((file) => file.endsWith('.sql'))
        .sort();
    const manifestNames = MIGRATIONS.map((entry) => entry.name);

    return {
        unmanifestedFiles: files.filter((file) => !manifestNames.includes(file)),
        missingFiles: manifestNames.filter((name) => !files.includes(name)),
        duplicateEntries: manifestNames.filter((name, index) => manifestNames.indexOf(name) !== index),
    };
}

async function assertManifestIntegrity() {
    const { unmanifestedFiles, missingFiles, duplicateEntries } = await checkManifestAgainstDirectory();
    const problems = [];
    if (unmanifestedFiles.length) {
        problems.push(`SQL files missing from manifest.js (add them, in order): ${unmanifestedFiles.join(', ')}`);
    }
    if (missingFiles.length) {
        problems.push(`Manifest entries with no file on disk: ${missingFiles.join(', ')}`);
    }
    if (duplicateEntries.length) {
        problems.push(`Duplicate manifest entries: ${duplicateEntries.join(', ')}`);
    }
    if (problems.length) {
        throw new Error(`Migration manifest integrity check failed:\n- ${problems.join('\n- ')}`);
    }
}

async function withConnection(config, work) {
    if (isPostgresConfig(config)) {
        const client = new Client(buildPgClientOptions(config, process.env));
        await client.connect();
        const connection = {
            isPostgres: true,
            async query(sql, params) {
                const { sql: preparedSql, params: preparedParams, aliasMap } = preparePostgresQuery(sql, params);
                const res = await client.query(preparedSql, preparedParams);
                return formatPostgresResult(res, aliasMap);
            },
            async end() {
                return client.end();
            },
        };
        try {
            return await work(connection);
        } finally {
            await connection.end();
        }
    }

    const connection = await mysql.createConnection({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        multipleStatements: true,
    });
    try {
        return await work(connection);
    } finally {
        await connection.end();
    }
}

async function ensureLedger(connection) {
    await connection.query(connection.isPostgres ? CREATE_LEDGER_SQL_POSTGRES : CREATE_LEDGER_SQL_MYSQL);
}

async function ledgerExists(connection, database) {
    if (connection.isPostgres) {
        const [rows] = await connection.query(
            "SELECT 1 FROM information_schema.tables WHERE table_name = ? AND table_schema = 'public' LIMIT 1",
            [LEDGER_TABLE]
        );
        return rows.length > 0;
    }
    const [rows] = await connection.query(
        'SELECT 1 FROM information_schema.tables WHERE table_schema = ? AND table_name = ? LIMIT 1',
        [database, LEDGER_TABLE]
    );
    return rows.length > 0;
}

async function getLedgerRows(connection) {
    const [rows] = await connection.query(
        `SELECT name, checksum, status, applied_at FROM ${LEDGER_TABLE} ORDER BY id`
    );
    return new Map(rows.map((row) => [row.name, row]));
}

async function insertLedgerRow(connection, { name, checksum, status, executionMs = null }) {
    await connection.query(
        `INSERT INTO ${LEDGER_TABLE} (name, checksum, status, execution_ms) VALUES (?, ?, ?, ?)`,
        [name, checksum, status, executionMs]
    );
}

async function up(config, { baselineFromSchema = false, logger = console } = {}) {
    const log = getLogger(logger);
    await assertManifestIntegrity();

    return withConnection(config, async (connection) => {
        await ensureLedger(connection);
        const ledger = await getLedgerRows(connection);
        const result = {
            applied: [],
            baselined: [],
            alreadyRecorded: [],
            driftWarnings: [],
        };

        for (const entry of MIGRATIONS) {
            const { sql, checksum } = await readMigration(entry.name);
            const existing = ledger.get(entry.name);

            if (existing) {
                const rawExistingChecksum = String(existing.checksum || '').trim();
                const isPlaceholderChecksum = !rawExistingChecksum || !/^[a-f0-9]{64}$/i.test(rawExistingChecksum);
                if (isPlaceholderChecksum) {
                    await connection.query(
                        `UPDATE ${LEDGER_TABLE} SET checksum = ? WHERE name = ?`,
                        [checksum, entry.name]
                    );
                } else if (rawExistingChecksum !== checksum) {
                    const warning = `${entry.name}: file changed after it was recorded (${existing.status}).`;
                    result.driftWarnings.push(warning);
                    log(`WARNING ${warning}`);
                }
                result.alreadyRecorded.push(entry.name);
                continue;
            }

            if (baselineFromSchema && entry.inSchemaSnapshot) {
                await insertLedgerRow(connection, { name: entry.name, checksum, status: 'baselined' });
                result.baselined.push(entry.name);
                continue;
            }

            if (containsDelimiter(sql)) {
                throw new Error(
                    `${entry.name} uses DELIMITER, which mysql2 cannot execute. `
                    + 'Rewrite it without stored-procedure blocks (use information_schema guards), '
                    + 'or baseline the database it was hand-applied to.'
                );
            }

            const startedAt = Date.now();
            await connection.query(sql);
            const executionMs = Date.now() - startedAt;
            await insertLedgerRow(connection, {
                name: entry.name,
                checksum,
                status: 'applied',
                executionMs,
            });
            result.applied.push(entry.name);
            log(`applied ${entry.name} (${executionMs}ms)`);
        }

        if (result.baselined.length) {
            log(`baselined ${result.baselined.length} migration(s) already covered by the schema snapshot`);
        }
        if (!result.applied.length && !result.baselined.length) {
            log('Nothing to do: every manifest entry is already recorded.');
        }
        return result;
    });
}

async function baseline(config, { logger = console } = {}) {
    const log = getLogger(logger);
    await assertManifestIntegrity();

    return withConnection(config, async (connection) => {
        await ensureLedger(connection);
        const ledger = await getLedgerRows(connection);
        if (ledger.size > 0) {
            throw new Error(
                `Refusing to baseline: ${LEDGER_TABLE} already has ${ledger.size} row(s). `
                + 'Baseline is only for adopting an existing hand-managed database with an empty ledger.'
            );
        }

        const baselined = [];
        for (const entry of MIGRATIONS) {
            const { checksum } = await readMigration(entry.name);
            await insertLedgerRow(connection, { name: entry.name, checksum, status: 'baselined' });
            baselined.push(entry.name);
        }
        log(`baselined all ${baselined.length} manifest migration(s); the operator asserts the database is current`);
        return { baselined };
    });
}

async function status(config, { logger = console } = {}) {
    const log = getLogger(logger);
    const integrity = await checkManifestAgainstDirectory();

    return withConnection(config, async (connection) => {
        const hasLedger = await ledgerExists(connection, config.database);
        const ledger = hasLedger ? await getLedgerRows(connection) : new Map();
        const entries = [];

        for (const entry of MIGRATIONS) {
            const { checksum } = await readMigration(entry.name);
            const recorded = ledger.get(entry.name);
            entries.push({
                name: entry.name,
                inSchemaSnapshot: entry.inSchemaSnapshot,
                status: recorded ? recorded.status : 'pending',
                appliedAt: recorded ? recorded.applied_at : null,
                checksumDrift: Boolean(
                    recorded
                    && recorded.checksum
                    && /^[a-f0-9]{64}$/i.test(String(recorded.checksum).trim())
                    && String(recorded.checksum).trim() !== checksum
                ),
            });
        }

        const unknownLedgerRows = [...ledger.keys()]
            .filter((name) => !MIGRATIONS.some((entry) => entry.name === name));

        for (const entry of entries) {
            const drift = entry.checksumDrift ? '  [CHECKSUM DRIFT]' : '';
            log(`${entry.status.padEnd(10)} ${entry.name}${drift}`);
        }
        if (!hasLedger) {
            log(`Ledger table ${LEDGER_TABLE} does not exist yet (run "up" or "baseline").`);
        }
        if (integrity.unmanifestedFiles.length) {
            log(`Unmanifested .sql files: ${integrity.unmanifestedFiles.join(', ')}`);
        }
        if (integrity.missingFiles.length) {
            log(`Manifest entries missing on disk: ${integrity.missingFiles.join(', ')}`);
        }
        if (unknownLedgerRows.length) {
            log(`Ledger rows not in manifest: ${unknownLedgerRows.join(', ')}`);
        }

        return {
            hasLedger,
            entries,
            unmanifestedFiles: integrity.unmanifestedFiles,
            missingFiles: integrity.missingFiles,
            unknownLedgerRows,
        };
    });
}

module.exports = {
    LEDGER_TABLE,
    baseline,
    computeChecksum,
    status,
    up,
};
