import React from 'react';
import {
    AlertCircle,
    AlertTriangle,
    Award,
    CheckCircle2,
    FileSpreadsheet,
    HelpCircle,
    Info,
    Layers,
    Printer,
    Sparkles,
    Target,
    X,
} from 'lucide-react';

const bloomLabels = {
    remember: 'Nhớ (Remember)',
    understand: 'Hiểu (Understand)',
    apply: 'Vận dụng (Apply)',
    analyze: 'Phân tích (Analyze)',
    evaluate: 'Đánh giá (Evaluate)',
    create: 'Sáng tạo (Create)',
};

const bloomColors = {
    remember: '#3b82f6',
    understand: '#06b6d4',
    apply: '#10b981',
    analyze: '#f59e0b',
    evaluate: '#8b5cf6',
    create: '#ec4899',
};

export default function CloMatrixModal({
    isOpen,
    onClose,
    matrixData,
    quizTitle = 'Bài thi',
    courseName = '',
    courseCode = '',
    componentName = '',
}) {
    if (!isOpen) return null;

    const matrix = matrixData?.matrix || [];
    const summary = matrixData?.summary || {};
    const quizInfo = matrixData?.quiz || {};
    const warnings = summary.warnings || [];
    const missingClos = summary.missingClos || [];

    const totalQuizPoints = Number(quizInfo.totalQuizPoints || 0);
    const totalQuestions = Number(quizInfo.totalQuestions || 0);

    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="clo-matrix-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="clo-matrix-modal" role="dialog" aria-modal="true" aria-labelledby="clo-matrix-title">
                {/* Header */}
                <div className="clo-matrix-header">
                    <div className="clo-matrix-header__left">
                        <div className="clo-matrix-tag">
                            <FileSpreadsheet size={15} />
                            <span>QUY CHUẨN US056</span>
                        </div>
                        <h2 id="clo-matrix-title">Ma Trận Đề Thi Đáp Ứng Chuẩn Đầu Ra (CLO)</h2>
                        <div className="clo-matrix-subtitle">
                            <span><strong>Đề thi:</strong> {quizInfo.title || quizTitle}</span>
                            {(courseCode || quizInfo.courseCode) && (
                                <span>• <strong>Học phần:</strong> {quizInfo.courseName || courseName} ({quizInfo.courseCode || courseCode})</span>
                            )}
                            {(componentName || quizInfo.componentName) && (
                                <span>• <strong>Thành phần:</strong> {quizInfo.componentName || componentName}</span>
                            )}
                        </div>
                    </div>
                    <div className="clo-matrix-header__actions">
                        <button
                            type="button"
                            className="clo-matrix-btn clo-matrix-btn--outline"
                            onClick={handlePrint}
                            title="In hoặc xuất PDF ma trận"
                        >
                            <Printer size={16} />
                            <span>In bảng</span>
                        </button>
                        <button
                            type="button"
                            className="clo-matrix-btn-close"
                            onClick={onClose}
                            aria-label="Đóng bảng ma trận"
                        >
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* Diagnostics Cards */}
                <div className="clo-matrix-stats">
                    <div className={`clo-matrix-stat ${missingClos.length === 0 ? 'is-success' : 'is-danger'}`}>
                        <div className="clo-matrix-stat__icon">
                            {missingClos.length === 0 ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
                        </div>
                        <div>
                            <span className="clo-matrix-stat__label">Tiêu chuẩn QZ-01 (Độ phủ)</span>
                            <strong className="clo-matrix-stat__value">
                                {missingClos.length === 0 ? 'ĐẠT ĐỘ PHỦ 100%' : `THIẾU ${missingClos.length} CLO`}
                            </strong>
                            <small>
                                {missingClos.length === 0
                                    ? 'Đủ điều kiện xuất bản bài thi'
                                    : 'Chặn xuất bản: còn CLO chưa có câu hỏi'}
                            </small>
                        </div>
                    </div>

                    <div className="clo-matrix-stat">
                        <div className="clo-matrix-stat__icon">
                            <Layers size={20} />
                        </div>
                        <div>
                            <span className="clo-matrix-stat__label">Quy mô đề thi</span>
                            <strong className="clo-matrix-stat__value">{totalQuestions} câu hỏi</strong>
                            <small>Tổng điểm tối đa: {totalQuizPoints} điểm</small>
                        </div>
                    </div>

                    <div className={`clo-matrix-stat ${warnings.length === 0 ? 'is-neutral' : 'is-warning'}`}>
                        <div className="clo-matrix-stat__icon">
                            {warnings.length === 0 ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
                        </div>
                        <div>
                            <span className="clo-matrix-stat__label">Cảnh báo kiểm tra (QZ-02 / QZ-03)</span>
                            <strong className="clo-matrix-stat__value">{warnings.length} lưu ý</strong>
                            <small>{warnings.length === 0 ? 'Trọng số phân bổ hài hòa' : 'Cần kiểm tra độ lệch trọng số'}</small>
                        </div>
                    </div>
                </div>

                {/* Warnings Section if any */}
                {warnings.length > 0 && (
                    <div className="clo-matrix-alerts">
                        {warnings.map((w, idx) => (
                            <div key={idx} className={`clo-matrix-alert is-${w.type?.toLowerCase() || 'warning'}`}>
                                <AlertTriangle size={16} />
                                <div>
                                    <strong>[{w.type}]</strong> {w.message}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* 6-Column US056 Table */}
                <div className="clo-matrix-table-wrap">
                    <table className="clo-matrix-table">
                        <thead>
                            <tr>
                                <th style={{ width: '12%' }}>Ký hiệu CLO</th>
                                <th style={{ width: '28%' }}>Nội dung Chuẩn đầu ra</th>
                                <th style={{ width: '18%' }}>Hình thức & Thang Bloom</th>
                                <th style={{ width: '16%' }}>Trọng số trong đề (%)</th>
                                <th style={{ width: '14%' }}>Danh sách câu</th>
                                <th style={{ width: '12%', textAlign: 'right' }}>Tổng điểm</th>
                            </tr>
                        </thead>
                        <tbody>
                            {matrix.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="clo-matrix-empty">
                                        <Info size={24} />
                                        <span>Chưa có dữ liệu ma trận CLO cho đề thi này. Hãy chọn học phần và câu hỏi.</span>
                                    </td>
                                </tr>
                            ) : (
                                matrix.map((row) => {
                                    const isMissing = row.status === 'missing';
                                    const isWarning = row.status === 'warning';
                                    const bloomColor = bloomColors[row.bloomLevel] || '#64748b';

                                    return (
                                        <tr key={row.cloId} className={isMissing ? 'row-missing' : isWarning ? 'row-warning' : 'row-ok'}>
                                            {/* Cột 1: Ký hiệu CLO */}
                                            <td>
                                                <div className="clo-code-cell">
                                                    <span className="clo-code-pill">{row.cloCode}</span>
                                                    {isMissing && <span className="clo-badge-missing">Thiếu</span>}
                                                </div>
                                            </td>

                                            {/* Cột 2: Nội dung Chuẩn đầu ra */}
                                            <td>
                                                <div className="clo-desc-cell">
                                                    <p>{row.cloDescription || '—'}</p>
                                                </div>
                                            </td>

                                            {/* Cột 3: Hình thức kiểm tra & Thang Bloom */}
                                            <td>
                                                <div className="clo-type-cell">
                                                    <span className="clo-qtype-label">{row.questionTypes || 'Trắc nghiệm'}</span>
                                                    {row.bloomLevel && (
                                                        <span
                                                            className="clo-bloom-tag"
                                                            style={{
                                                                color: bloomColor,
                                                                borderColor: `${bloomColor}40`,
                                                                background: `${bloomColor}15`,
                                                            }}
                                                        >
                                                            {bloomLabels[row.bloomLevel] || row.bloomLevel}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Cột 4: Trọng số trong đề & Phân bổ đề cương */}
                                            <td>
                                                <div className="clo-weight-cell">
                                                    <div className="clo-weight-main">
                                                        <span className="clo-weight-actual">{row.weightPercent}%</span>
                                                        {row.allocatedWeight > 0 && (
                                                            <span className="clo-weight-target">(Chuẩn: {row.allocatedWeight}%)</span>
                                                        )}
                                                    </div>
                                                    {row.allocatedWeight > 0 && Math.abs(row.weightDelta) > 0 && (
                                                        <span className={`clo-weight-delta ${Math.abs(row.weightDelta) > 5 ? 'is-alert' : 'is-ok'}`}>
                                                            Δ {row.weightDelta > 0 ? `+${row.weightDelta}` : row.weightDelta}%
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Cột 5: Danh sách câu hỏi */}
                                            <td>
                                                <div className="clo-questions-cell">
                                                    {isMissing ? (
                                                        <span className="clo-no-questions">0 câu</span>
                                                    ) : (
                                                        <span className="clo-questions-text">{row.questionNumbers}</span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Cột 6: Tổng điểm tối đa */}
                                            <td style={{ textAlign: 'right' }}>
                                                <span className="clo-points-value">
                                                    {row.maxPoints} đ
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                        {matrix.length > 0 && (
                            <tfoot>
                                <tr>
                                    <td colSpan={3}>
                                        <strong>TỔNG CỘNG ĐÁP ỨNG TOÀN ĐỀ</strong>
                                    </td>
                                    <td>
                                        <strong>
                                            {Math.round(matrix.reduce((s, r) => s + (Number(r.weightPercent) || 0), 0))}%
                                        </strong>
                                    </td>
                                    <td>
                                        <strong>{totalQuestions} câu</strong>
                                    </td>
                                    <td style={{ textAlign: 'right' }}>
                                        <strong className="clo-total-points">{totalQuizPoints} điểm</strong>
                                    </td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>

                {/* Footer explanation */}
                <div className="clo-matrix-footer">
                    <div className="clo-matrix-legend">
                        <span className="legend-item"><span className="legend-dot is-success" /> Phủ đủ chuẩn</span>
                        <span className="legend-item"><span className="legend-dot is-warning" /> Lệch trọng số &gt; 5% (QZ-03)</span>
                        <span className="legend-item"><span className="legend-dot is-danger" /> Chưa có câu hỏi (QZ-01)</span>
                    </div>
                    <button type="button" className="clo-matrix-btn clo-matrix-btn--primary" onClick={onClose}>
                        Đã hiểu & Đóng
                    </button>
                </div>
            </div>
        </div>
    );
}
