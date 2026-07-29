const cron = require('node-cron');
const { logger: defaultLogger } = require('../../shared/logger');
const {
    runOperationalMaintenance,
} = require('../../modules/maintenance/maintenance.service');

const DEFAULT_SCHEDULE = '*/5 * * * *';

function startOperationalScheduler({
    schedule = process.env.OPS_CRON_SCHEDULE || DEFAULT_SCHEDULE,
    enabled = process.env.OPS_JOBS_ENABLED !== 'false',
    maintenance = runOperationalMaintenance,
    logger = defaultLogger,
    cronLibrary = cron,
    runImmediately = true,
} = {}) {
    let activeRun = null;
    let stopped = false;

    const execute = () => {
        if (activeRun || stopped) return Promise.resolve(null);
        activeRun = (async () => {
            const startedAt = process.hrtime.bigint();
            try {
                const result = await maintenance();
                logger.info('operational_maintenance_completed', {
                    durationMs: Number(
                        (Number(process.hrtime.bigint() - startedAt) / 1e6).toFixed(2)
                    ),
                    ...result,
                });
                return result;
            } catch (error) {
                logger.error('operational_maintenance_failed', { error });
                return null;
            }
        })().finally(() => {
            activeRun = null;
        });
        return activeRun;
    };

    if (!enabled) {
        stopped = true;
        return {
            enabled: false,
            runNow: execute,
            async stop() {
                stopped = true;
                await activeRun;
            },
        };
    }
    if (!cronLibrary.validate(schedule)) {
        throw new Error(`OPS_CRON_SCHEDULE is invalid: ${schedule}`);
    }

    const task = cronLibrary.schedule(schedule, execute, {
        timezone: 'UTC',
    });
    if (runImmediately) void execute();

    return {
        enabled: true,
        runNow: execute,
        async stop() {
            stopped = true;
            task.stop();
            await activeRun;
        },
    };
}

module.exports = {
    DEFAULT_SCHEDULE,
    startOperationalScheduler,
};
