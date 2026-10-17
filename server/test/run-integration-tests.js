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
    path.join(SERVER_ROOT, 'test', 'contracts', 'reportsService.test.js'),
    path.join(SERVER_ROOT, 'test', 'contracts', 'textUtils.test.js'),
    path.join(SERVER_ROOT, 'test', 'contracts', 'documentChunker.test.js'),
    path.join(SERVER_ROOT, 'test', 'contracts', 'duplicateDetector.test.js'),
    path.join(SERVER_ROOT, 'test', 'contracts', 'aiQuestionService.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'serverBootstrap.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'avatarStorage.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'quizAttempt.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'featCapabilities.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'authorizationMatrix.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'removeTeacherVerificationMigration.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'billingSmoke.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'contactNotifications.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'communityContribution.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'zalopayCallback.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'aiGeneration.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'dataIntegrity.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'googleIdentity.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'authHardening.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'envValidation.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'opsObservability.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'opsMaintenance.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'opsCoverage.test.js'),
    path.join(SERVER_ROOT, 'test', 'integration', 'outcomes.test.js'),
    // Chạy CUỐI: file này cố ý làm cạn hạn mức joinLookup, nên phải đứng sau
    // mọi test khác để không ảnh hưởng chúng.
    path.join(SERVER_ROOT, 'test', 'integration', 'rateLimit.test.js'),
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
        DB_CLIENT: 'postgres',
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
        // Tối thiểu 32 ký tự để qua validateEnv (SEC-001). Đây là giá trị dùng
        // cho test cục bộ, không phải bí mật thật.
        JWT_SECRET: process.env.TEST_JWT_SECRET || 'ezquizz_integration_test_secret_local',
        TEST_EMAIL_VERIFICATION_TOKEN: process.env.TEST_EMAIL_VERIFICATION_TOKEN
            || 'ezquizz_integration_email_verification_token',
        TEST_API_BASE_URL: `http://127.0.0.1:${port}`,
        // Trước đây dựa vào giá trị mặc định trong app.js; validateEnv (SEC-001)
        // nay yêu cầu khai báo tường minh.
        FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
        UPLOADS_DIR: uploadsDirectory,
        SHUTDOWN_TIMEOUT_MS: '3000',
        // Key giả cố định cho test HMAC callback ZaloPay (không phải key thật).
        ZALOPAY_KEY2: process.env.TEST_ZALOPAY_KEY2 || 'ezquizz_integration_zalopay_key2',
        // Test không được gọi AI provider thật — ép đường fallback cục bộ.
        AI_PROVIDER: 'local',
        GEMINI_API_KEY: '',
        // Job được kiểm thử riêng; không để scheduler đua với fixture tích hợp.
        OPS_JOBS_ENABLED: 'false',
        // Rate limit (SEC-001): bộ test gọi cùng một endpoint hàng chục lần nên
        // ngưỡng production sẽ làm chúng đỏ oan. Nới rộng tất cả, TRỪ
        // joinLookup — endpoint này không được test nào khác dùng nên giữ ngưỡng
        // thấp để rateLimit.test.js kiểm chứng được cơ chế thật sự chặn.
        RATE_LIMIT_AUTH_LIMIT: '10000',
        RATE_LIMIT_ACCOUNT_RECOVERY_LIMIT: '10000',
        RATE_LIMIT_REGISTER_LIMIT: '10000',
        RATE_LIMIT_CONTACT_LIMIT: '10000',
        RATE_LIMIT_AI_GENERATION_LIMIT: '10000',
        RATE_LIMIT_PAYMENT_POLL_LIMIT: '10000',
        RATE_LIMIT_GLOBAL_API_LIMIT: '100000',
        RATE_LIMIT_JOIN_LOOKUP_LIMIT: '5',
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
    const filters = process.argv.slice(2);
    const filesToRun = filters.length > 0
        ? TEST_FILES.filter((file) => filters.some((filter) => file.toLowerCase().includes(filter.toLowerCase())))
        : TEST_FILES;

    const testProcess = spawn(
        process.execPath,
        ['--test', '--test-concurrency=1', ...filesToRun],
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
    if (!childProcess) {
        return {
            forced: false,
            exitCode: null,
            signalCode: null,
        };
    }
    if (childProcess.exitCode !== null || childProcess.signalCode !== null) {
        return {
            forced: false,
            exitCode: childProcess.exitCode,
            signalCode: childProcess.signalCode,
        };
    }

    const exitPromise = once(childProcess, 'exit')
        .then(([exitCode, signalCode]) => ({
            exited: true,
            exitCode,
            signalCode,
        }))
        .catch(() => ({
            exited: true,
            exitCode: childProcess.exitCode,
            signalCode: childProcess.signalCode,
        }));
    childProcess.kill('SIGTERM');
    const stopResult = await Promise.race([
        exitPromise,
        delay(5000, undefined, { ref: false })
            .then(() => ({ exited: false })),
    ]);

    if (stopResult.exited) {
        return {
            forced: false,
            exitCode: stopResult.exitCode,
            signalCode: stopResult.signalCode,
        };
    }

    if (
        childProcess.exitCode === null
        && childProcess.signalCode === null
    ) {
        const forceKillSent = childProcess.kill('SIGKILL');
        const forcedExit = await exitPromise;
        return {
            forced: forceKillSent,
            exitCode: forcedExit.exitCode,
            signalCode: forcedExit.signalCode,
        };
    }

    return {
        forced: false,
        exitCode: childProcess.exitCode,
        signalCode: childProcess.signalCode,
    };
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
        const stopResult = await stopProcess(serverProcess);
        if (stopResult.forced) {
            console.error('Test server required SIGKILL after graceful shutdown timed out.');
            testExitCode = 1;
        }
        if (stopResult.exitCode !== null && stopResult.exitCode !== 0) {
            console.error(`Test server exited with code ${stopResult.exitCode} during shutdown.`);
            testExitCode = 1;
        }
        if (
            stopResult.signalCode
            && (
                stopResult.signalCode === 'SIGKILL'
                || process.platform !== 'win32'
            )
        ) {
            console.error(
                `Test server did not complete graceful shutdown (signal ${stopResult.signalCode}).`
            );
            testExitCode = 1;
        }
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
