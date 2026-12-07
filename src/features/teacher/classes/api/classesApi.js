import { API_BASE_URL, request, withQuery, getToken } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

// Semesters
export const getActiveSemesters = () => req(`${API}/semesters`);

// Classes
export const getTeacherClasses = (params = {}) => req(withQuery(`${API}/classes`, params));
export const getClassById = (id) => req(`${API}/classes/${id}`);
export const createClass = (data) => req(`${API}/classes`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const updateClass = (id, data) => req(`${API}/classes/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
});
export const deleteClass = (id) => req(`${API}/classes/${id}`, {
    method: 'DELETE',
});

// Class Students / Enrollments
export const lookupStudentByCode = (studentCode, classId = null) =>
    req(withQuery(`${API}/classes/students/lookup`, { student_code: studentCode, class_id: classId }));
export const getClassStudents = (classId, params = {}) => req(withQuery(`${API}/classes/${classId}/students`, params));
export const addStudentToClass = (classId, data) => req(`${API}/classes/${classId}/students`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const updateClassStudent = (classId, enrollmentId, data) => req(`${API}/classes/${classId}/students/${enrollmentId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
});
export const removeClassStudent = (classId, enrollmentId) => req(`${API}/classes/${classId}/students/${enrollmentId}`, {
    method: 'DELETE',
});

// Excel Roster Template & Ingestion
export const downloadRosterTemplateExcel = async (classCode = '') => {
    const token = getToken();
    const query = classCode ? `?class_code=${encodeURIComponent(classCode)}` : '';
    const url = `${API}/classes/roster/template${query}`;
    const response = await fetch(url, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể tải file mẫu Excel.');
    }

    const safeCode = String(classCode || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = safeCode
        ? `Mau_GV_Danh_Sach_Lop_Hoc_Phan_${safeCode}.xlsx`
        : 'Mau_GV_Danh_Sach_Lop_Hoc_Phan_DAU.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};

export const importRosterExcel = async (classId, file) => {
    const token = getToken();
    const url = `${API}/classes/${classId}/roster/import`;
    const arrayBuffer = await file.arrayBuffer();

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: arrayBuffer,
    });

    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.message || 'Lỗi khi nạp danh sách sinh viên.');
    }
    return result;
};

// Handout Credentials & Password Reset
export const downloadRosterCredentialsExcel = async (classId, classCode = 'Lop') => {
    const token = getToken();
    const url = `${API}/classes/${classId}/roster/credentials`;
    const response = await fetch(url, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể tải phiếu bàn giao tài khoản.');
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `Phieu_ban_giao_tai_khoan_${classCode}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};

export const resetClassStudentPassword = (classId, enrollmentId, payload = {}) =>
    req(`${API}/classes/${classId}/students/${enrollmentId}/reset-password`, {
        method: 'POST',
        body: JSON.stringify(payload || {}),
    });

// Class OBE Attainment & Gradebook Export
export const getClassAttainment = (classId) => req(`${API}/classes/${classId}/attainment`);

export const downloadClassGradebookExcel = async (classId, classCode = 'Lop') => {
    const token = getToken();
    const url = `${API}/classes/${classId}/gradebook/export`;
    const response = await fetch(url, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể tải bảng điểm khảo thí.');
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `Bang_diem_khao_thi_${classCode}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};

export const getCourseClassesComparison = (courseId, params = {}) =>
    req(withQuery(`${API}/courses/${courseId}/classes-comparison`, params));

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

