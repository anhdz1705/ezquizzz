/**
 * Test harness dùng chung cho smoke test.
 *
 * Nguyên tắc: mock ở TẦNG MẠNG (global fetch) thay vì mock module —
 * network contract là thứ ổn định xuyên suốt quá trình tái cấu trúc,
 * nên các smoke test này không cần sửa khi file/module được di chuyển.
 */
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AuthProvider } from '@/features/auth';

const USERS = {
    student: { id: 9101, name: 'Học viên Smoke', email: 'student.smoke@test.local', role: 'student' },
    teacher: { id: 9102, name: 'Giảng viên Smoke', email: 'teacher.smoke@test.local', role: 'teacher' },
    admin: { id: 9103, name: 'Admin Smoke', email: 'admin.smoke@test.local', role: 'admin' },
};

export function seedAuth(role) {
    const user = USERS[role];
    if (!user) throw new Error(`Unknown role: ${role}`);
    localStorage.removeItem('quizz_refresh_lock_v1');
    localStorage.setItem('quizUser', JSON.stringify(user));
    localStorage.setItem('quizz_token', `test-token-${role}`);
    return user;
}

function jsonResponse(status, body) {
    return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => body,
    };
}

/**
 * Cài stub cho global fetch với bảng route.
 * routes: [{ url: string|RegExp, method?: 'GET'|'POST'|..., status?: number, body: object|fn(url, options) }]
 * - /auth/refresh được xử lý sẵn: trả về user đã seed (giữ phiên đăng nhập).
 * - Endpoint không khớp trả 404 — component phải tự xử lý lỗi (đúng như production).
 */
export function mockApi(routes = []) {
    const fetchMock = vi.fn(async (input, options = {}) => {
        const url = String(input);
        const method = (options.method || 'GET').toUpperCase();

        if (url.includes('/auth/refresh')) {
            const stored = localStorage.getItem('quizUser');
            if (!stored) return jsonResponse(401, { message: 'Phiên đăng nhập đã hết hạn' });
            return jsonResponse(200, {
                user: JSON.parse(stored),
                token: localStorage.getItem('quizz_token'),
            });
        }
        if (url.includes('/auth/logout')) {
            return jsonResponse(200, { success: true });
        }

        const mergedRoutes = [...routes, ...DEFAULT_API_ROUTES];
        for (const route of mergedRoutes) {
            const matchesUrl = typeof route.url === 'string' ? url.includes(route.url) : route.url.test(url);
            const matchesMethod = !route.method || route.method.toUpperCase() === method;
            if (matchesUrl && matchesMethod) {
                const body = typeof route.body === 'function' ? route.body(url, options) : route.body;
                return jsonResponse(route.status || 200, body);
            }
        }

        return jsonResponse(404, { message: `Chưa mock endpoint: ${method} ${url}` });
    });

    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

/** Các endpoint nền hay bị gọi khi render dashboard — shape tối thiểu, dữ liệu rỗng. */
export const DEFAULT_API_ROUTES = [
    { url: '/api/notifications', body: { data: [], unreadCount: 0 } },
    { url: '/api/teacher/subscription/me', body: { success: true, subscription: null } },
    { url: '/api/teacher/subscription/plans', body: { success: true, plans: [], data: [] } },
    { url: '/api/teacher/dashboard', body: { success: true, data: {} } },
    { url: '/api/teacher/courses', body: { success: true, courses: [] } },
    { url: '/api/teacher/classes', body: { success: true, data: [] } },
    { url: '/api/teacher/quizzes', body: { success: true, data: [] } },
    { url: '/api/student-dashboard/summary', body: { data: {}, stats: {} } },
    { url: '/api/student-dashboard/history', body: { data: [] } },
    { url: '/api/student-dashboard/my-quizzes', body: { data: [], stats: {} } },
    { url: '/api/student-dashboard/practice-quizzes', body: { data: [], categories: [], pagination: null } },
    { url: '/api/student-dashboard/exam-timeline', body: { success: true, data: [] } },
    { url: '/api/student-dashboard/gradebook', body: { success: true, data: { summary: {}, courses: [] } } },
];

/**
 * Render `ui` trong đúng bộ provider của App:
 * AuthProvider > MemoryRouter (AuthProvider nằm ngoài Router như App thật).
 */
export function renderWithProviders(ui, { route = '/', routes = [] } = {}) {
    const fetchMock = mockApi(routes);
    const result = render(
        <AuthProvider>
            <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </AuthProvider>
    );
    return { ...result, fetchMock };
}
