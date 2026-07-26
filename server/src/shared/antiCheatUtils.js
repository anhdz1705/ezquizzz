const SECURITY_EVENT_TYPES = new Set([
    'tab_switch',
    'copy',
    'right_click',
    'fullscreen_exit',
    'window_blur',
    'window_focus',
    'paste',
    'blocked_shortcut',
]);

const EVENT_COUNT_FIELD = {
    tab_switch: 'tab_switch_count',
    copy: 'copy_count',
    paste: 'copy_count',
    blocked_shortcut: 'copy_count',
    right_click: 'right_click_count',
    fullscreen_exit: 'fullscreen_exits',
};

function toCount(value) {
    return Math.max(Number(value || 0), 0);
}

function normalizeSecurityCounts(counts = {}) {
    return {
        tab_switch_count: toCount(counts.tab_switch_count ?? counts.tabSwitchCount ?? counts.tabSwitches),
        copy_count: toCount(counts.copy_count ?? counts.copyCount),
        right_click_count: toCount(counts.right_click_count ?? counts.rightClickCount ?? counts.rightClicks),
        fullscreen_exits: toCount(counts.fullscreen_exits ?? counts.fullscreenExits),
    };
}

function calculateViolationLevel(counts = {}) {
    const normalized = normalizeSecurityCounts(counts);
    const totalEvents = normalized.tab_switch_count
        + normalized.copy_count
        + normalized.right_click_count
        + normalized.fullscreen_exits;

    if (totalEvents === 0) return 'none';
    if (totalEvents > 5 || normalized.tab_switch_count >= 3 || normalized.fullscreen_exits >= 2) return 'high';
    if (totalEvents >= 3) return 'medium';
    return 'low';
}

function getWarningMessage(level) {
    if (level === 'high') {
        return 'Hệ thống ghi nhận nhiều hành vi bất thường trong quá trình làm bài. Kết quả có thể được giảng viên xem xét.';
    }
    if (level === 'medium') {
        return 'Bạn đã có một số hành vi bất thường. Vui lòng tập trung làm bài.';
    }
    if (level === 'low') {
        return 'Hành vi này đã được ghi nhận vào nhật ký phiên thi.';
    }
    return '';
}

function buildSecuritySummary(counts = {}, violationLevel) {
    const normalized = normalizeSecurityCounts(counts);
    const level = violationLevel || calculateViolationLevel(normalized);

    return {
        tabSwitchCount: normalized.tab_switch_count,
        copyCount: normalized.copy_count,
        rightClickCount: normalized.right_click_count,
        fullscreenExits: normalized.fullscreen_exits,
        totalEvents: normalized.tab_switch_count
            + normalized.copy_count
            + normalized.right_click_count
            + normalized.fullscreen_exits,
        violationLevel: level,
        warningMessage: getWarningMessage(level),
        shouldWarn: level !== 'none',
        shouldAutoSubmit: false,
    };
}

function parseSecurityLog(value) {
    if (Array.isArray(value)) return value;
    if (!value) return [];
    try {
        const parsed = typeof value === 'string' ? JSON.parse(value) : value;
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function sanitizeSecurityMetadata(metadata = {}) {
    if (!metadata || typeof metadata !== 'object') return {};
    const safeMetadata = {};

    Object.entries(metadata).slice(0, 12).forEach(([key, value]) => {
        if (value === undefined) return;
        const safeKey = String(key).slice(0, 60);
        if (typeof value === 'string') {
            safeMetadata[safeKey] = value.slice(0, 240);
        } else if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
            safeMetadata[safeKey] = value;
        } else {
            safeMetadata[safeKey] = JSON.stringify(value).slice(0, 240);
        }
    });

    return safeMetadata;
}

function getMostCommonViolation(counts = {}) {
    const normalized = normalizeSecurityCounts(counts);
    const items = [
        ['tab_switch', normalized.tab_switch_count],
        ['copy', normalized.copy_count],
        ['right_click', normalized.right_click_count],
        ['fullscreen_exit', normalized.fullscreen_exits],
    ].sort((a, b) => b[1] - a[1]);

    return items[0][1] > 0 ? items[0][0] : 'none';
}

module.exports = {
    SECURITY_EVENT_TYPES,
    EVENT_COUNT_FIELD,
    normalizeSecurityCounts,
    calculateViolationLevel,
    buildSecuritySummary,
    parseSecurityLog,
    sanitizeSecurityMetadata,
    getMostCommonViolation,
};
