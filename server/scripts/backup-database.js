#!/usr/bin/env node
require('../src/config/env');

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

function requireSafeDatabaseName(value) {
    const database = String(value || '').trim();
    if (!/^[a-zA-Z0-9_]+$/.test(database)) {
        throw new Error('DB_NAME must contain only letters, numbers, and underscores.');
    }
    return database;
}

function buildBackupPath(now = new Date()) {
    const stamp = now.toISOString().replace(/[:.]/g, '-');
    const directory = path.resolve(
        process.env.DB_BACKUP_DIR || path.join(__dirname, '..', 'backups')
    );
    fs.mkdirSync(directory, { recursive: true });
    return path.join(directory, `${requireSafeDatabaseName(process.env.DB_NAME)}-${stamp}.sql`);
}

async function runProcess(command, args, options = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            ...options,
            windowsHide: true,
        });
        child.once('error', reject);
        child.once('exit', (code) => {
            if (code !== 0) {
                reject(new Error(`${command} exited with code ${code}`));
            } else {
                resolve();
            }
        });
    });
}

async function backupPostgres(backupPath, partialPath, dbName) {
    const dbUser = process.env.DB_USER || 'postgres';
    const dbHost = process.env.DB_HOST || '127.0.0.1';
    const dbPort = Number(process.env.DB_PORT || 5432);
    const dbPassword = process.env.DB_PASSWORD ?? '';

    // If PGDUMP_BIN is explicitly provided, use it
    if (process.env.PGDUMP_BIN) {
        const args = [
            `--host=${dbHost}`,
            `--port=${dbPort}`,
            `--username=${dbUser}`,
            '--clean',
            '--if-exists',
            `--file=${partialPath}`,
            dbName,
        ];
        await runProcess(process.env.PGDUMP_BIN, args, {
            env: { ...process.env, PGPASSWORD: dbPassword },
            stdio: ['ignore', 'inherit', 'inherit'],
        });
        return;
    }

    // Try running pg_dump directly
    try {
        const args = [
            `--host=${dbHost}`,
            `--port=${dbPort}`,
            `--username=${dbUser}`,
            '--clean',
            '--if-exists',
            `--file=${partialPath}`,
            dbName,
        ];
        await runProcess('pg_dump', args, {
            env: { ...process.env, PGPASSWORD: dbPassword },
            stdio: ['ignore', 'inherit', 'inherit'],
        });
        return;
    } catch {
        // If pg_dump is not in host PATH, attempt running pg_dump inside Docker container ezquizz-postgres
        const containerName = process.env.DOCKER_PG_CONTAINER || 'ezquizz-postgres';
        const fileStream = fs.createWriteStream(partialPath);
        await new Promise((resolve, reject) => {
            const child = spawn('docker', ['exec', containerName, 'pg_dump', '-U', dbUser, '--clean', '--if-exists', dbName], {
                stdio: ['ignore', 'pipe', 'inherit'],
                windowsHide: true,
            });
            child.stdout.pipe(fileStream);
            child.once('error', reject);
            child.once('exit', (code) => {
                fileStream.close();
                if (code !== 0) reject(new Error(`docker exec pg_dump exited with code ${code}`));
                else resolve();
            });
        });
    }
}

async function backupMysql(backupPath, partialPath, dbName) {
    const args = [
        `--host=${process.env.DB_HOST || '127.0.0.1'}`,
        `--port=${Number(process.env.DB_PORT || 3306)}`,
        `--user=${process.env.DB_USER || 'root'}`,
        '--single-transaction',
        '--no-tablespaces',
        '--routines',
        '--triggers',
        '--events',
        '--set-gtid-purged=OFF',
        `--result-file=${partialPath}`,
        dbName,
    ];
    await runProcess(process.env.MYSQLDUMP_BIN || 'mysqldump', args, {
        env: {
            ...process.env,
            MYSQL_PWD: process.env.DB_PASSWORD || '',
        },
        stdio: ['ignore', 'inherit', 'inherit'],
    });
}

async function main() {
    const dbName = requireSafeDatabaseName(process.env.DB_NAME);
    const backupPath = buildBackupPath();
    const partialPath = `${backupPath}.partial`;

    const isPostgres = (process.env.DB_CLIENT || '').toLowerCase() === 'postgres'
        || Number(process.env.DB_PORT) === 5432
        || !process.env.DB_CLIENT;

    try {
        if (isPostgres) {
            await backupPostgres(backupPath, partialPath, dbName);
        } else {
            await backupMysql(backupPath, partialPath, dbName);
        }
        fs.renameSync(partialPath, backupPath);
    } catch (error) {
        fs.rmSync(partialPath, { force: true });
        throw error;
    }
    console.log(`Database backup created: ${backupPath}`);
}

main().catch(error => {
    console.error(error.message || error);
    process.exitCode = 1;
});
