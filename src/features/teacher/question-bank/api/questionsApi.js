import { API_BASE_URL, getToken, request, withQuery } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

// Giữ nguyên hành vi teacherService: strictJson + luôn gửi Authorization.
const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

export const getQuestions = (params = {}) => req(withQuery(`${API}/questions`, params));
export const getQuestion = (id) => req(`${API}/questions/${id}`);
export const createQuestion = (data) => req(`${API}/questions`, { method: 'POST', body: JSON.stringify(data) });
export const uploadQuestionImage = async (file) => {
    const token = getToken();
    const formData = new FormData();
    formData.append('image', file);

    const response = await fetch(`${API}/questions/upload-image`, {
        method: 'POST',
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(result.message || 'Không thể tải lên hình ảnh minh họa.');
        error.status = response.status;
        throw error;
    }
    return result;
};
export const bulkCreateQuestions = (data) => req(`${API}/questions/bulk-create`, { method: 'POST', body: JSON.stringify(data) });
export const bulkAssignClo = (data) => req(`${API}/questions/bulk-assign-clo`, { method: 'POST', body: JSON.stringify(data) });

export const downloadQuestionImportTemplate = async (courseId = null) => {
    const token = getToken();
    const qs = courseId ? `?course_id=${encodeURIComponent(courseId)}` : '';
    const url = `${API}/questions/import-template${qs}`;
    const response = await fetch(url, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể tải file Excel mẫu.');
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'mau_nhap_cau_hoi_clo.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};

export const importQuestionsExcel = async (file, options = {}) => {
    const token = getToken();
    const qs = options.courseId ? `?course_id=${encodeURIComponent(options.courseId)}` : '';
    const url = `${API}/questions/import-excel${qs}`;
    const body = typeof file?.arrayBuffer === 'function' ? await file.arrayBuffer() : file;

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body,
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(result.message || 'Lỗi khi nhập câu hỏi từ file Excel.');
        error.status = response.status;
        throw error;
    }
    return result;
};

export const updateQuestion = (id, data) => req(`${API}/questions/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteQuestion = (id) => req(`${API}/questions/${id}`, { method: 'DELETE' });
export const bulkDeleteQuestions = (data) => req(`${API}/questions/bulk-delete`, { method: 'POST', body: JSON.stringify(data) });
export const generateQuestionsWithAI = (data, options = {}) => req(`${API}/ai/generate-questions`, { method: 'POST', body: JSON.stringify(data), ...options });
export const getMyAssignments = () => req(`${API}/my-assignments`);
export const getCourseCloBanks = (courseId) => req(`${API}/courses/${courseId}/clo-banks`);
export const reviewQuestion = (id, data) => req(`${API}/questions/${id}/review`, { method: 'POST', body: JSON.stringify(data) });
export const bulkReviewQuestions = (data) => req(`${API}/questions/bulk-review`, { method: 'POST', body: JSON.stringify(data) });
