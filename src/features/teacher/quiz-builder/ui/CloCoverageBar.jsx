import React from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    FileSpreadsheet,
    HelpCircle,
    Info,
    Sparkles,
} from 'lucide-react';

export default function CloCoverageBar({
    component,
    courseClos = [],
    selectedQuestions = [],
    blueprintRules = [],
    useBlueprint = false,
    onOpenMatrix,
}) {
    if (!component) return null;

    const allocations = component.allocations || [];
    if (allocations.length === 0) return null;

    // Tính toán real-time CLO nào đã được phủ
    const coveredCloIds = new Set();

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

    const totalAllocated = allocations.length;
    const coveredCount = allocations.filter((a) => coveredCloIds.has(Number(a.clo_id))).length;
    const coveragePercent = Math.round((coveredCount / totalAllocated) * 100);
    const isFullyCovered = coveredCount === totalAllocated;

    const missingAllocations = allocations.filter((a) => !coveredCloIds.has(Number(a.clo_id)));

    const [expanded, setExpanded] = React.useState(!isFullyCovered);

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
                            return (
                                <div
                                    key={alloc.clo_id}
                                    className={`clo-coverage-chip ${isCovered ? 'is-covered' : 'is-missing'}`}
                                    title={`${alloc.clo_code}: ${alloc.clo_description || ''} (${alloc.percent}% phân bổ)`}
                                >
                                    <span className="clo-coverage-chip__icon">
                                        {isCovered ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                                    </span>
                                    <span className="clo-coverage-chip__code">{alloc.clo_code}</span>
                                    <span className="clo-coverage-chip__pct">{alloc.percent}%</span>
                                    {!isCovered && <span className="clo-coverage-chip__missing-tag">Chưa có câu</span>}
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
