#!/usr/bin/env node
require('../src/config/env');

const {
    createTestDatabase,
    createTestPool,
    dropTestDatabase,
    getTestDatabaseConfig,
} = require('../test/helpers/testDatabase');
const { MIGRATIONS } = require('../database/migrations/manifest');

async function main() {
    process.env.TEST_DB_NAME = process.env.MIGRATION_TEST_DB_NAME
        || 'ezquizz_migration_test';
    const config = getTestDatabaseConfig();
    let pool;

    try {
        await createTestDatabase(config);
        pool = createTestPool(config);
        const [rows] = await pool.query(
            'SELECT name FROM schema_migrations ORDER BY id ASC'
        );
        if (rows.length !== MIGRATIONS.length) {
            throw new Error(
                `Clean migration ledger has ${rows.length}/${MIGRATIONS.length} entries.`
            );
        }
        console.log(
            `Clean schema migration verified: ${rows.length} migrations on ${config.database}.`
        );
    } finally {
        if (pool) await pool.end();
        await dropTestDatabase(config);
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
