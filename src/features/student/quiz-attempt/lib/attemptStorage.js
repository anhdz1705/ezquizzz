const DEVICE_BY_QUIZ_PREFIX = 'ezquizzz_exam_device_quiz_v1:';
const DEVICE_BY_ATTEMPT_PREFIX = 'ezquizzz_exam_device_attempt_v1:';
const PENDING_ANSWERS_PREFIX = 'ezquizzz_exam_pending_answers_v1:';

function readJson(key, fallback) {
    try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        return parsed ?? fallback;
    } catch {
        return fallback;
    }
}

function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

export function getQuizDeviceToken(quizId) {
    return readJson(`${DEVICE_BY_QUIZ_PREFIX}${quizId}`, null)?.token || null;
}

export function getAttemptDeviceToken(attemptId) {
    return readJson(`${DEVICE_BY_ATTEMPT_PREFIX}${attemptId}`, null)?.token || null;
}

export function rememberAttemptDevice(quizId, attemptId, token) {
    if (!quizId || !attemptId || !token) return;
    const record = { quizId: String(quizId), attemptId: Number(attemptId), token };
    writeJson(`${DEVICE_BY_QUIZ_PREFIX}${quizId}`, record);
    writeJson(`${DEVICE_BY_ATTEMPT_PREFIX}${attemptId}`, record);
}

export function updateAttemptDevice(attemptId, token) {
    if (!attemptId || !token) return;
    const record = readJson(`${DEVICE_BY_ATTEMPT_PREFIX}${attemptId}`, null);
    if (!record) return;
    rememberAttemptDevice(record.quizId, attemptId, token);
}

export function clearAttemptDevice(quizId, attemptId) {
    if (quizId) localStorage.removeItem(`${DEVICE_BY_QUIZ_PREFIX}${quizId}`);
    if (attemptId) localStorage.removeItem(`${DEVICE_BY_ATTEMPT_PREFIX}${attemptId}`);
}

export function getPendingAnswers(attemptId) {
    if (!attemptId) return {};
    return readJson(`${PENDING_ANSWERS_PREFIX}${attemptId}`, {});
}

export function queuePendingAnswer(attemptId, answer) {
    if (!attemptId || !answer?.questionId) return null;
    const key = `${PENDING_ANSWERS_PREFIX}${attemptId}`;
    const queue = readJson(key, {});
    const queued = {
        questionId: Number(answer.questionId),
        selectedOptionId: answer.selectedOptionId ? Number(answer.selectedOptionId) : null,
        selectedOptionIds: Array.isArray(answer.selectedOptionIds)
            ? answer.selectedOptionIds.map(Number).filter(Boolean)
            : [],
        textAnswer: String(answer.textAnswer || ''),
        isFlagged: !!answer.isFlagged,
        updatedAt: Date.now(),
        revision: globalThis.crypto?.randomUUID?.()
            || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    };
    queue[queued.questionId] = queued;
    writeJson(key, queue);
    return queued;
}

export function confirmPendingAnswer(attemptId, queuedAnswer) {
    if (!attemptId || !queuedAnswer?.questionId) return;
    const key = `${PENDING_ANSWERS_PREFIX}${attemptId}`;
    const queue = readJson(key, {});
    const current = queue[queuedAnswer.questionId];
    if (current?.revision !== queuedAnswer.revision) return;
    delete queue[queuedAnswer.questionId];
    if (Object.keys(queue).length) writeJson(key, queue);
    else localStorage.removeItem(key);
}

export function clearPendingAnswers(attemptId) {
    if (attemptId) localStorage.removeItem(`${PENDING_ANSWERS_PREFIX}${attemptId}`);
}
