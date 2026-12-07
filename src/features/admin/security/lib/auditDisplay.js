const ACTION_META = {
    admin_2fa_setup_started: { label: 'Bắt đầu thiết lập 2FA', tone: 'info' },
    admin_2fa_enabled: { label: 'Kích hoạt 2FA', tone: 'success' },
    admin_2fa_disabled: { label: 'Vô hiệu hóa 2FA', tone: 'danger' },
    user_created: { label: 'Tạo người dùng', tone: 'success' },
    user_locked: { label: 'Khóa tài khoản', tone: 'danger' },
    user_status_updated: { label: 'Cập nhật trạng thái tài khoản', tone: 'info' },
    category_created: { label: 'Tạo danh mục', tone: 'success' },
    category_updated: { label: 'Cập nhật danh mục', tone: 'info' },
    category_archived: { label: 'Ẩn danh mục', tone: 'danger' },
    category_deleted: { label: 'Xóa danh mục', tone: 'danger' },
    quiz_created: { label: 'Tạo bài thi', tone: 'success' },
    attempt_submitted: { label: 'Nộp bài thi', tone: 'info' },
    admin_course_created: { label: 'Tạo học phần', tone: 'success' },
    admin_semester_created: { label: 'Tạo học kỳ', tone: 'success' },
    admin_semester_status_updated: { label: 'Cập nhật trạng thái học kỳ', tone: 'info' },
    admin_semester_deleted: { label: 'Xóa học kỳ', tone: 'danger' },
    admin_assignment_created: { label: 'Phân công giảng dạy', tone: 'info' },
    admin_assignment_removed: { label: 'Gỡ phân công giảng dạy', tone: 'danger' },
    admin_class_reassigned: { label: 'Điều chuyển giảng viên lớp', tone: 'info' },
    admin_created_user: { label: 'Tạo tài khoản người dùng', tone: 'success' },
    admin_reset_user_password: { label: 'Cấp lại mật khẩu người dùng', tone: 'info' },
    admin_batch_import_students: { label: 'Nạp danh sách sinh viên (Excel)', tone: 'success' },
    admin_batch_import_teachers: { label: 'Nạp danh sách giảng viên (Excel)', tone: 'success' },
    proctor_unlock_resume: { label: 'Mở khóa máy thí sinh', tone: 'info' },
    proctor_unlock_attempt: { label: 'Mở khóa máy thí sinh', tone: 'info' },
    proctor_extend_time: { label: 'Cộng thêm giờ thi', tone: 'info' },
    proctor_force_submit: { label: 'Thu bài cưỡng bức', tone: 'danger' },
    proctor_invalidate_attempt: { label: 'Vô hiệu hóa lượt thi', tone: 'danger' },
    proctor_issue_bypass_code: { label: 'Cấp mã cứu hộ phòng thi', tone: 'info' },
};

const TARGET_TYPE_LABELS = {
    user: 'Người dùng',
    users: 'Danh sách người dùng',
    quiz: 'Bài thi',
    category: 'Danh mục',
    attempt: 'Lượt thi',
    course: 'Học phần',
    semester: 'Học kỳ',
    class: 'Lớp học phần',
    assignment: 'Phân công giảng dạy',
};

const ROLE_META = {
    admin: { label: 'Quản trị viên', tone: 'admin' },
    teacher: { label: 'Giảng viên', tone: 'teacher' },
    student: { label: 'Sinh viên', tone: 'student' },
};

function getFallbackTone(action) {
    if (/(enabled|created|approved|success)$/i.test(action)) return 'success';
    if (/(disabled|deleted|rejected|locked|failed|withdrawn|archived)$/i.test(action)) return 'danger';
    if (/(started|updated|submitted)$/i.test(action)) return 'info';
    return 'neutral';
}

export function getAuditActionMeta(action = '') {
    const normalized = String(action || '').trim().toLowerCase();
    if (ACTION_META[normalized]) return ACTION_META[normalized];
    const fallbackLabel = normalized
        ? normalized.replaceAll('_', ' ').replace(/^./, (character) => character.toUpperCase())
        : 'Hoạt động hệ thống';
    return { label: fallbackLabel, tone: getFallbackTone(normalized) };
}

export function getAuditRoleMeta(role = '') {
    const normalizedRole = String(role || '').trim().toLowerCase();
    return ROLE_META[normalizedRole] || null;
}

export function getAuditTarget(log = {}) {
    const details = log.details && typeof log.details === 'object' ? log.details : {};
    const targetType = String(log.targetType || '').toLowerCase();
    const typeLabel = TARGET_TYPE_LABELS[targetType] || log.targetType || 'Đối tượng';
    const snapshotLabel = details.name || details.title || details.email || '';
    const label = log.targetName || snapshotLabel;
    const identifier = log.targetId ? `${typeLabel} #${log.targetId}` : typeLabel;

    if (label) {
        const description = log.targetEmail && log.targetEmail !== label
            ? log.targetEmail
            : identifier;
        return { label, description };
    }
    return { label: identifier, description: '' };
}

const LOCAL_IP_ADDRESSES = new Set([
    '::1',
    '0:0:0:0:0:0:0:1',
    '127.0.0.1',
    '::ffff:127.0.0.1',
]);

export function getAuditIpDisplay(ipAddress) {
    const rawAddress = String(ipAddress || '').trim();
    if (!rawAddress) return { label: 'Không xác định', isLocal: false };

    const normalizedAddress = rawAddress.toLowerCase();
    if (LOCAL_IP_ADDRESSES.has(normalizedAddress)) {
        return { label: 'Thiết bị cục bộ', isLocal: true };
    }

    const mappedIpv4 = normalizedAddress.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
    return {
        label: mappedIpv4?.[1] || rawAddress,
        isLocal: false,
    };
}

function toValidDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function getAuditDateKey(value) {
    const date = toValidDate(value);
    if (!date) return 'unknown';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function formatAuditTime(value) {
    const date = toValidDate(value);
    if (!date) return '—';
    return date.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    });
}

export function formatAuditDateGroup(value, now = new Date()) {
    const date = toValidDate(value);
    if (!date) return 'Không rõ thời gian';

    const dateKey = getAuditDateKey(date);
    const todayKey = getAuditDateKey(now);
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const formattedDate = date.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });

    if (dateKey === todayKey) return `Hôm nay, ${formattedDate}`;
    if (dateKey === getAuditDateKey(yesterday)) return `Hôm qua, ${formattedDate}`;
    return `Ngày ${formattedDate}`;
}
