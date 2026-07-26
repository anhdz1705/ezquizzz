import { API_BASE_URL, request, uploadWithProgress } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

export const getTeacherProfile = () => req(`${API}/profile`);
export const updateTeacherProfile = (data) => req(`${API}/profile`, { method: 'PATCH', body: JSON.stringify(data) });

// Giữ nguyên hành vi upload cũ của teacherService: body không parse được → resolve {},
// gọi onProgress(100) khi thành công, message lỗi giữ nguyên văn.
export const uploadTeacherAvatar = (file, onProgress = () => {}) => uploadWithProgress(`${API}/profile/avatar`, {
    file,
    onProgress,
    resolveEmptyOnParseError: true,
    completeProgressOnSuccess: true,
    errorFallbackMessage: 'Upload ảnh đại diện thất bại.',
    networkErrorMessage: 'Lỗi kết nối server.',
});
