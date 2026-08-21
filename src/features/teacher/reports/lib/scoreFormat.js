export function formatScoreOutOf100(score) {
    if (score === null || score === undefined || score === '') return '—';
    const numericScore = Number(score);
    return Number.isFinite(numericScore) ? `${numericScore.toFixed(2)}/100` : '—';
}
