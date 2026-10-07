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

    return (
        <div className="clo-coverage-card">
            <div className="clo-coverage-card__head">
                <div className="clo-coverage-card__title">
                    <Sparkles size={16} className="clo-coverage-sparkle" />
                    <div>
                        <h4>Độ phủ Chuẩn đầu ra (CLO) • {component.name}</h4>
                        <p>Thành phần đánh giá yêu cầu bao phủ <strong>{totalAllocated} CLO</strong></p>
                    </div>
                </div>
                <div className="clo-coverage-card__actions">
                    <span className={`clo-coverage-badge ${isFullyCovered ? 'is-complete' : 'is-incomplete'}`}>
                        {coveredCount}/{totalAllocated} CLO ({coveragePercent}%)
                    </span>
                    <button
                        type="button"
                        className="clo-coverage-matrix-btn"
                        onClick={onOpenMatrix}
                        title="Xem bảng Ma trận 6 cột theo chuẩn US056"
                    >
                        <FileSpreadsheet size={15} />
                        <span>Xem Ma trận US056</span>
                    </button>
                </div>
            </div>

            {/* Progress Bar */}
            <div className="clo-coverage-progress-track">
                <div
                    className={`clo-coverage-progress-fill ${isFullyCovered ? 'is-complete' : ''}`}
                    style={{ width: `${coveragePercent}%` }}
                />
            </div>

            {/* Chips list */}
            <div className="clo-coverage-chips">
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

            {/* Rule QZ-01 Alert */}
            {!isFullyCovered && (
                <div className="clo-coverage-guard-alert">
                    <AlertTriangle size={16} />
                    <div className="clo-coverage-guard-alert__text">
                        <strong>Quy tắc QZ-01:</strong> Chưa thể xuất bản bài thi vì thành phần <em>"{component.name}"</em> còn{' '}
                        <strong>{missingAllocations.map((a) => a.clo_code).join(', ')}</strong> chưa có câu hỏi đo lường.
                        {useBlueprint ? ' Hãy chọn CLO tương ứng trong các dòng ma trận.' : ' Hãy chọn câu hỏi có gắn các CLO này.'}
                    </div>
                </div>
            )}
        </div>
    );
}
