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

module.exports = {
    roundOneDecimal,
    percentChange,
    pointChange,
};
