import { API_BASE_URL, request, withQuery } from '@/shared/api/client';

const API = `${API_BASE_URL}/admin`;

const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

// Semesters
export const getAdminSemesters = () => req(`${API}/semesters`);
export const getAdminSemester = (id) => req(`${API}/semesters/${id}`);
export const createAdminSemester = (data) => req(`${API}/semesters`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const updateAdminSemester = (id, data) => req(`${API}/semesters/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
});
export const deleteAdminSemester = (id) => req(`${API}/semesters/${id}`, {
    method: 'DELETE',
});

export const getAdminCourses = () => req(`${API}/courses`);
export const createAdminCourse = (data) => req(`${API}/courses`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const getAvailableTeachers = () => req(`${API}/academic/teachers`);
export const getCourseAssignments = (courseId, semesterId = null) =>
    req(withQuery(`${API}/courses/${courseId}/assignments`, { semester_id: semesterId }));
export const getCourseCloBanks = (courseId) =>
    req(`${API_BASE_URL}/teacher/courses/${courseId}/clo-banks`);
export const assignTeacherToCourse = (courseId, data) => req(`${API}/courses/${courseId}/assignments`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const removeCourseAssignment = (assignmentId) => req(`${API}/academic/assignments/${assignmentId}`, {
    method: 'DELETE',
});

// Master Classes List
export const getAdminClasses = (params = {}) => req(withQuery(`${API}/classes`, params));
export const createAdminClass = (data) => req(`${API_BASE_URL}/teacher/classes`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const updateAdminClass = (id, data) => req(`${API_BASE_URL}/teacher/classes/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
});
export const deleteAdminClass = (id) => req(`${API_BASE_URL}/teacher/classes/${id}`, {
    method: 'DELETE',
});
export const reassignAdminClass = (classId, teacherId) => req(`${API}/classes/${classId}/reassign`, {
    method: 'PATCH',
    body: JSON.stringify({ teacher_id: Number(teacherId) }),
});


// Course updates & deletion for Admin
export const updateAdminCourse = (id, data) => req(`${API_BASE_URL}/teacher/courses/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
});
export const deleteAdminCourse = (id, force = false) => req(withQuery(`${API_BASE_URL}/teacher/courses/${id}`, force ? { force: 'true' } : {}), {
    method: 'DELETE',
});
export const restoreAdminCourse = (id) => updateAdminCourse(id, { status: 'active' });

/**
 * Format tên học kỳ tránh bị lặp năm học (vd: "Học kỳ 1 (2026-2027) (2026-2027)").
 */
export function formatSemesterLabel(s) {
    if (!s) return '';
    const name = (s.name || '').trim();
    const year = (s.academic_year || '').trim();
    if (!name) return year;
    if (!year) return name;
    if (name.includes(year)) return name;
    return `${name} (${year})`;
}

