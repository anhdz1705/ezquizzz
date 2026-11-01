export const ROLE_LABELS = {
    admin: 'Admin',
    teacher: 'Giảng viên',
    student: 'Sinh viên',
};

export const STATUS_LABELS = {
    active: 'Đang hoạt động',
    locked: 'Đã khóa',
    inactive: 'Tạm ngưng',
};

export const PAYMENT_STATUS = {
    success: { label: 'Thành công', className: 'admin-badge--active' },
    pending: { label: 'Chờ xử lý', className: 'admin-badge--pending' },
    failed: { label: 'Thất bại', className: 'admin-badge--rejected' },
    expired: { label: 'Hết hạn', className: 'admin-badge--inactive' },
    cancelled: { label: 'Đã hủy', className: 'admin-badge--inactive' },
};

export const COMMUNITY_STATUS = {
    pending: { label: 'Chờ duyệt', className: 'admin-badge--pending' },
    approved: { label: 'Đang công khai', className: 'admin-badge--approved' },
    rejected: { label: 'Cần chỉnh sửa', className: 'admin-badge--rejected' },
    withdrawn: { label: 'Đã rút', className: 'admin-badge--inactive' },
};
