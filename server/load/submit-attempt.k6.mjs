import http from 'k6/http';
import { check } from 'k6';

export const options = {
    scenarios: {
        concurrent_submit: {
            executor: 'per-vu-iterations',
            vus: 50,
            iterations: 1,
            maxDuration: '30s',
        },
    },
    thresholds: {
        http_req_failed: ['rate<0.02'],
        http_req_duration: ['p(95)<2000'],
        checks: ['rate>0.98'],
    },
};

const BASE_URL = (__ENV.BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const QUIZ_ID = __ENV.QUIZ_ID;
const ATTEMPT_ID = __ENV.ATTEMPT_ID;
const STUDENT_TOKEN = __ENV.STUDENT_TOKEN;
const ANSWERS = JSON.parse(__ENV.ANSWERS_JSON || '[]');

export function setup() {
    if (!QUIZ_ID || !ATTEMPT_ID || !STUDENT_TOKEN) {
        throw new Error('Set QUIZ_ID, ATTEMPT_ID and STUDENT_TOKEN before running k6.');
    }
}

export default function submitAttempt() {
    const response = http.post(
        `${BASE_URL}/api/student-dashboard/quiz/${QUIZ_ID}/submit`,
        JSON.stringify({
            attemptId: Number(ATTEMPT_ID),
            answers: ANSWERS,
        }),
        {
            headers: {
                Authorization: `Bearer ${STUDENT_TOKEN}`,
                'Content-Type': 'application/json',
            },
        }
    );

    check(response, {
        'submit is idempotently accepted': result => [200, 409].includes(result.status),
        'server never returns 5xx': result => result.status < 500,
    });
}
