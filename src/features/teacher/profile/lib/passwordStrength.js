const PASSWORD_STRENGTH_LABELS = ['Chưa nhập', 'Rất yếu', 'Yếu', 'Trung bình', 'Mạnh', 'Rất mạnh'];
const PASSWORD_STRENGTH_COLORS = ['#cbd5e1', '#ef4444', '#f97316', '#eab308', '#22c55e', '#15803d'];

export function getPasswordStrength(password = '') {
    if (!password) {
        return {
            score: 0,
            label: PASSWORD_STRENGTH_LABELS[0],
            color: PASSWORD_STRENGTH_COLORS[0],
            percent: 0,
            hint: 'Nhập mật khẩu mới để xem độ mạnh.',
        };
    }

    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 10) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    score = Math.max(1, score);

    const hint = score >= 4
        ? 'Mật khẩu đủ tốt để sử dụng.'
        : 'Nên có ít nhất 10 ký tự, chữ hoa, số và ký tự đặc biệt.';

    return {
        score,
        label: PASSWORD_STRENGTH_LABELS[score],
        color: PASSWORD_STRENGTH_COLORS[score],
        percent: score * 20,
        hint,
    };
}
