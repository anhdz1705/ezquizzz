const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const os = require('node:os');
const { setTimeout: delay } = require('node:timers/promises');
const {
    SERVER_ROOT,
    createTestDatabase,
    dropTestDatabase,
    getTestDatabaseConfig,
} = require('./helpers/testDatabase');

const TEST_FILES = [
    path.join(SERVER_ROOT, 'test', 'integration', 'avatarStorage.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'quizAttempt.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'authorizationMatrix.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'removeTeacherVerificationMigration.test.js'),
];

function getTestPort() {
    const port = Number(process.env.TEST_PORT || 5101);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
        throw new Error('TEST_PORT must be an integer between 1024 and 65535.');
    }
    return port;
}

function buildTestEnvironment(config, port, uploadsDirectory) {
    return {
        ...process.env,
        NODE_ENV: 'test',
        PORT: String(port),
        DB_HOST: config.host,
        DB_PORT: String(config.port),
        DB_USER: config.user,
        DB_PASSWORD: config.password,
        DB_NAME: config.database,
        DEVELOPMENT_DB_NAME: process.env.DEVELOPMENT_DB_NAME || process.env.DB_NAME || '',
        TEST_DB_HOST: config.host,
        TEST_DB_PORT: String(config.port),
        TEST_DB_USER: config.user,
        TEST_DB_PASSWORD: config.password,
        TEST_DB_NAME: config.database,
        JWT_SECRET: process.env.TEST_JWT_SECRET || 'ezquizz_integration_test_secret',
        TEST_EMAIL_VERIFICATION_TOKEN: process.env.TEST_EMAIL_VERIFICATION_TOKEN
            || 'ezquizz_integration_email_verification_token',
        TEST_API_BASE_URL: `http://127.0.0.1:${port}`,
        UPLOADS_DIR: uploadsDirectory,
    };
}

async function waitForServer(serverProcess, baseUrl) {
    let lastError;
    for (let attempt = 0; attempt < 60; attempt += 1) {
        if (serverProcess.exitCode !== null) {
            throw new Error(`Test server exited before becoming ready (code ${serverProcess.exitCode}).`);
        }

        try {
            const response = await fetch(`${baseUrl}/api`);
            if (response.ok) return;
        } catch (error) {
            lastError = error;
        }
        await delay(250);
    }

    throw new Error(`Test server did not become ready: ${lastError?.message || 'timeout'}`);
}

async function runTests(environment) {
    const testProcess = spawn(
        process.execPath,
        ['--test', '--test-concurrency=1', ...TEST_FILES],
        {
            cwd: SERVER_ROOT,
            env: environment,
            stdio: 'inherit',
        }
    );

    const [exitCode] = await once(testProcess, 'exit');
    return exitCode ?? 1;
}

async function stopProcess(childProcess) {
    if (!childProcess || childProcess.exitCode !== null || childProcess.signalCode !== null) return;

    const exitPromise = once(childProcess, 'exit').catch(() => null);
    childProcess.kill('SIGTERM');
    const stopped = await Promise.race([
        exitPromise.then(() => true),
        delay(5000).then(() => false),
    ]);

    if (!stopped && childProcess.exitCode === null) {
        childProcess.kill('SIGKILL');
        await once(childProcess, 'exit').catch(() => null);
    }
}

async function removeTestUploads(uploadsDirectory) {
    if (!uploadsDirectory) return;

    const resolvedDirectory = path.resolve(uploadsDirectory);
    const expectedPrefix = path.join(path.resolve(os.tmpdir()), 'ezquizzz-test-uploads-');
    if (!resolvedDirectory.startsWith(expectedPrefix)) {
        throw new Error(`Refusing to remove unexpected test uploads directory: ${resolvedDirectory}`);
    }
    await fs.rm(resolvedDirectory, { recursive: true, force: true });
}

async function main() {
    const config = getTestDatabaseConfig();
    const port = getTestPort();
    let serverProcess;
    let uploadsDirectory;
    let testExitCode = 1;

    try {
        uploadsDirectory = await fs.mkdtemp(
            path.join(os.tmpdir(), 'ezquizzz-test-uploads-')
        );
        const environment = buildTestEnvironment(config, port, uploadsDirectory);

        console.log(`Creating isolated test database: ${config.database}`);
        await createTestDatabase(config);

        serverProcess = spawn(process.execPath, ['index.js'], {
            cwd: SERVER_ROOT,
            env: environment,
            stdio: 'inherit',
        });
        await waitForServer(serverProcess, environment.TEST_API_BASE_URL);
        testExitCode = await runTests(environment);
    } catch (error) {
        console.error(error);
        testExitCode = 1;
    } finally {
        await stopProcess(serverProcess);
        try {
            await dropTestDatabase(config);
            console.log(`Removed isolated test database: ${config.database}`);
        } catch (cleanupError) {
            console.error('Failed to remove the test database:', cleanupError);
            testExitCode = 1;
        }
        try {
            await removeTestUploads(uploadsDirectory);
        } catch (cleanupError) {
            console.error('Failed to remove the test uploads directory:', cleanupError);
            testExitCode = 1;
        }
    }

    process.exitCode = testExitCode;
}

main();
