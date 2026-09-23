import { afterEach, expect, test, vi } from 'vitest';
import { request } from '@/shared/api/client';
import {
    confirmPendingAnswer,
    getPendingAnswers,
    queuePendingAnswer,
} from '@/features/student/quiz-attempt/lib/attemptStorage';

function response(status, body) {
    return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => body,
    };
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

test('offline queue keeps only the newest answer and never clears a newer local change', () => {
    const attemptId = 501;
    const first = queuePendingAnswer(attemptId, {
        questionId: 10,
        selectedOptionId: 101,
        isFlagged: false,
    });
    const latest = queuePendingAnswer(attemptId, {
        questionId: 10,
        selectedOptionId: 102,
        isFlagged: true,
    });

    confirmPendingAnswer(attemptId, first);
    expect(getPendingAnswers(attemptId)[10]).toMatchObject({
        selectedOptionId: 102,
        isFlagged: true,
    });

    confirmPendingAnswer(attemptId, latest);
    expect(getPendingAnswers(attemptId)).toEqual({});
});

test('parallel 401 responses share one refresh and retry both requests with the new token', async () => {
    localStorage.setItem('quizUser', JSON.stringify({
        id: 1,
        email: 'student@test.local',
        role: 'student',
    }));
    localStorage.setItem('quizz_token', 'expired-token');
    let refreshCalls = 0;
    let protectedCalls = 0;

    vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
        if (String(url).includes('/auth/refresh')) {
            refreshCalls += 1;
            await Promise.resolve();
            return response(200, {
                user: { id: 1, email: 'student@test.local', role: 'student' },
                token: 'fresh-token',
            });
        }

        protectedCalls += 1;
        return options.headers?.Authorization === 'Bearer fresh-token'
            ? response(200, { success: true })
            : response(401, { message: 'Token hết hạn' });
    }));

    const [first, second] = await Promise.all([
        request('/api/student-dashboard/quiz/save-answer'),
        request('/api/student-dashboard/quiz/heartbeat'),
    ]);

    expect(first.success).toBe(true);
    expect(second.success).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(protectedCalls).toBe(4);
});
