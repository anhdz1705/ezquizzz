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

function escapePrintHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function buildCloMatrixPrintHtml({
    title,
    courseLabel,
    componentLabel,
    matrix,
    missingClos,
    warnings,
    totalQuestions,
    totalQuizPoints,
}) {
    const totalWeight = Math.round(matrix.reduce((s, r) => s + (Number(r.weightPercent) || 0), 0));
    const nowStr = new Date().toLocaleString('vi-VN');

    const rowsHtml = matrix.length > 0
        ? matrix.map((row, idx) => {
            const isMissing = row.status === 'missing';
            const bloomText = row.bloomLevel ? (bloomLabels[row.bloomLevel] || row.bloomLevel) : '—';
            const weightDetail = row.allocatedWeight > 0
                ? `${row.weightPercent}% (Chuẩn: ${row.allocatedWeight}%${Math.abs(row.weightDelta) > 0 ? `, Δ ${row.weightDelta > 0 ? `+${row.weightDelta}` : row.weightDelta}%` : ''})`
                : `${row.weightPercent}%`;
            return `
                <tr>
                    <td class="tc">${idx + 1}</td>
                    <td class="tc bold">${escapePrintHtml(row.cloCode)}${isMissing ? '<div class="tag-miss">Thiếu</div>' : ''}</td>
                    <td>${escapePrintHtml(row.cloDescription || '—')}</td>
                    <td class="tc">${escapePrintHtml(row.questionTypes || 'Trắc nghiệm')}<div class="sub">${escapePrintHtml(bloomText)}</div></td>
                    <td class="tc bold">${escapePrintHtml(weightDetail)}</td>
                    <td class="tc">${isMissing ? '0 câu' : escapePrintHtml(row.questionNumbers || '—')}</td>
                    <td class="tr bold">${escapePrintHtml(row.maxPoints)} đ</td>
                </tr>`;
        }).join('')
        : '<tr><td colspan="7" class="tc">Chưa có dữ liệu ma trận CLO.</td></tr>';

    const warningsHtml = warnings.length > 0
        ? `<div class="warn-box"><strong>Lưu ý kiểm định (QZ-02 / QZ-03):</strong><ul>${warnings.map((w) => `<li><strong>[${escapePrintHtml(w.type)}]</strong> ${escapePrintHtml(w.message)}</li>`).join('')}</ul></div>`
        : '';

    return `<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8" />
    <title>Ma trận đề thi CLO - ${escapePrintHtml(title)}</title>
    <style>
        @page { size: A4 landscape; margin: 12mm; }
        * { box-sizing: border-box; }
        body { margin: 0; padding: 14px; font-family: "Times New Roman", Times, serif; color: #0f172a; font-size: 12.5px; line-height: 1.4; background: #fff; }
        .toolbar { display: flex; justify-content: space-between; align-items: center; max-width: 1020px; margin: 0 auto 14px; padding: 9px 14px; border: 1px solid #bfdbfe; border-radius: 8px; background: #eff6ff; font-family: system-ui, sans-serif; }
        .toolbar span { font-size: 12px; font-weight: 600; color: #1e3a8a; }
        .toolbar-actions { display: flex; gap: 8px; }
        .btn { height: 32px; padding: 0 14px; border-radius: 6px; border: 1px solid #2563eb; background: #2563eb; color: #fff; font-size: 12px; font-weight: 700; cursor: pointer; }
        .btn--ghost { border-color: #cbd5e1; background: #fff; color: #334155; }
        .sheet { max-width: 1020px; margin: 0 auto; }
        .head { display: grid; grid-template-columns: 1fr 1fr; text-align: center; margin-bottom: 14px; }
        .head strong { display: block; font-size: 12px; text-transform: uppercase; }
        .line { width: 110px; height: 1px; background: #0f172a; margin: 4px auto 0; }
        h1 { text-align: center; font-size: 16px; text-transform: uppercase; margin: 0 0 4px; }
        .meta { text-align: center; font-size: 12.5px; margin-bottom: 12px; color: #334155; }
        .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 12px; }
        .summary-card { border: 1px solid #334155; padding: 7px 10px; font-size: 12px; }
        .summary-card strong { display: block; font-size: 13px; margin-top: 2px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { border: 1px solid #1e293b; padding: 6px 8px; vertical-align: middle; }
        th { background: #f1f5f9; font-weight: 700; text-align: center; }
        tfoot td { background: #f8fafc; font-weight: 700; }
        .tc { text-align: center; }
        .tr { text-align: right; }
        .bold { font-weight: 700; }
        .sub { font-size: 11px; color: #475569; margin-top: 2px; }
        .tag-miss { font-size: 10px; color: #b91c1c; font-weight: 700; }
        .warn-box { margin-top: 10px; padding: 8px 12px; border: 1px solid #b45309; background: #fffbeb; font-size: 12px; }
        .warn-box ul { margin: 4px 0 0 18px; padding: 0; }
        .sigs { display: grid; grid-template-columns: 1fr 1fr; text-align: center; margin-top: 20px; }
        .sigs strong { display: block; text-transform: uppercase; font-size: 11.5px; }
        .sigs em { display: block; font-size: 11px; margin-bottom: 48px; }
        .foot { margin-top: 12px; padding-top: 6px; border-top: 1px dashed #94a3b8; display: flex; justify-content: space-between; font-size: 10.5px; color: #475569; }
        @media print { body { padding: 0; } .toolbar { display: none !important; } }
    </style>
</head>
<body>
    <div class="toolbar">
        <span>Bản xem trước Ma trận đề thi theo Chuẩn đầu ra (CLO) — ${escapePrintHtml(title)}</span>
        <div class="toolbar-actions">
            <button type="button" class="btn" onclick="window.print()">In / Lưu PDF</button>
            <button type="button" class="btn btn--ghost" onclick="window.close()">Đóng cửa sổ</button>
        </div>
    </div>
    <div class="sheet">
        <div class="head">
            <div><span>PHÒNG ĐÀO TẠO &amp; KHẢO THÍ</span><strong>BỘ MÔN / KHOA CHUYÊN MÔN</strong><div class="line"></div></div>
            <div><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><span><strong>Độc lập - Tự do - Hạnh phúc</strong></span><div class="line"></div></div>
        </div>
        <h1>MA TRẬN ĐỀ THI ĐÁP ỨNG CHUẨN ĐẦU RA (CLO)</h1>
        <div class="meta">
            <strong>Đề thi:</strong> ${escapePrintHtml(title)}
            ${courseLabel ? ` &nbsp;•&nbsp; <strong>Học phần:</strong> ${escapePrintHtml(courseLabel)}` : ''}
            ${componentLabel ? ` &nbsp;•&nbsp; <strong>Thành phần đánh giá:</strong> ${escapePrintHtml(componentLabel)}` : ''}
        </div>
        <div class="summary">
            <div class="summary-card">Độ phủ Chuẩn đầu ra (QZ-01)<strong>${missingClos.length === 0 ? 'Đạt độ phủ 100%' : `Thiếu ${missingClos.length} CLO`}</strong></div>
            <div class="summary-card">Quy mô đề thi<strong>${escapePrintHtml(totalQuestions)} câu hỏi (${escapePrintHtml(totalQuizPoints)} điểm)</strong></div>
            <div class="summary-card">Cảnh báo kiểm định<strong>${warnings.length === 0 ? 'Không có cảnh báo' : `${warnings.length} lưu ý cần xem xét`}</strong></div>
        </div>
        <table>
            <thead>
                <tr>
                    <th style="width: 38px;">STT</th>
                    <th style="width: 82px;">Ký hiệu CLO</th>
                    <th>Nội dung Chuẩn đầu ra</th>
                    <th style="width: 150px;">Hình thức &amp; Thang Bloom</th>
                    <th style="width: 165px;">Trọng số trong đề (%)</th>
                    <th style="width: 130px;">Danh sách câu</th>
                    <th style="width: 82px;">Tổng điểm</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
            ${matrix.length > 0 ? `<tfoot><tr><td colspan="4">TỔNG CỘNG ĐÁP ỨNG TOÀN ĐỀ</td><td class="tc">${totalWeight}%</td><td class="tc">${escapePrintHtml(totalQuestions)} câu</td><td class="tr">${escapePrintHtml(totalQuizPoints)} điểm</td></tr></tfoot>` : ''}
        </table>
        ${warningsHtml}
        <div class="sigs">
            <div><strong>GIẢNG VIÊN BIÊN SOẠN</strong><em>(Ký và ghi rõ họ tên)</em></div>
            <div><strong>TRƯỞNG BỘ MÔN / THẨM ĐỊNH ĐỀ</strong><em>(Ký và ghi rõ họ tên)</em></div>
        </div>
        <div class="foot">
            <span>Trích xuất từ Hệ thống Khảo thí &amp; Đánh giá Chuẩn đầu ra Đại học</span>
            <span>Thời gian trích xuất: ${escapePrintHtml(nowStr)}</span>
        </div>
    </div>
</body>
</html>`;
}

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
        if (typeof window === 'undefined') return;
        const resolvedCourseCode = quizInfo.courseCode || courseCode;
        const resolvedCourseName = quizInfo.courseName || courseName;
        const html = buildCloMatrixPrintHtml({
            title: quizInfo.title || quizTitle,
            courseLabel: resolvedCourseCode
                ? `${resolvedCourseName || ''} (${resolvedCourseCode})`.trim()
                : resolvedCourseName,
            componentLabel: quizInfo.componentName || componentName,
            matrix,
            missingClos,
            warnings,
            totalQuestions,
            totalQuizPoints,
        });

        const printWin = window.open('', '_blank', 'width=1080,height=760');
        if (printWin && printWin.document) {
            printWin.document.open();
            printWin.document.write(html);
            printWin.document.close();
            try { printWin.opener = null; } catch { /* ignore */ }
            printWin.focus();
            setTimeout(() => {
                try { printWin.print(); } catch { /* user can click print button in preview */ }
            }, 180);
            return;
        }

        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);
        const frameDoc = iframe.contentWindow?.document || iframe.contentDocument;
        if (frameDoc) {
            frameDoc.open();
            frameDoc.write(html);
            frameDoc.close();
            setTimeout(() => {
                iframe.contentWindow?.focus();
                iframe.contentWindow?.print();
                setTimeout(() => {
                    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
                }, 1500);
            }, 180);
        }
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
