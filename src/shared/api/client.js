/**
 * HTTP client dùng chung cho các feature API.
 *
 * Đây là SUPERSET của các bản request()/authHeaders() đang bị copy-paste trong
 * src/services/*.js — các option tồn tại để giữ NGUYÊN hành vi của từng role
 * khi feature API thay thế service cũ (PR move-only không được đổi hành vi):
 *
 *   - `strictJson: true`   → ném SyntaxError khi body không phải JSON
 *                            (teacherService/studentDashboardService hiện tại);
 *                            mặc định false → parse lỗi thành {} (adminService,
 *                            notificationService).
 *   - `requireToken: true` → luôn gửi header Authorization kể cả khi chưa có
 *                            token ("Bearer null" — hành vi hiện tại của
 *                            teacherService); mặc định chỉ gửi khi có token
 *                            (studentDashboardService).
 *   - `withQuery(..., { skipAll: true })` → bỏ giá trị 'all' khỏi query string
 *                            (teacherService); adminService giữ 'all'.
 *
 * Các shim này sẽ được đánh giá lại ở PR cleanup cuối (chỉ ảnh hưởng error-path).
 */
import { API_BASE_URL } from './config';
import {
    getAccessToken,
    getSessionUser,
    refreshSession,
} from './sessionCoordinator';

export { API_BASE_URL };

export function getToken() {
    return getAccessToken();
}

export function authHeaders({ json = true, requireToken = false } = {}) {
    const headers = {};
    const token = getToken();
    if (token || requireToken) headers.Authorization = `Bearer ${token}`;
    if (json) headers['Content-Type'] = 'application/json';
    return headers;
}

export function withQuery(url, params = {}, { skipAll = false } = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '') return;
        if (skipAll && value === 'all') return;
        query.set(key, String(value));
    });
    const queryString = query.toString();
    return queryString ? `${url}?${queryString}` : url;
}

export async function request(url, {
    fallbackMessage = 'Lỗi kết nối server',
    strictJson = false,
    requireToken = false,
    headers,
    skipAuthRefresh = false,
    ...options
} = {}) {
    const staleToken = getToken();
    const buildHeaders = () => {
        if (!headers) return authHeaders({ requireToken });
        const nextHeaders = { ...headers };
        if (requireToken || nextHeaders.Authorization || nextHeaders.authorization) {
            delete nextHeaders.authorization;
            nextHeaders.Authorization = `Bearer ${getToken()}`;
        }
        return nextHeaders;
    };
    let response = await fetch(url, {
        headers: buildHeaders(),
        ...options,
    });
    if (
        response.status === 401
        && !skipAuthRefresh
        && staleToken
        && getSessionUser()
        && !String(url).includes('/auth/')
    ) {
        try {
            await refreshSession({ staleToken });
            response = await fetch(url, {
                headers: buildHeaders(),
                ...options,
            });
        } catch {
            // Phản hồi 401 ban đầu vẫn được ánh xạ theo hợp đồng lỗi của caller.
        }
    }
    const data = strictJson
        ? await response.json()
        : await response.json().catch(() => ({}));

    if (!response.ok) {
        const error = new Error(data.message || fallbackMessage);
        error.status = response.status;
        error.code = data.code;
        error.data = data;
        error.response = data;
        error.subscription = data.subscription;
        error.limitType = data.limitType;
        throw error;
    }

    return data;
}

/**
 * Upload file qua XHR để có tiến trình (fetch chưa hỗ trợ upload progress).
 * Hai biến thể hành vi hiện có được giữ qua option:
 *   - teacherService:       resolveEmptyOnParseError + completeProgressOnSuccess
 *   - studentDashboardService: mặc định (reject khi body không parse được)
 */
export function uploadWithProgress(url, {
    file,
    field = 'avatar',
    onProgress,
    resolveEmptyOnParseError = false,
    completeProgressOnSuccess = false,
    invalidResponseMessage = 'Phản hồi upload không hợp lệ.',
    errorFallbackMessage = 'Upload thất bại.',
    networkErrorMessage = 'Lỗi kết nối server.',
} = {}) {
    return new Promise((resolve, reject) => {
        const formData = new FormData();
        formData.append(field, file);

        const xhr = new XMLHttpRequest();
        xhr.open('POST', url);

        const token = getToken();
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

        xhr.upload.onprogress = (event) => {
            if (!event.lengthComputable || !onProgress) return;
            onProgress(Math.round((event.loaded / event.total) * 100));
        };

        xhr.onload = () => {
            let data;
            try {
                data = JSON.parse(xhr.responseText || '{}');
            } catch {
                if (!resolveEmptyOnParseError) {
                    reject(new Error(invalidResponseMessage));
                    return;
                }
                data = {};
            }

            if (xhr.status >= 200 && xhr.status < 300) {
                if (completeProgressOnSuccess && onProgress) onProgress(100);
                resolve(data);
                return;
            }

            reject(new Error(data.message || errorFallbackMessage));
        };

        xhr.onerror = () => reject(new Error(networkErrorMessage));
        xhr.send(formData);
    });
}
