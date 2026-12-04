const BLOOM_VI_LABELS = {
    remember: 'C1 — Nhớ',
    understand: 'C2 — Hiểu',
    apply: 'C3 — Vận dụng',
    analyze: 'C4 — Phân tích',
    evaluate: 'C5 — Đánh giá',
    create: 'C6 — Sáng tạo',
};

function formatBloomLabel(value) {
    if (!value) return '—';
    const key = String(value).trim().toLowerCase();
    return BLOOM_VI_LABELS[key] || String(value);
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatScore10OrBlank(scoreValue) {
    if (scoreValue === null || scoreValue === undefined || scoreValue === '') {
        return '';
    }
    const numeric = Number(scoreValue);
    if (!Number.isFinite(numeric)) {
        return '';
    }
    return numeric.toFixed(1);
}

/**
 * Xây dựng tài liệu HTML chuẩn A4 cho "Phiếu Kết quả Học phần" của riêng 1 học phần.
 * - Các cột điểm thành phần được sinh tự động 100% theo `course.components` do Admin thiết lập (3 cột, 4 cột, v.v.).
 * - Thành phần nào đã có điểm thì in điểm hệ 10 (1 chữ số thập phân); thành phần nào chưa có điểm thì ĐỂ TRỐNG ô điểm đó.
 */
export function buildCourseTranscriptHtml(course, student = {}, radarPayload = null) {
    if (!course) return '';

    const exams = Array.isArray(course.exams)
        ? course.exams
        : Array.isArray(course.quizzes)
            ? course.quizzes
            : (Array.isArray(course.components) ? course.components : []);
    const studentName = student?.name || 'Sinh viên';
    const studentCode = student?.studentCode || 'Chưa đồng bộ';
    const cohortClass = student?.cohortClass || course.classCode || 'Chính quy';
    const studentEmail = student?.email || '—';

    const courseCode = course.courseCode || '—';
    const courseName = course.courseName || 'Học phần';
    const credits = course.credits ?? 3;
    const classCode = course.classCode || '—';
    const semesterLabel = course.semesterName || course.semesterCode || '—';
    const teacherName = course.teacherName || 'Giảng viên phụ trách';

    const examDetailRows = exams.length > 0
        ? exams
            .map((exam, idx) => {
                const title = exam.quizTitle || exam.title || exam.name || `Bài thi #${idx + 1}`;
                const componentMeta = exam.componentName
                    ? `<div class="exam-comp-sub">${escapeHtml(exam.componentName)}${exam.componentWeightPercent != null ? ` (${escapeHtml(exam.componentWeightPercent)}% HP)` : ''}</div>`
                    : '';
                const setCode = exam.examSetCode || '—';
                const hasCorrectInfo = exam.correctAnswers != null && Number(exam.questionCount || 0) > 0;
                const correctStr = hasCorrectInfo
                    ? `${exam.correctAnswers}/${exam.questionCount}`
                    : '—';
                const score10Str = formatScore10OrBlank(exam.score10);
                const percentStr = exam.scorePercent != null && Number.isFinite(Number(exam.scorePercent))
                    ? `${Number(exam.scorePercent).toFixed(1)}%`
                    : (score10Str !== '' ? `${(Number(exam.score10) * 10).toFixed(1)}%` : '');
                const rubricLabel = exam.rubricEvaluation?.label
                    || (exam.isPendingRelease ? 'Chờ công bố' : (score10Str !== '' ? 'Đã chấm' : 'Chưa có điểm'));
                const submittedDateStr = exam.submittedAt
                    ? new Date(exam.submittedAt).toLocaleString('vi-VN')
                    : '—';

                return `
                    <tr>
                        <td class="text-center">${idx + 1}</td>
                        <td><strong>${escapeHtml(title)}</strong>${componentMeta}</td>
                        <td class="text-center">${escapeHtml(setCode)}</td>
                        <td class="text-center">${escapeHtml(correctStr)}</td>
                        <td class="text-center font-bold">${escapeHtml(score10Str || '—')}</td>
                        <td class="text-center">${escapeHtml(percentStr || '—')}</td>
                        <td class="text-center">${escapeHtml(rubricLabel)}</td>
                        <td class="text-center">${escapeHtml(submittedDateStr)}</td>
                    </tr>`;
            })
            .join('')
        : `<tr><td colspan="8" class="text-center">Chưa có bài thi nào trong học phần này.</td></tr>`;

    const hasWeightedSummary = course.weightedCourseScore10 != null
        && Number.isFinite(Number(course.weightedCourseScore10));
    const weightedSummaryHtml = hasWeightedSummary
        ? `<div class="weighted-summary-bar">
                <span><strong>${course.isPartialCourseWeight
                    ? `Điểm tổng hợp tạm tính (${escapeHtml(course.assessedWeightPercent ?? 0)}% trọng số học phần):`
                    : 'Điểm tổng hợp học phần (100% trọng số):'}</strong></span>
                <span class="weighted-summary-score">${escapeHtml(Number(course.weightedCourseScore10).toFixed(1))} / 10${course.weightedLetterGrade ? ` (Điểm chữ: ${escapeHtml(course.weightedLetterGrade)})` : ''}</span>
           </div>`
        : '';

    // Bảng 3: Chuẩn đầu ra học phần (CLO) nếu học phần có công bố CLO
    const rawClos = radarPayload?.radarData
        ? radarPayload.radarData.map((r) => ({
            code: r.code,
            description: r.fullDescription || r.description,
            bloomLevel: r.bloomLevel,
            threshold: r.threshold ?? course.studentThreshold ?? 50,
            scorePercent: r.studentScore,
            status: r.status,
        }))
        : Array.isArray(course.clos)
            ? course.clos
            : [];

    const showCloSection = course.showCloToStudents !== false && rawClos.length > 0;
    const cloRowsHtml = showCloSection
        ? rawClos
            .map((clo, idx) => {
                const hasScore = clo.scorePercent !== null
                    && clo.scorePercent !== undefined
                    && clo.status !== 'pending'
                    && clo.status !== 'unassessed';
                const scorePercentStr = hasScore && Number.isFinite(Number(clo.scorePercent))
                    ? `${Number(clo.scorePercent).toFixed(1)}%`
                    : '—';
                const statusLabel = hasScore
                    ? Number(clo.scorePercent) >= Number(clo.threshold || 50)
                        ? 'Đạt chuẩn'
                        : 'Chưa đạt'
                    : 'Chưa đo lường';
                const statusClass = hasScore ? '' : 'text-muted';

                return `
                    <tr>
                        <td class="text-center">${idx + 1}</td>
                        <td class="text-center font-bold">${escapeHtml(clo.code)}</td>
                        <td>${escapeHtml(clo.description || '')}</td>
                        <td class="text-center">${escapeHtml(formatBloomLabel(clo.bloomLevel))}</td>
                        <td class="text-center">${escapeHtml(clo.threshold ?? 50)}%</td>
                        <td class="text-center ${hasScore ? 'font-bold' : 'text-muted'}">${escapeHtml(scorePercentStr)}</td>
                        <td class="text-center ${statusClass}">${escapeHtml(statusLabel)}</td>
                    </tr>`;
            })
            .join('')
        : '';

    const nowStr = new Date().toLocaleString('vi-VN');

    return `<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8" />
    <title>Phiếu Kết quả Học phần - ${escapeHtml(courseCode)} - ${escapeHtml(studentCode)}</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 14mm 14mm 14mm 14mm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            margin: 0;
            padding: 16px;
            font-family: "Times New Roman", Times, serif;
            color: #0f172a;
            background: #ffffff;
            font-size: 12.5px;
            line-height: 1.45;
        }
        .sheet-toolbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            max-width: 820px;
            margin: 0 auto 16px;
            padding: 10px 14px;
            border: 1px solid #bfdbfe;
            border-radius: 8px;
            background: #eff6ff;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .sheet-toolbar__note {
            font-size: 12px;
            color: #1e3a8a;
            font-weight: 600;
        }
        .sheet-toolbar__actions {
            display: flex;
            gap: 8px;
        }
        .sheet-btn {
            height: 32px;
            padding: 0 14px;
            border-radius: 6px;
            border: 1px solid #2563eb;
            background: #2563eb;
            color: #ffffff;
            font-size: 12px;
            font-weight: 700;
            cursor: pointer;
        }
        .sheet-btn--close {
            border-color: #cbd5e1;
            background: #ffffff;
            color: #334155;
        }
        .sheet-container {
            max-width: 820px;
            margin: 0 auto;
        }
        .official-header {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            margin-bottom: 18px;
            text-align: center;
        }
        .official-header__org {
            font-size: 11.5px;
            text-transform: uppercase;
            line-height: 1.35;
        }
        .official-header__org strong {
            display: block;
            font-size: 12px;
        }
        .official-header__nation {
            font-size: 11.5px;
            line-height: 1.35;
        }
        .official-header__nation strong {
            display: block;
            font-size: 12px;
            text-transform: uppercase;
        }
        .header-divider {
            width: 110px;
            height: 1px;
            background: #0f172a;
            margin: 4px auto 0;
        }
        .sheet-title-block {
            text-align: center;
            margin-bottom: 16px;
        }
        .sheet-title-block h1 {
            margin: 0;
            font-size: 17px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.02em;
        }
        .sheet-title-block p {
            margin: 4px 0 0;
            font-size: 12.5px;
            font-style: italic;
        }
        .meta-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 6px 20px;
            padding: 10px 12px;
            border: 1px solid #334155;
            margin-bottom: 14px;
            font-size: 12.5px;
        }
        .meta-item--full {
            grid-column: 1 / -1;
        }
        .section-heading {
            margin: 14px 0 6px;
            font-size: 13px;
            font-weight: 700;
            text-transform: uppercase;
        }
        table.score-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
            font-size: 12px;
        }
        table.score-table th,
        table.score-table td {
            border: 1px solid #1e293b;
            padding: 6px 7px;
            vertical-align: middle;
        }
        table.score-table th {
            background: #f1f5f9;
            font-weight: 700;
            text-align: center;
        }
        .comp-th-title {
            font-weight: 700;
        }
        .comp-th-weight {
            font-size: 10.5px;
            font-weight: 400;
        }
        .col-comp-val {
            text-align: center;
            font-weight: 700;
            min-width: 58px;
            height: 30px;
        }
        .text-center {
            text-align: center;
        }
        .font-bold {
            font-weight: 700;
        }
        .text-muted {
            color: #64748b;
            font-style: italic;
        }
        .exam-comp-sub {
            font-size: 11px;
            color: #475569;
            margin-top: 2px;
        }
        .weighted-summary-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 8px 12px;
            margin: 6px 0 8px;
            border: 1px solid #1e293b;
            background: #f8fafc;
            font-size: 12.5px;
        }
        .weighted-summary-score {
            font-weight: 700;
            font-size: 13px;
        }
        .sheet-note {
            font-size: 11.5px;
            font-style: italic;
            color: #334155;
            margin: 4px 0 14px;
        }
        .signature-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 16px;
            margin-top: 22px;
            text-align: center;
            font-size: 12px;
        }
        .signature-box strong {
            display: block;
            text-transform: uppercase;
            font-size: 11.5px;
        }
        .signature-box em {
            display: block;
            font-size: 11px;
            margin-bottom: 54px;
        }
        .sheet-footer {
            margin-top: 16px;
            padding-top: 8px;
            border-top: 1px dashed #94a3b8;
            display: flex;
            justify-content: space-between;
            font-size: 10.5px;
            color: #475569;
        }
        @media print {
            body {
                padding: 0;
            }
            .sheet-toolbar {
                display: none !important;
            }
        }
    </style>
</head>
<body>
    <div class="sheet-toolbar">
        <span class="sheet-toolbar__note">
            Bản xem trước Phiếu Kết quả Bài thi Học phần [${escapeHtml(courseCode)}] ${escapeHtml(courseName)} (${exams.length} bài thi)
        </span>
        <div class="sheet-toolbar__actions">
            <button type="button" class="sheet-btn" onclick="window.print()">In / Lưu PDF</button>
            <button type="button" class="sheet-btn sheet-btn--close" onclick="window.close()">Đóng cửa sổ</button>
        </div>
    </div>

    <div class="sheet-container">
        <div class="official-header">
            <div class="official-header__org">
                <span>PHÒNG ĐÀO TẠO &amp; KHẢO THÍ</span>
                <strong>HỆ THỐNG KHẢO THÍ &amp; ĐÁNH GIÁ CHUẨN ĐẦU RA ĐẠI HỌC</strong>
                <div class="header-divider"></div>
            </div>
            <div class="official-header__nation">
                <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong>
                <span><strong>Độc lập - Tự do - Hạnh phúc</strong></span>
                <div class="header-divider"></div>
            </div>
        </div>

        <div class="sheet-title-block">
            <h1>PHIẾU KẾT QUẢ BÀI THI HỌC PHẦN</h1>
            <p>Học kỳ: ${escapeHtml(semesterLabel)} • Lớp học phần: ${escapeHtml(classCode)}</p>
        </div>

        <div class="meta-grid">
            <div><strong>Họ và tên sinh viên:</strong> ${escapeHtml(studentName)}</div>
            <div><strong>Mã số sinh viên (MSSV):</strong> ${escapeHtml(studentCode)}</div>
            <div><strong>Lớp sinh hoạt / Niên khóa:</strong> ${escapeHtml(cohortClass)}</div>
            <div><strong>Email học vụ:</strong> ${escapeHtml(studentEmail)}</div>
            <div><strong>Mã học phần:</strong> ${escapeHtml(courseCode)}</div>
            <div><strong>Số tín chỉ:</strong> ${escapeHtml(credits)} TC</div>
            <div class="meta-item--full"><strong>Tên học phần:</strong> ${escapeHtml(courseName)}</div>
            <div class="meta-item--full"><strong>Giảng viên giảng dạy:</strong> ${escapeHtml(teacherName)}</div>
        </div>

        <div class="section-heading">I. BẢNG ĐIỂM CÁC BÀI THI CỦA HỌC PHẦN</div>
        <table class="score-table" aria-label="Bảng điểm các bài thi của học phần">
            <thead>
                <tr>
                    <th style="width: 36px;">STT</th>
                    <th>Tên bài thi / Thành phần đánh giá</th>
                    <th style="width: 64px;">Mã đề</th>
                    <th style="width: 64px;">Số câu đúng</th>
                    <th style="width: 74px;">Điểm bài thi<br/>(Hệ 10)</th>
                    <th style="width: 72px;">Tỷ lệ đạt<br/>(%)</th>
                    <th style="width: 140px;">Đánh giá Rubric bài thi</th>
                    <th style="width: 125px;">Thời gian nộp bài</th>
                </tr>
            </thead>
            <tbody>
                ${examDetailRows}
            </tbody>
        </table>
        ${weightedSummaryHtml}
        <div class="sheet-note">
            * Ghi chú: Điểm của bài thi nào phản ánh kết quả độc lập của bài thi đó (thang điểm 10 và mức đánh giá Rubric tương ứng của bài thi).
        </div>

        ${showCloSection ? `
        <div class="section-heading">II. KẾT QUẢ ĐÁNH GIÁ CHUẨN ĐẦU RA HỌC PHẦN (CLO)</div>
        <table class="score-table" aria-label="Bảng đánh giá chuẩn đầu ra học phần">
            <thead>
                <tr>
                    <th style="width: 38px;">STT</th>
                    <th style="width: 66px;">Mã CLO</th>
                    <th>Mô tả Chuẩn đầu ra học phần</th>
                    <th style="width: 74px;">Bậc Bloom</th>
                    <th style="width: 68px;">Ngưỡng đạt</th>
                    <th style="width: 74px;">Mức đạt (%)</th>
                    <th style="width: 78px;">Đánh giá</th>
                </tr>
            </thead>
            <tbody>
                ${cloRowsHtml}
            </tbody>
        </table>
        ` : ''}

        <div class="signature-grid">
            <div class="signature-box">
                <strong>SINH VIÊN TRÍCH XUẤT</strong>
                <em>(Ký và ghi rõ họ tên)</em>
                <span>${escapeHtml(studentName)}</span>
            </div>
            <div class="signature-box">
                <strong>GIẢNG VIÊN PHỤ TRÁCH</strong>
                <em>(Ký và ghi rõ họ tên)</em>
                <span>${escapeHtml(teacherName)}</span>
            </div>
            <div class="signature-box">
                <strong>PHÒNG ĐÀO TẠO &amp; KHẢO THÍ</strong>
                <em>(Xác nhận lưu trữ học vụ)</em>
                <span>Hệ thống Khảo thí Học vụ</span>
            </div>
        </div>

        <div class="sheet-footer">
            <span>Trích xuất từ Hệ thống Khảo thí &amp; Đánh giá Chuẩn đầu ra Đại học</span>
            <span>Thời gian trích xuất: ${escapeHtml(nowStr)}</span>
        </div>
    </div>
</body>
</html>`;
}

/**
 * Mở cửa sổ in / xuất PDF Phiếu Kết quả Học phần cho đúng 1 học phần được chọn.
 */
export function printCourseTranscript(course, student = {}, radarPayload = null) {
    const html = buildCourseTranscriptHtml(course, student, radarPayload);
    if (!html || typeof window === 'undefined') return html;

    const printWin = window.open('', '_blank', 'width=980,height=760');
    if (printWin && printWin.document) {
        printWin.document.open();
        printWin.document.write(html);
        printWin.document.close();
        try {
            printWin.opener = null;
        } catch {
            // Bỏ qua nếu trình duyệt khóa ghi thuộc tính opener
        }
        printWin.focus();
        setTimeout(() => {
            try {
                printWin.print();
            } catch {
                // Người dùng có thể bấm nút "In / Lưu PDF" trực tiếp trên thanh công cụ bản xem trước
            }
        }, 180);
        return html;
    }

    // Fallback qua iframe ẩn nếu trình duyệt chặn popup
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

    return html;
}
