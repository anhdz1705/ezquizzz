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
    community_quiz_submitted: { label: 'Gửi duyệt quiz cộng đồng', tone: 'info' },
    community_quiz_withdrawn: { label: 'Rút quiz cộng đồng', tone: 'danger' },
    community_quiz_approved: { label: 'Duyệt quiz cộng đồng', tone: 'success' },
    community_quiz_rejected: { label: 'Từ chối quiz cộng đồng', tone: 'danger' },
};

const TARGET_TYPE_LABELS = {
    user: 'Người dùng',
    quiz: 'Quiz',
    category: 'Danh mục',
    attempt: 'Lượt thi',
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
