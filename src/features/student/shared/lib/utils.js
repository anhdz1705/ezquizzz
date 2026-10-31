export function safeNumber(value, fallback = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

export function percentToScale10(scorePercent) {
    const raw = safeNumber(scorePercent, 0);
    return Math.round((raw / 10) * 10) / 10;
}

export function formatScore10(scorePercent) {
    const val = percentToScale10(scorePercent);
    if (val === 10) return '10';
    return val.toFixed(1);
}

export function formatScore10WithMax(scorePercent) {
    return `${formatScore10(scorePercent)}/10`;
}

export function normalizeCode(value = '') {
    return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
}

export function getInitials(name = 'SV') {
    const parts = String(name || 'SV').trim().split(/\s+/).filter(Boolean);
    return (parts.length ? parts.slice(-2).map((part) => part[0]).join('') : 'SV').toUpperCase();
}

export function getGreetingParams() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) {
        return { text: 'Chào buổi sáng', emoji: '☀️', gradient: 'linear-gradient(135deg, #f59e0b, #ea580c)' };
    }
    if (hour >= 12 && hour < 18) {
        return { text: 'Chào buổi chiều', emoji: '🌤️', gradient: 'linear-gradient(135deg, #0ea5e9, #2563eb)' };
    }
    return { text: 'Chào buổi tối', emoji: '🌙', gradient: 'linear-gradient(135deg, #8b5cf6, #d946ef)' };
}
