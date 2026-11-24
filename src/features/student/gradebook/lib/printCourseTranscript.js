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

    const components = Array.isArray(course.components) ? course.components : [];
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

    const finalScoreText = formatScore10OrBlank(course.finalScore10);
    const gpa4Text = course.gpa4 !== null && course.gpa4 !== undefined && course.gpa4 !== '' && Number.isFinite(Number(course.gpa4))
        ? Number(course.gpa4).toFixed(1)
        : '';
    const letterGradeText = course.letterGrade && course.letterGrade !== '—' ? course.letterGrade : '';
    const resultText = finalScoreText !== '' ? (course.isPassed ? 'Đạt' : 'Chưa đạt') : '';

    const formulaText = components.length > 0
        ? components.map((c) => `${c.name} (${Number(c.weight || 0)}%)`).join(' + ')
        : 'Theo đề cương chi tiết học phần';

    // Bảng 1: Các cột điểm thành phần động theo đúng số lượng thành phần của học phần
    const dynamicComponentHeaders = components
        .map(
            (comp) => `
                <th class="col-comp">
                    <div class="comp-th-title">${escapeHtml(comp.name)}</div>
                    <div class="comp-th-weight">(${escapeHtml(Number(comp.weight || 0))}%)</div>
                </th>`
        )
        .join('');

    const dynamicComponentCells = components
        .map((comp) => {
            const scoreStr = formatScore10OrBlank(comp.score10);
            return `<td class="col-comp-val">${escapeHtml(scoreStr)}</td>`;
        })
        .join('');

    // Bảng 2: Chi tiết bài thi của từng thành phần đánh giá
    const componentDetailRows = components
        .map((comp, idx) => {
            const weightPercent = Number(comp.weight || 0);
            const scoreStr = formatScore10OrBlank(comp.score10);
            const contributionStr = scoreStr !== ''
                ? (Math.round(Number(comp.score10) * (weightPercent / 100) * 100) / 100).toFixed(2)
                : '';
            const submittedDateStr = comp.submittedAt
                ? new Date(comp.submittedAt).toLocaleString('vi-VN')
                : '';

            return `
                <tr>
                    <td class="text-center">${idx + 1}</td>
                    <td><strong>${escapeHtml(comp.name)}</strong></td>
                    <td class="text-center">${escapeHtml(weightPercent)}%</td>
                    <td>${escapeHtml(comp.quizTitle || '')}</td>
                    <td class="text-center">${escapeHtml(submittedDateStr)}</td>
                    <td class="text-center font-bold">${escapeHtml(scoreStr)}</td>
                    <td class="text-center">${escapeHtml(contributionStr)}</td>
                </tr>`;
        })
        .join('');

    // Bảng 3: Chuẩn đầu ra học phần (CLO) nếu học phần có công bố CLO
    const rawClos = radarPayload?.radarData
        ? radarPayload.radarData.map((r) => ({
            code: r.code,
            description: r.fullDescription || r.description,
            bloomLevel: r.bloomLevel,
            threshold: r.threshold ?? course.studentThreshold ?? 50,
            scorePercent: r.studentScore,
            status: r.status,
            rubricEvaluation: r.rubricEvaluation,
        }))
        : Array.isArray(course.clos)
            ? course.clos
            : [];

    const showCloSection = course.showCloToStudents !== false && rawClos.length > 0;
    const cloRowsHtml = showCloSection
        ? rawClos
            .map((clo, idx) => {
                const hasScore = clo.scorePercent !== null && clo.scorePercent !== undefined && clo.status !== 'pending';
                const scorePercentStr = hasScore && Number.isFinite(Number(clo.scorePercent))
                    ? `${Number(clo.scorePercent).toFixed(1)}%`
                    : '';
                const rubricLabel = hasScore && clo.rubricEvaluation?.label
                    ? clo.rubricEvaluation.label
                    : '';
                const statusLabel = hasScore
                    ? Number(clo.scorePercent) >= Number(clo.threshold || 50)
                        ? 'Đạt chuẩn'
                        : 'Chưa đạt'
                    : '';

                return `
                    <tr>
                        <td class="text-center">${idx + 1}</td>
                        <td class="text-center font-bold">${escapeHtml(clo.code)}</td>
                        <td>${escapeHtml(clo.description || '')}</td>
                        <td class="text-center">${escapeHtml(clo.bloomLevel || '—')}</td>
                        <td class="text-center">${escapeHtml(clo.threshold ?? 50)}%</td>
                        <td class="text-center font-bold">${escapeHtml(scorePercentStr)}</td>
                        <td class="text-center">${escapeHtml(rubricLabel)}</td>
                        <td class="text-center">${escapeHtml(statusLabel)}</td>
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
            Bản xem trước Phiếu Kết quả Học phần [${escapeHtml(courseCode)}] ${escapeHtml(courseName)} (${components.length} cột điểm thành phần)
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
                <strong>HỆ THỐNG KHẢO THÍ &amp; ĐÁNH GIÁ CHUẨN ĐẦU RA EZQUIZZ</strong>
                <div class="header-divider"></div>
            </div>
            <div class="official-header__nation">
                <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong>
                <span><strong>Độc lập - Tự do - Hạnh phúc</strong></span>
                <div class="header-divider"></div>
            </div>
        </div>

        <div class="sheet-title-block">
            <h1>PHIẾU KẾT QUẢ HỌC TẬP HỌC PHẦN</h1>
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
            <div><strong>Giảng viên giảng dạy:</strong> ${escapeHtml(teacherName)}</div>
            <div><strong>Cấu trúc trọng số:</strong> ${escapeHtml(formulaText)}</div>
        </div>

        <div class="section-heading">I. BẢNG ĐIỂM THÀNH PHẦN &amp; TỔNG KẾT HỌC PHẦN</div>
        <table class="score-table" aria-label="Bảng điểm thành phần học phần">
            <thead>
                <tr>
                    <th style="width: 38px;">STT</th>
                    <th style="width: 86px;">Mã lớp học phần</th>
                    <th>Tên môn học/học phần</th>
                    <th style="width: 46px;">Số tín chỉ</th>
                    ${dynamicComponentHeaders}
                    <th style="width: 68px;">Điểm tổng kết</th>
                    <th style="width: 62px;">Thang điểm 4</th>
                    <th style="width: 54px;">Điểm chữ</th>
                    <th style="width: 62px;">Ghi chú</th>
                    <th style="width: 52px;">Đạt</th>
                </tr>
            </thead>
            <tbody>
                <tr class="semester-group-row">
                    <td colspan="${components.length + 9}" style="font-weight: 700; color: #1d4ed8; background: #f8fafc;">
                        ${escapeHtml(semesterLabel)}
                    </td>
                </tr>
                <tr>
                    <td class="text-center">1</td>
                    <td class="text-center font-bold">${escapeHtml(classCode !== '—' && classCode !== 'Lớp học phần' ? classCode : courseCode)}</td>
                    <td>${escapeHtml(courseName)}</td>
                    <td class="text-center">${escapeHtml(credits)}</td>
                    ${dynamicComponentCells}
                    <td class="col-comp-val">${escapeHtml(finalScoreText)}</td>
                    <td class="col-comp-val">${escapeHtml(gpa4Text)}</td>
                    <td class="col-comp-val">${escapeHtml(letterGradeText)}</td>
                    <td class="col-note-val text-center">${escapeHtml(course.note || '')}</td>
                    <td class="col-comp-val">${escapeHtml(resultText)}</td>
                </tr>
            </tbody>
        </table>
        <div class="sheet-note">
            * Ghi chú: Các cột điểm thành phần hiển thị theo đúng cấu trúc đánh giá của học phần (${components.length} thành phần). Thành phần chưa tổ chức thi hoặc chưa công bố điểm được để trống.
        </div>

        <div class="section-heading">II. CHI TIẾT CÁC BÀI THI THÀNH PHẦN</div>
        <table class="score-table" aria-label="Chi tiết các bài thi thành phần">
            <thead>
                <tr>
                    <th style="width: 40px;">STT</th>
                    <th>Thành phần đánh giá</th>
                    <th style="width: 78px;">Trọng số</th>
                    <th>Bài thi / Đợt đánh giá liên kết</th>
                    <th style="width: 135px;">Thời gian nộp bài</th>
                    <th style="width: 82px;">Điểm đạt<br/>(Hệ 10)</th>
                    <th style="width: 85px;">Điểm quy đổi<br/>trọng số</th>
                </tr>
            </thead>
            <tbody>
                ${componentDetailRows}
            </tbody>
        </table>

        ${showCloSection ? `
        <div class="section-heading">III. KẾT QUẢ ĐÁNH GIÁ CHUẨN ĐẦU RA HỌC PHẦN (CLO)</div>
        <table class="score-table" aria-label="Bảng đánh giá chuẩn đầu ra học phần">
            <thead>
                <tr>
                    <th style="width: 38px;">STT</th>
                    <th style="width: 66px;">Mã CLO</th>
                    <th>Mô tả Chuẩn đầu ra học phần</th>
                    <th style="width: 74px;">Bậc Bloom</th>
                    <th style="width: 68px;">Ngưỡng đạt</th>
                    <th style="width: 74px;">Mức đạt (%)</th>
                    <th style="width: 95px;">Mức năng lực</th>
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
                <span>Hệ thống EZQuizz</span>
            </div>
        </div>

        <div class="sheet-footer">
            <span>Trích xuất từ Hệ thống Khảo thí &amp; Đánh giá Chuẩn đầu ra Đại học EZQuizz</span>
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

    const printWin = window.open('', '_blank', 'width=980,height=760,noopener,noreferrer');
    if (printWin && printWin.document) {
        printWin.document.open();
        printWin.document.write(html);
        printWin.document.close();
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
