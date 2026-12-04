import { API_BASE_URL, request, withQuery } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

// Courses
export const getCourses = (params = {}) => req(withQuery(`${API}/courses`, params));
export const getCourse = (id) => req(`${API}/courses/${id}`);
export const createCourse = (data) => req(`${API}/courses`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const updateCourse = (id, data) => req(`${API}/courses/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
});
export const deleteCourse = (id, force = false) => req(withQuery(`${API}/courses/${id}`, force ? { force: 'true' } : {}), {
    method: 'DELETE',
});

// CLOs
export const getCourseClos = (courseId) => req(`${API}/courses/${courseId}/clos`);
export const createClo = (courseId, data) => req(`${API}/courses/${courseId}/clos`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const updateClo = (id, data) => req(`${API}/clos/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
});
export const deleteClo = (id) => req(`${API}/clos/${id}`, {
    method: 'DELETE',
});
export const reorderClos = (courseId, orderedIds) => req(`${API}/courses/${courseId}/clos/order`, {
    method: 'PUT',
    body: JSON.stringify({ orderedIds }),
});

// Assessment Components
export const getComponents = (courseId) => req(`${API}/courses/${courseId}/components`);
export const getCourseComponents = getComponents;
export const createComponent = (courseId, data) => req(`${API}/courses/${courseId}/components`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const updateComponent = (id, data) => req(`${API}/components/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
});
export const deleteComponent = (id) => req(`${API}/components/${id}`, {
    method: 'DELETE',
});

// Alignment Matrix
export const getCourseAlignment = (courseId) => req(`${API}/courses/${courseId}/alignment`);

// Attainment & Accreditation
export const getCourseAttainment = (courseId, params = {}) => req(withQuery(`${API}/courses/${courseId}/attainment`, params));
export const getCourseClassesComparison = (courseId, params = {}) => req(withQuery(`${API}/courses/${courseId}/classes-comparison`, params));
export const getQuizCloAttainment = (quizId) => req(`${API}/quizzes/${quizId}/clo-report`);
export const exportCourseAttainment = (courseId) => req(`${API}/courses/${courseId}/attainment/export`);

export const downloadCourseAttainmentExcel = async (courseId, courseCode = 'CLO', options = {}) => {
    const { getToken } = await import('@/shared/api/client');
    const token = getToken();
    const query = { format: 'xlsx', ...(options?.classId ? { classId: options.classId } : {}) };
    const url = withQuery(`${API}/courses/${courseId}/attainment/export`, query);
    const response = await fetch(url, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể tải file báo cáo kiểm định.');
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const classSuffix = options?.classCode ? `_${options.classCode}` : '';
    link.href = downloadUrl;
    link.download = `Bao_cao_kiem_dinh_${courseCode}${classSuffix}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};
