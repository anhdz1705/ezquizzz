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

async function main() {
    const backupPath = buildBackupPath();
    const partialPath = `${backupPath}.partial`;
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
        requireSafeDatabaseName(process.env.DB_NAME),
    ];
    try {
        const child = spawn(process.env.MYSQLDUMP_BIN || 'mysqldump', args, {
            env: {
                ...process.env,
                MYSQL_PWD: process.env.DB_PASSWORD || '',
            },
            stdio: ['ignore', 'inherit', 'inherit'],
            windowsHide: true,
        });
        const exitCode = await new Promise((resolve, reject) => {
            child.once('error', error => {
                reject(new Error(`Could not start mysqldump: ${error.message}`));
            });
            child.once('exit', resolve);
        });
        if (exitCode !== 0) throw new Error(`mysqldump exited with code ${exitCode}.`);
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
