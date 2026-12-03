const DEFAULT_MAX_CONCURRENT = 4;
const DEFAULT_QUEUE_TIMEOUT_MS = 15000;

function resolvePositiveInt(value, fallback, min, max) {
    const parsed = Number(value);
    if (Number.isInteger(parsed) && parsed >= min) {
        return Math.min(parsed, max);
    }
    return fallback;
}

/**
 * Bộ điều phối giới hạn số lượt gọi AI đồng thời (semaphore + bounded wait queue).
 * Tránh hiện tượng nhiều giảng viên bấm tạo câu hỏi cùng lúc dội đồng thời vào 1 GEMINI_API_KEY
 * gây quá tải 429 hoặc nghẽn event loop.
 */
function createConcurrencyGuard(options = {}) {
    let activeCount = 0;
    const waitQueue = [];

    const getMaxConcurrent = () => (
        typeof options.maxConcurrent === 'number'
            ? resolvePositiveInt(options.maxConcurrent, DEFAULT_MAX_CONCURRENT, 1, 50)
            : resolvePositiveInt(process.env.AI_MAX_CONCURRENT_REQUESTS, DEFAULT_MAX_CONCURRENT, 1, 20)
    );

    const getDefaultQueueTimeout = () => (
        typeof options.queueTimeoutMs === 'number'
            ? resolvePositiveInt(options.queueTimeoutMs, DEFAULT_QUEUE_TIMEOUT_MS, 50, 120000)
            : resolvePositiveInt(process.env.AI_CONCURRENCY_QUEUE_TIMEOUT_MS, DEFAULT_QUEUE_TIMEOUT_MS, 1000, 60000)
    );

    function release() {
        activeCount = Math.max(0, activeCount - 1);
        const maxConcurrent = getMaxConcurrent();
        while (activeCount < maxConcurrent && waitQueue.length > 0) {
            const nextEntry = waitQueue.shift();
            if (nextEntry && !nextEntry.settled) {
                nextEntry.settled = true;
                nextEntry.cleanup();
                activeCount += 1;
                nextEntry.resolve();
                return;
            }
        }
    }

    function acquire({ signal, queueTimeoutMs } = {}) {
        if (signal?.aborted) {
            const abortErr = new Error('Yêu cầu tạo câu hỏi AI đã bị hủy.');
            abortErr.name = 'AbortError';
            abortErr.code = 'CLIENT_ABORTED';
            abortErr.statusCode = 499;
            return Promise.reject(abortErr);
        }

        if (activeCount < getMaxConcurrent()) {
            activeCount += 1;
            return Promise.resolve();
        }

        const effectiveTimeout = resolvePositiveInt(queueTimeoutMs, getDefaultQueueTimeout(), 50, 120000);

        return new Promise((resolve, reject) => {
            const entry = {
                settled: false,
                resolve,
                reject,
                cleanup: () => {},
            };

            const removeFromQueue = () => {
                const idx = waitQueue.indexOf(entry);
                if (idx >= 0) waitQueue.splice(idx, 1);
            };

            const onAbort = () => {
                if (entry.settled) return;
                entry.settled = true;
                entry.cleanup();
                removeFromQueue();
                const abortErr = new Error('Yêu cầu tạo câu hỏi AI đã bị hủy.');
                abortErr.name = 'AbortError';
                abortErr.code = 'CLIENT_ABORTED';
                abortErr.statusCode = 499;
                reject(abortErr);
            };

            const timer = setTimeout(() => {
                if (entry.settled) return;
                entry.settled = true;
                entry.cleanup();
                removeFromQueue();
                const busyErr = new Error('Hệ thống AI đang xử lý nhiều yêu cầu cùng lúc. Vui lòng thử lại sau vài giây.');
                busyErr.code = 'AI_CONCURRENCY_BUSY';
                busyErr.statusCode = 503;
                reject(busyErr);
            }, effectiveTimeout);

            entry.cleanup = () => {
                clearTimeout(timer);
                if (signal) {
                    signal.removeEventListener('abort', onAbort);
                }
            };

            if (signal) {
                signal.addEventListener('abort', onAbort, { once: true });
            }

            waitQueue.push(entry);
        });
    }

    async function run(taskFn, runOptions = {}) {
        await acquire(runOptions);
        try {
            return await taskFn();
        } finally {
            release();
        }
    }

    function getStats() {
        return {
            active: activeCount,
            queued: waitQueue.length,
            maxConcurrent: getMaxConcurrent(),
        };
    }

    return {
        run,
        getStats,
    };
}

const defaultGuard = createConcurrencyGuard();

module.exports = {
    DEFAULT_MAX_CONCURRENT,
    DEFAULT_QUEUE_TIMEOUT_MS,
    createConcurrencyGuard,
    withAiConcurrencySlot: defaultGuard.run,
    getAiConcurrencyStats: defaultGuard.getStats,
};
