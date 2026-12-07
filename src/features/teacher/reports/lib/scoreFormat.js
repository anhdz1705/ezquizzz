export function toScale10Number(scorePercent, decimals = 2) {
    if (scorePercent === null || scorePercent === undefined || scorePercent === '') return null;
    const numericScore = Number(scorePercent);
    if (!Number.isFinite(numericScore)) return null;
    const factor = 10 ** decimals;
    return Math.round((numericScore / 10) * factor) / factor;
}

export function formatScoreScale10(scorePercent, { withUnit = true, decimals = 2, trimZeros = false } = {}) {
    if (scorePercent === null || scorePercent === undefined || scorePercent === '') return '—';
    const numericScore = Number(scorePercent);
    if (!Number.isFinite(numericScore)) return '—';
    const scaled = numericScore / 10;
    const factor = 10 ** decimals;
    const formatted = trimZeros
        ? String(Math.round(scaled * factor) / factor)
        : scaled.toFixed(decimals);
    return withUnit ? `${formatted}/10` : formatted;
}

export function formatScoreOutOf100(score) {
    return formatScoreScale10(score, { withUnit: true, decimals: 2 });
}
