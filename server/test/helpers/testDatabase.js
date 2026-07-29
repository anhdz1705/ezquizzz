const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const migrator = require('../../src/infrastructure/database/migrator');

const SERVER_ROOT = path.resolve(__dirname, '..', '..');
const SCHEMA_PATH = path.join(SERVER_ROOT, 'database', 'schema', 'database_schema.sql');
const MIGRATIONS_DIRECTORY = path.join(SERVER_ROOT, 'database', 'migrations');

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
    const port = Number(process.env.TEST_DB_PORT || process.env.DB_PORT || 3306);
    if (!Number.isInteger(port) || port <= 0) {
        throw new Error('TEST_DB_PORT must be a valid TCP port.');
    }

    return {
        host: process.env.TEST_DB_HOST || process.env.DB_HOST || '127.0.0.1',
        port,
        user: process.env.TEST_DB_USER || process.env.DB_USER || 'root',
        password: process.env.TEST_DB_PASSWORD ?? process.env.DB_PASSWORD ?? '',
        database,
    };
}

function quoteIdentifier(identifier) {
    return `\`${identifier}\``;
}

async function getSchemaDefinition() {
    const schema = await fs.readFile(SCHEMA_PATH, 'utf8');
    const seedMarkerIndex = schema.indexOf('-- SEED DATA');
    if (seedMarkerIndex === -1) {
        throw new Error('Could not find the SEED DATA marker in database_schema.sql.');
    }

    const schemaOnly = schema
        .slice(0, seedMarkerIndex)
        .replace(/^\s*(?:DROP|CREATE)\s+DATABASE[^\r\n;]*;[ \t]*$/gim, '')
        .replace(/^\s*USE\s+[^\r\n;]+;[ \t]*$/gim, '');

    if (/\b(?:DROP|CREATE)\s+DATABASE\b|\bUSE\s+[`a-zA-Z0-9_]+\s*;/i.test(schemaOnly)) {
        throw new Error('Unsafe database-level statement remained in the test schema.');
    }

    return schemaOnly;
}

async function createTestDatabase(config = getTestDatabaseConfig()) {
    const adminConnection = await mysql.createConnection({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        multipleStatements: true,
    });

    try {
        await adminConnection.query(`DROP DATABASE IF EXISTS ${quoteIdentifier(config.database)}`);
        await adminConnection.query(
            `CREATE DATABASE ${quoteIdentifier(config.database)} DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
        );
    } finally {
        await adminConnection.end();
    }

    const schemaConnection = await mysql.createConnection({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        multipleStatements: true,
    });

    try {
        await schemaConnection.query(await getSchemaDefinition());
    } finally {
        await schemaConnection.end();
    }

    // The schema snapshot lags behind the migrations directory (billing tables
    // live only in migrations). Bring the test database fully up to date the
    // same way a fresh deployment does, and let CI continuously verify that
    // pending migrations run on MySQL 8.
    await migrator.up(config, { baselineFromSchema: true, logger: null });
}

async function dropTestDatabase(config = getTestDatabaseConfig()) {
    const connection = await mysql.createConnection({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
    });

    try {
        await connection.query(`DROP DATABASE IF EXISTS ${quoteIdentifier(config.database)}`);
    } finally {
        await connection.end();
    }
}

function createTestPool(config = getTestDatabaseConfig()) {
    const pool = mysql.createPool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        timezone: 'Z',
        waitForConnections: true,
        connectionLimit: 4,
        queueLimit: 0,
    });
    pool.on('connection', connection => {
        connection.query("SET time_zone = '+00:00'");
    });
    return pool;
}

async function runDatabaseMigration(filename, config = getTestDatabaseConfig()) {
    const safeFilename = path.basename(String(filename || ''));
    if (safeFilename !== filename || !safeFilename.endsWith('.sql')) {
        throw new Error('Migration filename must be a SQL file in server/database/migrations.');
    }

    const migration = await fs.readFile(path.join(MIGRATIONS_DIRECTORY, safeFilename), 'utf8');
    const connection = await mysql.createConnection({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        multipleStatements: true,
    });

    try {
        await connection.query(migration);
    } finally {
        await connection.end();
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
