#!/usr/bin/env node
/**
 * Migration runner CLI.
 *
 *   node scripts/db-migrate.js up [--baseline-from-schema]
 *   node scripts/db-migrate.js status
 *   node scripts/db-migrate.js baseline
 *
 * Connection settings come from the same environment resolution the app uses
 * (process env -> .env in the working directory -> server/.env).
 *
 * Typical flows:
 *   Fresh database created from database_schema.sql:
 *       node scripts/db-migrate.js up --baseline-from-schema
 *   Existing hand-managed database (already up to date, empty ledger):
 *       node scripts/db-migrate.js baseline
 *   Day-to-day (apply pending migrations):
 *       node scripts/db-migrate.js up
 */
require('../src/config/env');

const { up, status, baseline } = require('../src/infrastructure/database/migrator');

function getDatabaseConfig() {
    const database = String(process.env.DB_NAME || '').trim();
    if (!database) {
        console.error('DB_NAME is not set. Configure server/.env (see .env.example) before running migrations.');
        process.exit(1);
    }

    return {
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD ?? '',
        database,
    };
}

async function main() {
    const [, , command = 'status', ...flags] = process.argv;
    const config = getDatabaseConfig();

    switch (command) {
        case 'up': {
            const baselineFromSchema = flags.includes('--baseline-from-schema');
            const result = await up(config, { baselineFromSchema });
            console.log(
                `Done. applied=${result.applied.length} baselined=${result.baselined.length} `
                + `already-recorded=${result.alreadyRecorded.length} on ${config.database}`
            );
            if (result.driftWarnings.length) {
                console.error('Checksum drift detected — investigate before writing new migrations.');
                process.exitCode = 1;
            }
            break;
        }
        case 'status':
            await status(config);
            break;
        case 'baseline': {
            const result = await baseline(config);
            console.log(`Done. baselined=${result.baselined.length} on ${config.database}`);
            break;
        }
        default:
            console.error(`Unknown command "${command}". Use: up [--baseline-from-schema] | status | baseline`);
            process.exit(1);
    }
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
