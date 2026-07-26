export function formatDuration(seconds = 0) {
    const safeSeconds = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(safeSeconds / 60);
    const rest = safeSeconds % 60;
    return `${minutes}p ${rest}s`;
}

export function formatDateTime(value) {
    if (!value) return '--';
    return new Date(value).toLocaleString('vi-VN');
}

export function formatNumber(value = 0) {
    return (Number(value) || 0).toLocaleString('vi-VN');
}

export function formatVnd(value = 0) {
    return `${formatNumber(value)}đ`;
}
