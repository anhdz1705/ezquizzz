// Helper số học cho báo cáo giảng viên — move nguyên văn từ teacherController (ARCH-019).

function roundOneDecimal(value) {
    return Math.round((Number(value) || 0) * 10) / 10;
}

function percentChange(current, previous) {
    const currentValue = Number(current) || 0;
    const previousValue = Number(previous) || 0;
    if (previousValue === 0) return currentValue === 0 ? 0 : 100;
    return roundOneDecimal(((currentValue - previousValue) / Math.abs(previousValue)) * 100);
}

function pointChange(current, previous) {
    return roundOneDecimal((Number(current) || 0) - (Number(previous) || 0));
}

function toDateOnly(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function addDays(date, amount) {
    const next = new Date(date);
    next.setDate(next.getDate() + amount);
    return next;
}

function parseDateOnly(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (
        date.getFullYear() !== Number(match[1])
        || date.getMonth() !== Number(match[2]) - 1
        || date.getDate() !== Number(match[3])
    ) return null;
    return date;
}

function resolveReportWindow({ period = 'month', startDate, endDate } = {}, now = new Date()) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (period === 'all') {
        return {
            period: 'all',
            isAllTime: true,
            currentStart: null,
            currentEnd: null,
            previousStart: null,
            previousEnd: null,
            comparisonLabel: 'Toàn bộ học kỳ',
        };
    }

    if (period === '7d') {
        const currentStart = addDays(today, -6);
        const currentEnd = addDays(today, 1);
        return {
            period: '7d',
            currentStart: toDateOnly(currentStart),
            currentEnd: toDateOnly(currentEnd),
            previousStart: toDateOnly(addDays(currentStart, -7)),
            previousEnd: toDateOnly(currentStart),
            comparisonLabel: 'so với 7 ngày trước',
        };
    }

    if (period === 'custom') {
        const parsedStart = parseDateOnly(startDate);
        const parsedEnd = parseDateOnly(endDate);
        if (parsedStart && parsedEnd && parsedStart <= parsedEnd) {
            const currentEnd = addDays(parsedEnd, 1);
            const durationDays = Math.round((currentEnd - parsedStart) / 86400000);
            return {
                period: 'custom',
                currentStart: toDateOnly(parsedStart),
                currentEnd: toDateOnly(currentEnd),
                previousStart: toDateOnly(addDays(parsedStart, -durationDays)),
                previousEnd: toDateOnly(parsedStart),
                comparisonLabel: 'so với kỳ trước',
            };
        }
    }

    const currentStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const currentEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const previousStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    return {
        period: 'month',
        currentStart: toDateOnly(currentStart),
        currentEnd: toDateOnly(currentEnd),
        previousStart: toDateOnly(previousStart),
        previousEnd: toDateOnly(currentStart),
        comparisonLabel: 'so với tháng trước',
    };
}

module.exports = {
    roundOneDecimal,
    percentChange,
    pointChange,
    resolveReportWindow,
};
