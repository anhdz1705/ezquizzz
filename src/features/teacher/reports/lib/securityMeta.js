export const violationMeta = {
    none: { label: 'Không có', className: 'none' },
    low: { label: 'Thấp', className: 'low' },
    medium: { label: 'Trung bình', className: 'medium' },
    high: { label: 'Cao', className: 'high' },
};

export const securityEventLabel = {
    tab_switch: 'Rời tab trình duyệt',
    copy: 'Sao chép nội dung (Copy)',
    paste: 'Dán nội dung (Paste)',
    blocked_shortcut: 'Nhấn tổ hợp phím bị chặn',
    right_click: 'Nhấp chuột phải',
    fullscreen_exit: 'Thoát chế độ Toàn màn hình',
    window_blur: 'Rời khỏi cửa sổ làm bài',
    window_focus: 'Quay lại cửa sổ làm bài',
    presence_gap: 'Mất tín hiệu kết nối (Heartbeat)',
    concurrent_session: 'Phát hiện đăng nhập thiết bị đồng thời',
    proctor_unlock: 'Giám thị mở khóa / Cho làm tiếp',
    proctor_extend_time: 'Giám thị cộng bù thời gian',
    proctor_force_submit: 'Giám thị thu bài cưỡng chế',
    proctor_bypass_code: 'Giám thị cấp Mã cứu hộ 1 lần',
};

export const SECURITY_EVENT_CATEGORIES = [
    { id: 'all', label: 'Tất cả sự kiện' },
    { id: 'focus', label: 'Rời tab & Màn hình', types: ['tab_switch', 'window_blur', 'window_focus', 'fullscreen_exit'] },
    { id: 'input', label: 'Thao tác cấm', types: ['copy', 'paste', 'right_click', 'blocked_shortcut'] },
    { id: 'network', label: 'Tín hiệu & Thiết bị', types: ['presence_gap', 'concurrent_session'] },
    { id: 'proctor', label: 'Giám thị can thiệp', types: ['proctor_unlock', 'proctor_extend_time', 'proctor_force_submit', 'proctor_bypass_code'] },
];

export function getSecurityEventCategory(eventType) {
    const normalized = String(eventType || '').trim();
    if (['proctor_unlock', 'proctor_extend_time', 'proctor_force_submit', 'proctor_bypass_code'].includes(normalized)) {
        return 'proctor';
    }
    if (['presence_gap', 'concurrent_session'].includes(normalized)) {
        return 'network';
    }
    if (['copy', 'paste', 'right_click', 'blocked_shortcut'].includes(normalized)) {
        return 'input';
    }
    if (['tab_switch', 'window_blur', 'window_focus', 'fullscreen_exit'].includes(normalized)) {
        return 'focus';
    }
    return 'other';
}

export function getSecurityEventTone(event) {
    const type = String(event?.eventType || '');
    if (type.startsWith('proctor_')) {
        return type === 'proctor_force_submit' ? 'danger' : 'proctor';
    }
    if (type === 'window_focus') {
        return 'neutral';
    }
    if (type === 'concurrent_session' || type === 'presence_gap' || type === 'fullscreen_exit' || type === 'tab_switch') {
        return event?.metadata?.counted === false ? 'info' : 'danger';
    }
    if (['copy', 'paste', 'right_click', 'blocked_shortcut', 'window_blur'].includes(type)) {
        return event?.metadata?.counted === false ? 'neutral' : 'warning';
    }
    return 'info';
}

export function formatSecurityEventMetadata(event) {
    const meta = event?.metadata;
    if (!meta || typeof meta !== 'object') return [];

    const chips = [];
    const type = String(event?.eventType || '');

    if (type.startsWith('proctor_')) {
        chips.push({ label: 'Phân loại', value: 'Thao tác điều hành của Giám thị', tone: 'proctor' });
    } else if (meta.counted === true) {
        chips.push({ label: 'Trạng thái', value: 'Tính lỗi vi phạm chính thức', tone: 'danger' });
    } else if (meta.counted === false) {
        chips.push({ label: 'Trạng thái', value: 'Ghi nhận theo dõi (không cộng lỗi)', tone: 'neutral' });
    }

    if (meta.legacy === true) {
        chips.push({ label: 'Nguồn', value: 'Tổng hợp từ bộ đếm phiên thi', tone: 'neutral' });
    }
    if (meta.gapSeconds || meta.durationSeconds || meta.seconds) {
        const sec = Number(meta.gapSeconds ?? meta.durationSeconds ?? meta.seconds ?? 0);
        if (sec > 0) {
            chips.push({ label: 'Thời lượng gián đoạn', value: `${sec} giây`, tone: 'warning' });
        }
    }
    if (meta.addedMinutes || meta.extraMinutes || meta.minutes) {
        const mins = Number(meta.addedMinutes ?? meta.extraMinutes ?? meta.minutes ?? 0);
        if (mins > 0) {
            chips.push({ label: 'Thời gian cộng bù', value: `+${mins} phút`, tone: 'proctor' });
        }
    }
    if (meta.key || meta.shortcut || meta.combo || meta.code) {
        const keyText = [meta.ctrlKey ? 'Ctrl' : '', meta.shiftKey ? 'Shift' : '', meta.altKey ? 'Alt' : '', meta.metaKey ? 'Cmd' : '', meta.key || meta.shortcut || meta.combo || meta.code]
            .filter(Boolean)
            .join(' + ');
        if (keyText) {
            chips.push({ label: 'Phím thao tác', value: keyText, tone: 'warning' });
        }
    }
    if (meta.reason || meta.note || meta.message) {
        chips.push({ label: 'Ghi chú', value: String(meta.reason || meta.note || meta.message), tone: 'info' });
    }
    if (meta.visibilityState) {
        const visLabel = meta.visibilityState === 'hidden' ? 'Ẩn tab (Hidden)' : meta.visibilityState === 'visible' ? 'Hiển thị (Visible)' : String(meta.visibilityState);
        chips.push({ label: 'Trạng thái tab', value: visLabel, tone: 'neutral' });
    }
    if (meta.source && !meta.legacy) {
        const srcMap = {
            visibilitychange: 'Chuyển tab trình duyệt',
            blur: 'Mất tiêu điểm cửa sổ',
            focus: 'Khôi phục tiêu điểm cửa sổ',
            fullscreenchange: 'Thay đổi chế độ toàn màn hình',
            heartbeat: 'Kiểm tra kết nối định kỳ',
        };
        chips.push({ label: 'Nguồn sự kiện', value: srcMap[meta.source] || String(meta.source), tone: 'neutral' });
    }
    if (meta.deviceInfo || meta.userAgent || meta.ip) {
        const deviceVal = meta.deviceInfo || meta.ip;
        if (deviceVal) {
            chips.push({ label: 'Thiết bị / IP', value: String(deviceVal), tone: 'neutral' });
        }
    }

    return chips;
}
