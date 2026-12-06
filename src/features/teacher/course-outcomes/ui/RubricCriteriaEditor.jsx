import { useMemo, useState } from 'react';
import {
    AlertCircle,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Layers,
    Lock,
    Plus,
    Trash2,
} from 'lucide-react';
import './RubricCriteriaEditor.css';

const DEFAULT_RUBRIC_LEVELS = [
    {
        level: 1,
        code: 'L1',
        label: 'Mức 1 - Chưa đạt',
        min_percent: 0,
        max_percent: 49.99,
        tone: 'danger',
        description: 'Chưa nắm vững kiến thức nền tảng và chưa đạt ngưỡng tối thiểu của tiêu chí.',
    },
    {
        level: 2,
        code: 'L2',
        label: 'Mức 2 - Đạt yêu cầu',
        min_percent: 50,
        max_percent: 69.99,
        tone: 'warning',
        description: 'Đạt ngưỡng tối thiểu, nắm được kiến thức cơ bản nhưng vận dụng còn hạn chế.',
    },
    {
        level: 3,
        code: 'L3',
        label: 'Mức 3 - Khá / Đạt chuẩn',
        min_percent: 70,
        max_percent: 84.99,
        tone: 'info',
        description: 'Hiểu rõ bản chất và vận dụng tốt kiến thức để giải quyết các câu hỏi chuẩn.',
    },
    {
        level: 4,
        code: 'L4',
        label: 'Mức 4 - Giỏi / Xuất sắc',
        min_percent: 85,
        max_percent: 100,
        tone: 'success',
        description: 'Làm chủ hoàn toàn nội dung tiêu chí, xử lý chính xác các câu hỏi vận dụng cao.',
    },
];

const TONE_STYLES = {
    danger: { bg: '#fef2f2', border: '#fecaca', text: '#991b1b', badgeBg: '#fee2e2', badgeText: '#b91c1c' },
    warning: { bg: '#fffbeb', border: '#fde68a', text: '#92400e', badgeBg: '#fef3c7', badgeText: '#b45309' },
    info: { bg: '#eff6ff', border: '#bfdbfe', text: '#1e40af', badgeBg: '#dbeafe', badgeText: '#1d4ed8' },
    success: { bg: '#ecfdf5', border: '#a7f3d0', text: '#065f46', badgeBg: '#d1fae5', badgeText: '#047857' },
};

function normalizeLevels(rawLevels) {
    let parsed = rawLevels;
    if (typeof parsed === 'string') {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            parsed = null;
        }
    }
    if (!Array.isArray(parsed) || parsed.length < 2) {
        return DEFAULT_RUBRIC_LEVELS.map((l) => ({ ...l }));
    }
    const tones = ['danger', 'warning', 'info', 'success'];
    return parsed
        .map((item, idx) => ({
            level: Number(item?.level || idx + 1),
            code: String(item?.code || `L${idx + 1}`).trim(),
            label: String(item?.label || `Mức ${idx + 1}`).trim(),
            min_percent: Number(item?.min_percent ?? 0),
            max_percent: Number(item?.max_percent ?? 100),
            tone: item?.tone || tones[Math.min(idx, tones.length - 1)],
            description: String(item?.description || '').trim(),
        }))
        .sort((a, b) => a.level - b.level);
}

export default function RubricCriteriaEditor({
    criteria = [],
    clos = [],
    onChange,
    readOnly = false,
    componentName = '',
}) {
    const [expandedIds, setExpandedIds] = useState(() => ({}));

    const list = useMemo(() => (Array.isArray(criteria) ? criteria : []), [criteria]);
    const totalWeight = useMemo(
        () => Math.round(list.reduce((sum, c) => sum + (Number(c?.weight) || 0), 0) * 100) / 100,
        [list]
    );
    const isWeightValid = list.length === 0 || Math.abs(totalWeight - 100) <= 0.05;
    const cloById = useMemo(() => new Map((clos || []).map((c) => [Number(c.id), c])), [clos]);

    const toggleExpand = (id) => {
        setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    if (readOnly) {
        return (
            <div
                style={{
                    border: '1px solid #cbd5e1',
                    borderRadius: 12,
                    background: '#ffffff',
                    overflow: 'hidden',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 8,
                        padding: '10px 14px',
                        background: '#f8fafc',
                        borderBottom: '1px solid #e2e8f0',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <Layers size={15} style={{ color: '#2563eb' }} />
                        <strong style={{ fontSize: 13.5, color: '#0f172a' }}>
                            Ma trận Rubric đánh giá bài thi ({list.length} tiêu chí · Chấm tự động theo CLO)
                        </strong>
                        {componentName && (
                            <span
                                style={{
                                    fontSize: 11.5,
                                    fontWeight: 600,
                                    color: '#334155',
                                    background: '#e2e8f0',
                                    padding: '2px 8px',
                                    borderRadius: 999,
                                }}
                            >
                                {componentName}
                            </span>
                        )}
                    </div>
                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: '#4338ca',
                            background: '#eef2ff',
                            border: '1px solid #c7d2fe',
                            padding: '3px 9px',
                            borderRadius: 999,
                        }}
                        title="Rubric do Phòng Đào tạo / Admin thiết lập trong Đề cương Học phần để đảm bảo thống nhất chấm điểm."
                    >
                        <Lock size={12} />
                        Khóa theo đề cương Học phần (Admin thiết lập)
                    </span>
                </div>

                {list.length === 0 ? (
                    <div style={{ padding: '14px 16px', fontSize: 12.5, color: '#64748b' }}>
                        Thành phần đánh giá này chưa khai báo tiêu chí Rubric riêng. Hệ thống sẽ tự động xếp loại 4 mức theo chuẩn học phần.
                    </div>
                ) : (
                    <div className="rubric-readonly-wrap">
                        <table className="rubric-readonly-table">
                            <thead>
                                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                                    <th style={{ textAlign: 'left', padding: '8px 10px', minWidth: 190 }}>
                                        Tiêu chí &amp; CLO
                                    </th>
                                    <th style={{ textAlign: 'center', padding: '8px 8px', width: 72 }}>Trọng số</th>
                                    <th style={{ textAlign: 'left', padding: '8px 10px', minWidth: 150, color: '#b91c1c' }}>
                                        Mức 1 (Chưa đạt)
                                    </th>
                                    <th style={{ textAlign: 'left', padding: '8px 10px', minWidth: 150, color: '#b45309' }}>
                                        Mức 2 (Đạt YC)
                                    </th>
                                    <th style={{ textAlign: 'left', padding: '8px 10px', minWidth: 150, color: '#1d4ed8' }}>
                                        Mức 3 (Khá)
                                    </th>
                                    <th style={{ textAlign: 'left', padding: '8px 10px', minWidth: 150, color: '#047857' }}>
                                        Mức 4 (Giỏi / XS)
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {list.map((crit, idx) => {
                                    const lvls = normalizeLevels(crit.levels);
                                    return (
                                        <tr key={crit.id || idx} style={{ borderBottom: '1px solid #f1f5f9', verticalAlign: 'top' }}>
                                            <td className="rubric-cell-title" style={{ padding: '9px 10px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', marginBottom: 3 }}>
                                                    <span
                                                        style={{
                                                            fontSize: 10.5,
                                                            fontWeight: 700,
                                                            padding: '1px 6px',
                                                            borderRadius: 5,
                                                            background: '#eff6ff',
                                                            color: '#1d4ed8',
                                                            border: '1px solid #bfdbfe',
                                                        }}
                                                    >
                                                        {crit.code || `TC${idx + 1}`}
                                                    </span>
                                                    {crit.clo_code ? (
                                                        <span
                                                            style={{
                                                                fontSize: 10.5,
                                                                fontWeight: 700,
                                                                padding: '1px 6px',
                                                                borderRadius: 5,
                                                                background: '#ecfdf5',
                                                                color: '#047857',
                                                                border: '1px solid #a7f3d0',
                                                            }}
                                                        >
                                                            {crit.clo_code}
                                                        </span>
                                                    ) : (
                                                        <span
                                                            style={{
                                                                fontSize: 10.5,
                                                                fontWeight: 600,
                                                                padding: '1px 6px',
                                                                borderRadius: 5,
                                                                background: '#f1f5f9',
                                                                color: '#475569',
                                                            }}
                                                        >
                                                            Tổng bài
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ fontWeight: 600, color: '#0f172a', lineHeight: 1.4 }}>
                                                    {crit.title}
                                                </div>
                                            </td>
                                            <td className="rubric-cell-weight" style={{ padding: '9px 8px', textAlign: 'center', fontWeight: 700, color: '#1e40af' }}>
                                                {Number(crit.weight || 0).toFixed(0)}%
                                            </td>
                                            {[0, 1, 2, 3].map((lvlIdx) => {
                                                const lvl = lvls[lvlIdx];
                                                const fallbackLabels = ['Mức 1 (Chưa đạt)', 'Mức 2 (Đạt YC)', 'Mức 3 (Khá)', 'Mức 4 (Giỏi / XS)'];
                                                if (!lvl) {
                                                    return (
                                                        <td
                                                            key={lvlIdx}
                                                            className="rubric-cell-level"
                                                            data-level-label={fallbackLabels[lvlIdx]}
                                                            style={{ padding: '9px 10px', color: '#94a3b8' }}
                                                        >
                                                            —
                                                        </td>
                                                    );
                                                }
                                                const st = TONE_STYLES[lvl.tone] || TONE_STYLES.info;
                                                return (
                                                    <td
                                                        key={lvlIdx}
                                                        className="rubric-cell-level"
                                                        data-level-label={lvl.label || fallbackLabels[lvlIdx]}
                                                        style={{ padding: '9px 10px', lineHeight: 1.4, color: '#334155' }}
                                                    >
                                                        <div
                                                            style={{
                                                                display: 'inline-block',
                                                                fontSize: 10.5,
                                                                fontWeight: 700,
                                                                padding: '1px 6px',
                                                                borderRadius: 4,
                                                                marginBottom: 4,
                                                                background: st.badgeBg,
                                                                color: st.badgeText,
                                                            }}
                                                        >
                                                            {Number(lvl.min_percent).toFixed(0)}–{Number(lvl.max_percent).toFixed(0)}%
                                                        </div>
                                                        <div style={{ fontSize: 11.5 }}>{lvl.description || lvl.label}</div>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        );
    }

    // Editable Mode (Admin inside ComponentModal)
    const handleAddCriterion = () => {
        if (list.length >= 10) return;
        const remaining = Math.max(0, Math.round((100 - totalWeight) * 100) / 100);
        const nextIdx = list.length + 1;
        const newItem = {
            id: `crit_${Date.now()}_${nextIdx}`,
            code: `TC${nextIdx}`,
            title: `Tiêu chí đánh giá ${nextIdx}`,
            clo_id: null,
            clo_code: null,
            weight: remaining > 0 ? remaining : 0,
            levels: DEFAULT_RUBRIC_LEVELS.map((l) => ({ ...l })),
        };
        onChange?.([...list, newItem]);
        setExpandedIds((prev) => ({ ...prev, [newItem.id]: true }));
    };

    const handleRemoveCriterion = (idx) => {
        const next = list
            .filter((_, i) => i !== idx)
            .map((item, i) => ({
                ...item,
                code: `TC${i + 1}`,
            }));
        onChange?.(next);
    };

    const handleUpdateCriterion = (idx, patch) => {
        const next = list.map((item, i) => (i === idx ? { ...item, ...patch } : item));
        onChange?.(next);
    };

    const handleCloSelect = (idx, rawCloId) => {
        if (!rawCloId) {
            handleUpdateCriterion(idx, { clo_id: null, clo_code: null });
            return;
        }
        const matched = cloById.get(Number(rawCloId));
        if (!matched) return;
        const current = list[idx];
        const shouldReplaceTitle = !current?.title || /^Tiêu chí đánh giá \d+$/i.test(current.title.trim()) || current.title.startsWith('CLO');
        handleUpdateCriterion(idx, {
            clo_id: Number(matched.id),
            clo_code: matched.code,
            title: shouldReplaceTitle
                ? (matched.description ? `${matched.code}: ${matched.description}` : matched.code)
                : current.title,
            levels: normalizeLevels(matched.rubric_levels),
        });
    };

    const handleUpdateLevel = (critIdx, lvlIdx, patch) => {
        const next = list.map((item, i) => {
            if (i !== critIdx) return item;
            const lvls = normalizeLevels(item.levels).map((lvl, j) => (j === lvlIdx ? { ...lvl, ...patch } : lvl));
            return { ...item, levels: lvls };
        });
        onChange?.(next);
    };

    return (
        <div className="clo-form-section" style={{ marginTop: 12, borderColor: '#c7d2fe', background: '#f8fafc' }}>
            <div
                style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                    marginBottom: 10,
                }}
            >
                <div>
                    <span className="clo-form-section__title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Layers size={15} style={{ color: '#4f46e5' }} />
                        Rubric đánh giá (Tùy chọn)
                    </span>
                    <p className="clo-alloc-head-hint" style={{ marginTop: 2 }}>
                        Gắn tiêu chí theo CLO để hệ thống tự chấm 4 mức độ khi thi.
                    </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className="clo-btn-autobalance"
                        onClick={handleAddCriterion}
                        disabled={list.length >= 10}
                        title="Thêm tiêu chí đánh giá tùy chỉnh (tối đa 10 tiêu chí)"
                        style={{ background: '#ffffff', color: '#1e40af', borderColor: '#bfdbfe' }}
                    >
                        <Plus size={13} />
                        <span>Thêm tiêu chí</span>
                    </button>
                </div>
            </div>

            {list.length === 0 ? (
                <div
                    style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: '1px dashed #cbd5e1',
                        background: '#ffffff',
                        fontSize: 12,
                        color: '#64748b',
                        lineHeight: 1.45,
                    }}
                >
                    Để trống nếu dùng Rubric mặc định theo CLO đã phân bổ, hoặc bấm <strong>&quot;Thêm tiêu chí&quot;</strong> để cấu hình chi tiết.
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {list.map((crit, idx) => {
                        const rowKey = crit.id || `idx_${idx}`;
                        const isExpanded = Boolean(expandedIds[rowKey]);
                        const lvls = normalizeLevels(crit.levels);

                        return (
                            <div
                                key={rowKey}
                                style={{
                                    border: '1px solid #dbe4f0',
                                    borderRadius: 10,
                                    background: '#ffffff',
                                    overflow: 'hidden',
                                }}
                            >
                                <div
                                    className="rubric-edit-row"
                                    style={{
                                        background: isExpanded ? '#f8fafc' : '#ffffff',
                                    }}
                                >
                                    <button
                                        type="button"
                                        onClick={() => toggleExpand(rowKey)}
                                        title={isExpanded ? 'Thu gọn 4 mức độ' : 'Mở chỉnh sửa 4 mức độ Rubric'}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 4,
                                            padding: '4px 7px',
                                            borderRadius: 6,
                                            border: '1px solid #cbd5e1',
                                            background: '#eff6ff',
                                            color: '#1d4ed8',
                                            fontSize: 11.5,
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                                        <span>{crit.code || `TC${idx + 1}`}</span>
                                    </button>

                                    <select
                                        className="clo-select"
                                        style={{ padding: '6px 8px', fontSize: 12 }}
                                        value={crit.clo_id ? String(crit.clo_id) : ''}
                                        onChange={(e) => handleCloSelect(idx, e.target.value)}
                                        aria-label={`Chọn CLO cho ${crit.code || `TC${idx + 1}`}`}
                                    >
                                        <option value="">Tổng hợp toàn bài</option>
                                        {(clos || []).map((c) => (
                                            <option key={c.id} value={String(c.id)}>
                                                {c.code}
                                            </option>
                                        ))}
                                    </select>

                                    <input
                                        type="text"
                                        className="clo-input-text rubric-edit-row__title"
                                        style={{ padding: '6px 9px', fontSize: 12.5 }}
                                        placeholder="Tên tiêu chí đánh giá..."
                                        value={crit.title || ''}
                                        onChange={(e) => handleUpdateCriterion(idx, { title: e.target.value })}
                                        aria-label={`Tên tiêu chí ${crit.code || `TC${idx + 1}`}`}
                                    />

                                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                        <input
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="0.5"
                                            className="clo-input-text"
                                            style={{ padding: '6px 7px', fontSize: 12.5, textAlign: 'right', width: '100%' }}
                                            value={crit.weight ?? ''}
                                            onChange={(e) =>
                                                handleUpdateCriterion(idx, {
                                                    weight: e.target.value === '' ? '' : Number(e.target.value),
                                                })
                                            }
                                            aria-label={`Trọng số tiêu chí ${crit.code || `TC${idx + 1}`}`}
                                        />
                                        <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>%</span>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => handleRemoveCriterion(idx)}
                                        title="Xóa tiêu chí này"
                                        aria-label={`Xóa tiêu chí ${crit.code || `TC${idx + 1}`}`}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            width: 30,
                                            height: 30,
                                            borderRadius: 6,
                                            border: '1px solid #fecaca',
                                            background: '#fef2f2',
                                            color: '#dc2626',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>

                                {isExpanded && (
                                    <div className="rubric-edit-levels">
                                        {lvls.map((lvl, lvlIdx) => {
                                            const st = TONE_STYLES[lvl.tone] || TONE_STYLES.info;
                                            return (
                                                <div
                                                    key={lvl.level || lvlIdx}
                                                    style={{
                                                        padding: '8px 10px',
                                                        borderRadius: 8,
                                                        border: `1px solid ${st.border}`,
                                                        background: st.bg,
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        gap: 6,
                                                    }}
                                                >
                                                    <div className="rubric-edit-level-head">
                                                        <span
                                                            style={{
                                                                fontSize: 10.5,
                                                                fontWeight: 700,
                                                                padding: '2px 6px',
                                                                borderRadius: 5,
                                                                background: st.badgeBg,
                                                                color: st.badgeText,
                                                                flexShrink: 0,
                                                            }}
                                                        >
                                                            Mức {lvl.level}
                                                        </span>
                                                        <input
                                                            type="text"
                                                            value={lvl.label}
                                                            onChange={(e) => handleUpdateLevel(idx, lvlIdx, { label: e.target.value })}
                                                            style={{
                                                                flex: 1,
                                                                minWidth: 0,
                                                                fontSize: 11.5,
                                                                fontWeight: 600,
                                                                padding: '3px 6px',
                                                                borderRadius: 5,
                                                                border: '1px solid rgba(15,23,42,0.12)',
                                                                background: '#ffffff',
                                                            }}
                                                        />
                                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11 }}>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                max="100"
                                                                step="0.01"
                                                                value={lvl.min_percent}
                                                                onChange={(e) =>
                                                                    handleUpdateLevel(idx, lvlIdx, { min_percent: Number(e.target.value) })
                                                                }
                                                                style={{ width: 46, padding: '2px 4px', fontSize: 11, borderRadius: 4, border: '1px solid rgba(15,23,42,0.15)', background: '#fff' }}
                                                            />
                                                            <span>–</span>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                max="100"
                                                                step="0.01"
                                                                value={lvl.max_percent}
                                                                onChange={(e) =>
                                                                    handleUpdateLevel(idx, lvlIdx, { max_percent: Number(e.target.value) })
                                                                }
                                                                style={{ width: 52, padding: '2px 4px', fontSize: 11, borderRadius: 4, border: '1px solid rgba(15,23,42,0.15)', background: '#fff' }}
                                                            />
                                                            <span>%</span>
                                                        </div>
                                                    </div>
                                                    <textarea
                                                        rows={2}
                                                        value={lvl.description}
                                                        onChange={(e) => handleUpdateLevel(idx, lvlIdx, { description: e.target.value })}
                                                        placeholder="Mô tả mức đạt của tiêu chí này..."
                                                        style={{
                                                            width: '100%',
                                                            fontSize: 11.5,
                                                            padding: '5px 7px',
                                                            borderRadius: 6,
                                                            border: '1px solid rgba(15,23,42,0.12)',
                                                            background: '#ffffff',
                                                            resize: 'vertical',
                                                        }}
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })}

                    <div className={`clo-alloc-summary-bar ${isWeightValid ? 'is-valid' : 'is-invalid'}`}>
                        <div className="clo-alloc-summary-left">
                            {isWeightValid ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                            <span>
                                {isWeightValid
                                    ? `Đã khai báo ${list.length} tiêu chí Rubric (Tổng trọng số đạt chuẩn 100%)`
                                    : `Tổng trọng số các tiêu chí Rubric hiện là ${totalWeight.toFixed(1)}% (Cần đúng bằng 100%)`}
                            </span>
                        </div>
                        <strong className="clo-alloc-summary-right">{totalWeight.toFixed(1)}% / 100%</strong>
                    </div>
                </div>
            )}
        </div>
    );
}
