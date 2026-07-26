export const diffLabel = { easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' };

export function getCategoryLabel(category) {
    const suffix = category.scope === 'teacher' || category.isPersonal ? ' (cá nhân)' : ' (hệ thống)';
    return `${category.name}${suffix}`;
}
