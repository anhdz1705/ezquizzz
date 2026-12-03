import { toBackendUrl } from '@/shared/api/config';

export const numberFormatter = new Intl.NumberFormat('vi-VN');

export function formatNumber(value) {
    return numberFormatter.format(Number(value || 0));
}

export function formatMoney(value) {
    return `${formatNumber(value)}đ`;
}

export function formatDate(value, fallback = 'Chưa có') {
    if (!value) return fallback;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return fallback;
    return date.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function formatDateOnly(value, fallback = 'Chưa có') {
    if (!value) return fallback;
    const raw = String(value).trim();
    const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymd) {
        return `${ymd[3]}/${ymd[2]}/${ymd[1]}`;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return fallback;
    return date.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

export function getInitial(name = '?') {
    return name.trim().charAt(0).toUpperCase() || '?';
}

export function getAvatarUrl(avatar) {
    if (!avatar) return null;
    return avatar.startsWith('/uploads') ? toBackendUrl(avatar) : avatar;
}
