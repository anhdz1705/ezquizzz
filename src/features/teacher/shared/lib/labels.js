export const diffLabel = { easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' };

export const BLOOM_LEVELS = [
    { value: 'remember', label: 'C1 - Nhớ (Remember)', shortLabel: 'Nhớ', levelText: 'C1', color: '#64748b' },
    { value: 'understand', label: 'C2 - Hiểu (Understand)', shortLabel: 'Hiểu', levelText: 'C2', color: '#0284c7' },
    { value: 'apply', label: 'C3 - Vận dụng (Apply)', shortLabel: 'Vận dụng', levelText: 'C3', color: '#059669' },
    { value: 'analyze', label: 'C4 - Phân tích (Analyze)', shortLabel: 'Phân tích', levelText: 'C4', color: '#d97706' },
    { value: 'evaluate', label: 'C5 - Đánh giá (Evaluate)', shortLabel: 'Đánh giá', levelText: 'C5', color: '#7c3aed' },
    { value: 'create', label: 'C6 - Sáng tạo (Create)', shortLabel: 'Sáng tạo', levelText: 'C6', color: '#db2777' },
];

export function getBloomInfo(val) {
    if (!val) return null;
    const lower = String(val).toLowerCase();
    return BLOOM_LEVELS.find((b) => b.value === lower) || null;
}

export function getBloomLabel(val) {
    const info = getBloomInfo(val);
    return info ? info.label : val;
}

export function getCategoryLabel(category) {
    if (!category) return '';
    const suffix = category.scope === 'teacher' || category.isPersonal ? ' (cá nhân)' : ' (hệ thống)';
    return `${category.name}${suffix}`;
}

