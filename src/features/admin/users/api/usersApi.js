import { API_BASE_URL, request, withQuery, getToken } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/admin`;

const req = (endpoint, options = {}) => request(`${API_URL}${endpoint}`, {
    fallbackMessage: 'Không thể kết nối đến máy chủ.',
    requireToken: true,
    ...options,
});

export const getAdminUsers = (params = {}) => req(withQuery('/users', params));

export const updateAdminUserStatus = (id, status) => req(`/users/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
});

export const createAdminUser = (userData) => req('/users', {
    method: 'POST',
    body: JSON.stringify(userData),
});

export const resetAdminUserPassword = (id, password = null) => req(`/users/${id}/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ password }),
});

/**
 * Tải file Excel mẫu để nạp danh sách sinh viên.
 */
export const downloadStudentTemplateExcel = async () => {
    const token = getToken();
    const url = `${API_URL}/users/students/template`;
    const response = await fetch(url, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể tải file mẫu Excel.');
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'Mau_Admin_Cap_Tai_Khoan_Sinh_Vien_DAU.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};

/**
 * Đọc và xem trước dữ liệu file Excel nạp sinh viên.
 */
export const previewStudentImportExcel = async (file) => {
    const token = getToken();
    const url = `${API_URL}/users/students/import-preview`;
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
        throw new Error(result.message || 'Lỗi khi kiểm tra dữ liệu file Excel.');
    }
    return result;
};

/**
 * Thực thi nạp hàng loạt sinh viên.
 */
export const executeStudentImport = async ({ rows, onConflict = 'skip', defaultCohortClass = '' }) => {
    return req('/users/students/import-execute', {
        method: 'POST',
        body: JSON.stringify({ rows, onConflict, defaultCohortClass }),
    });
};

/**
 * Tải phiếu cấp tài khoản & mật khẩu tạm thời dạng file Excel (.xlsx).
 */
export const downloadStudentVouchersExcel = async (credentials, cohortClass = 'K22') => {
    const token = getToken();
    const url = `${API_URL}/users/students/export-vouchers`;

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
            credentials,
            title: 'PHIẾU BÀN GIAO TÀI KHOẢN VÀ MẬT KHẨU SINH VIÊN',
            cohortClass,
        }),
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể xuất phiếu tài khoản.');
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `Phieu_cap_tai_khoan_sinh_vien_${cohortClass || 'toan_truong'}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};

/**
 * Tải file Excel mẫu để nạp danh sách giảng viên.
 */
export const downloadTeacherTemplateExcel = async () => {
    const token = getToken();
    const url = `${API_URL}/users/teachers/template`;
    const response = await fetch(url, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể tải file mẫu Excel giảng viên.');
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'Mau_Admin_Cap_Tai_Khoan_Giang_Vien_DAU.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};

/**
 * Đọc và xem trước dữ liệu file Excel nạp giảng viên.
 */
export const previewTeacherImportExcel = async (file) => {
    const token = getToken();
    const url = `${API_URL}/users/teachers/import-preview`;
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
        throw new Error(result.message || 'Lỗi khi kiểm tra dữ liệu file Excel giảng viên.');
    }
    return result;
};

/**
 * Thực thi nạp hàng loạt giảng viên.
 */
export const executeTeacherImport = async ({ rows, onConflict = 'skip', defaultDepartment = '' }) => {
    return req('/users/teachers/import-execute', {
        method: 'POST',
        body: JSON.stringify({ rows, onConflict, defaultDepartment }),
    });
};

/**
 * Tải phiếu cấp tài khoản & mật khẩu tạm thời cho giảng viên dạng file Excel (.xlsx).
 */
export const downloadTeacherVouchersExcel = async (credentials, department = '') => {
    const token = getToken();
    const url = `${API_URL}/users/teachers/export-vouchers`;

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
            credentials,
            title: 'PHIẾU BÀN GIAO TÀI KHOẢN VÀ MẬT KHẨU GIẢNG VIÊN',
            department,
        }),
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể xuất phiếu tài khoản giảng viên.');
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `Phieu_cap_tai_khoan_giang_vien_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};
