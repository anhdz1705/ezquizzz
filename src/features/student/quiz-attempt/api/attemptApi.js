import { API_BASE_URL, request } from '@/shared/api/client';
import {
    clearAttemptDevice,
    clearPendingAnswers,
    getAttemptDeviceToken,
    getQuizDeviceToken,
    rememberAttemptDevice,
    updateAttemptDevice,
} from '../lib/attemptStorage';

// API luồng làm bài — move nguyên văn từ services/studentDashboardService (ARCH-023).
// Giữ nguyên shape lỗi {code, status, data}: useAutosave dựa vào err.code
// ATTEMPT_AUTO_SUBMITTED và err.data.result để điều hướng khi bị auto-submit.

const API_URL = `${API_BASE_URL}/student-dashboard`;
const pendingStartRequests = new Map();

const req = (endpoint, options = {}) => request(`${API_URL}${endpoint}`, {
    fallbackMessage: 'Không thể tải dữ liệu Dashboard',
    strictJson: true,
    ...options,
});

export function getQuizInfo(quizId) {
    return req(`/quiz/${quizId}`);
}

export function startQuiz(quizId) {
    const requestKey = String(quizId);
    const pendingRequest = pendingStartRequests.get(requestKey);
    if (pendingRequest) return pendingRequest;

    const request = req(`/quiz/${quizId}/start`, {
        method: 'POST',
        body: JSON.stringify({ deviceToken: getQuizDeviceToken(quizId) }),
    }).then((result) => {
        rememberAttemptDevice(quizId, result.attemptId, result.deviceToken);
        return result;
    });
    pendingStartRequests.set(requestKey, request);
    request.then(
        () => {
            if (pendingStartRequests.get(requestKey) === request) {
                pendingStartRequests.delete(requestKey);
            }
        },
        () => {
            if (pendingStartRequests.get(requestKey) === request) {
                pendingStartRequests.delete(requestKey);
            }
        }
    );
    return request;
}

export async function submitQuiz(quizId, attemptId, answers) {
    const result = await req(`/quiz/${quizId}/submit`, {
        method: 'POST',
        body: JSON.stringify({
            attemptId,
            answers,
            deviceToken: getAttemptDeviceToken(attemptId),
        }),
    });
    clearPendingAnswers(attemptId);
    clearAttemptDevice(quizId, attemptId);
    return result;
}

export async function saveAnswer(data) {
    const result = await req('/quiz/save-answer', {
        method: 'POST',
        body: JSON.stringify({
            ...data,
            deviceToken: data.deviceToken || getAttemptDeviceToken(data.attemptId),
        }),
    });
    updateAttemptDevice(data.attemptId, result.deviceToken);
    return result;
}

export async function logQuizSecurityEvent(data) {
    const result = await req('/quiz/security-event', {
        method: 'POST',
        body: JSON.stringify({
            ...data,
            deviceToken: data.deviceToken || getAttemptDeviceToken(data.attemptId),
        }),
    });
    updateAttemptDevice(data.attemptId, result.deviceToken);
    return result;
}

export async function sendQuizHeartbeat(data) {
    const result = await req('/quiz/heartbeat', {
        method: 'POST',
        body: JSON.stringify({
            ...data,
            deviceToken: data.deviceToken || getAttemptDeviceToken(data.attemptId),
        }),
    });
    updateAttemptDevice(data.attemptId, result.deviceToken);
    return result;
}

export function reviewAttempt(attemptId) {
    return req(`/quiz/review/${attemptId}`);
}
