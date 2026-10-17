import React from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    FileSpreadsheet,
    Sparkles,
} from 'lucide-react';

export default function CloCoverageBar({
    component,
    selectedQuestions = [],
    blueprintRules = [],
    useBlueprint = false,
    matrixData = null,
    onOpenMatrix,
}) {
    const allocations = component?.allocations || [];
    const hasAllocations = Boolean(component && allocations.length > 0);

    // Tính toán real-time CLO nào đã được phủ
    const coveredCloIds = new Set();

    if (hasAllocations) {
        if (useBlueprint) {
            blueprintRules.forEach((rule) => {
                if (rule.clo_id && Number(rule.questionCount || 0) > 0) {
                    coveredCloIds.add(Number(rule.clo_id));
                }
            });
        } else {
            selectedQuestions.forEach((q) => {
                if (Array.isArray(q.clos) && q.clos.length > 0) {
                    q.clos.forEach((c) => coveredCloIds.add(Number(c.clo_id || c.id)));
                } else if (q.clo_id) {
                    coveredCloIds.add(Number(q.clo_id));
                }
            });
        }
    }

    const totalAllocated = allocations.length;
    const coveredCount = allocations.filter((a) => coveredCloIds.has(Number(a.clo_id))).length;
    const coveragePercent = totalAllocated > 0 ? Math.round((coveredCount / totalAllocated) * 100) : 0;
    const isFullyCovered = totalAllocated > 0 && coveredCount === totalAllocated;

    const missingAllocations = allocations.filter((a) => !coveredCloIds.has(Number(a.clo_id)));
    const weightWarnings = (matrixData?.summary?.warnings || []).filter((w) => w.type === 'QZ-03');

    const [expanded, setExpanded] = React.useState(!isFullyCovered || weightWarnings.length > 0);

    if (!hasAllocations) return null;

    return (
        <div className="clo-coverage-card" style={{ marginBottom: '12px', padding: '10px 14px' }}>
            <div className="clo-coverage-card__head" style={{ marginBottom: '6px' }}>
                <div className="clo-coverage-card__title">
                    <Sparkles size={15} className="clo-coverage-sparkle" />
                    <div>
                        <h4 style={{ fontSize: '0.85rem' }}>Độ phủ Chuẩn đầu ra (CLO) • {component.name}</h4>
                        <p style={{ fontSize: '0.75rem' }}>Yêu cầu <strong>{totalAllocated} CLO</strong></p>
                    </div>
                </div>
                <div className="clo-coverage-card__actions" style={{ gap: '6px' }}>
                    <span className={`clo-coverage-badge ${isFullyCovered ? 'is-complete' : 'is-incomplete'}`}>
                        {coveredCount}/{totalAllocated} CLO ({coveragePercent}%)
                    </span>
                    {weightWarnings.length > 0 && (
                        <span
                            className="clo-coverage-badge"
                            style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' }}
                            title={weightWarnings.map((w) => w.message).join('\n')}
                        >
                            ⚠️ Lệch điểm ({weightWarnings.length})
                        </span>
                    )}
                    <button
                        type="button"
                        className="clo-coverage-matrix-btn"
                        onClick={onOpenMatrix}
                        title="Xem bảng Ma trận 6 cột theo chuẩn US056"
                        style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                    >
                        <FileSpreadsheet size={13} />
                        <span>Ma trận US056</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setExpanded((v) => !v)}
                        title={expanded ? 'Thu gọn chi tiết CLO' : 'Mở rộng chi tiết CLO'}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            padding: '4px 8px',
                            border: '1px solid #cbd5e1',
                            borderRadius: '7px',
                            background: '#ffffff',
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            color: '#475569',
                            cursor: 'pointer'
                        }}
                    >
                        {expanded ? '▲ Thu gọn' : '▼ Chi tiết'}
                    </button>
                </div>
            </div>

            {/* Progress Bar */}
            <div className="clo-coverage-progress-track" style={{ height: '5px' }}>
                <div
                    className={`clo-coverage-progress-fill ${isFullyCovered ? 'is-complete' : ''}`}
                    style={{ width: `${coveragePercent}%` }}
                />
            </div>

            {/* Chips list & Alert (Only shown when expanded) */}
            {expanded && (
                <>
                    <div className="clo-coverage-chips" style={{ marginTop: '8px' }}>
                        {allocations.map((alloc) => {
                            const isCovered = coveredCloIds.has(Number(alloc.clo_id));
                            const rowData = (matrixData?.matrix || []).find((r) => r.cloId === Number(alloc.clo_id));
                            const hasDelta = rowData && Math.abs(rowData.weightDelta || 0) > 5;

                            return (
                                <div
                                    key={alloc.clo_id}
                                    className={`clo-coverage-chip ${isCovered ? (hasDelta ? 'is-warn-delta' : 'is-covered') : 'is-missing'}`}
                                    title={`${alloc.clo_code}: ${alloc.clo_description || ''} (Mục tiêu: ${alloc.percent}%${rowData ? `, Thực tế: ${rowData.weightPercent}%` : ''})`}
                                >
                                    <span className="clo-coverage-chip__icon">
                                        {isCovered ? (hasDelta ? <AlertTriangle size={13} style={{ color: '#d97706' }} /> : <CheckCircle2 size={13} />) : <AlertTriangle size={13} />}
                                    </span>
                                    <span className="clo-coverage-chip__code">{alloc.clo_code}</span>
                                    <span className="clo-coverage-chip__pct">
                                        {rowData?.weightPercent !== undefined ? `${rowData.weightPercent}%` : `${alloc.percent}%`}
                                        <small style={{ opacity: 0.7, marginLeft: '3px' }}>({alloc.percent}%)</small>
                                    </span>
                                    {!isCovered && <span className="clo-coverage-chip__missing-tag">Chưa có câu</span>}
                                    {isCovered && hasDelta && (
                                        <span className="clo-coverage-chip__missing-tag" style={{ background: '#fef3c7', color: '#b45309' }}>
                                            {rowData.weightDelta > 0 ? `+${rowData.weightDelta}%` : `${rowData.weightDelta}%`}
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {!isFullyCovered && (
                        <div className="clo-coverage-guard-alert" style={{ marginTop: '8px', padding: '6px 10px', fontSize: '0.78rem' }}>
                            <AlertTriangle size={15} />
                            <div className="clo-coverage-guard-alert__text">
                                <strong>Quy tắc QZ-01:</strong> Chưa thể xuất bản vì còn{' '}
                                <strong>{missingAllocations.map((a) => a.clo_code).join(', ')}</strong> chưa có câu hỏi đo lường.
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

