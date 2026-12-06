const ExcelJS = require('exceljs');

const DOMAIN_LABELS = {
    cognitive: 'Nhận thức',
    skill: 'Kỹ năng',
    attitude: 'Thái độ',
    psychomotor: 'Kỹ năng',
    affective: 'Thái độ',
};

const BLOOM_LABELS = {
    remember: 'Bậc 1: Nhớ (Remember)',
    understand: 'Bậc 2: Hiểu (Understand)',
    apply: 'Bậc 3: Vận dụng (Apply)',
    analyze: 'Bậc 4: Phân tích (Analyze)',
    evaluate: 'Bậc 5: Đánh giá (Evaluate)',
    create: 'Bậc 6: Sáng tạo (Create)',
};

function isCloUnassessed(clo = {}) {
    return clo.status === 'unassessed'
        || clo.isAssessed === false
        || Number(clo.assessedCount ?? clo.totalStudents ?? 1) === 0;
}

/**
 * Tạo workbook Excel (.xlsx) chuyên nghiệp cho Báo cáo Kiểm định Chuẩn đầu ra (CLO Attainment)
 * Đáp ứng tiêu chuẩn minh chứng bảo đảm chất lượng giáo dục AUN-QA / MOET.
 */
async function generateCourseAttainmentExcel(data) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Academic Examination & Accreditation Platform';
    workbook.created = new Date();
    workbook.modified = new Date();

    const course = data.course || {};
    const clos = data.clos || [];
    const students = data.students || [];
    const warnings = data.warnings || [];
    const totalStudents = data.totalStudents || students.length || 0;
    const studentThreshold = Number(course.studentThreshold ?? 50);
    const classTarget = Number(course.classTarget ?? 70);

    // Tính toán số liệu tổng quan
    const metClosCount = clos.filter((c) => c.isMet).length;
    const totalClosCount = clos.length;
    const cloCompletionRate = totalClosCount > 0 ? Math.round((metClosCount / totalClosCount) * 100) : 0;
    const isOverallMet = cloCompletionRate >= 80;

    const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    const headerBorder = {
        top: { style: 'medium', color: { argb: 'FF1E3A8A' } },
        left: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
        right: { style: 'thin', color: { argb: 'FF94A3B8' } },
    };

    // ══════════════════════════════════════════════════════════════════════════
    // SHEET 1: TỔNG QUAN & MỨC ĐẠT CLO CẤP LỚP
    // ══════════════════════════════════════════════════════════════════════════
    const ws1 = workbook.addWorksheet('Tổng quan & Mức đạt CLO', {
        views: [{ showGridLines: true }],
        pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    // Cấu hình độ rộng cột Sheet 1
    ws1.columns = [
        { key: 'colA', width: 8 },   // STT
        { key: 'colB', width: 14 },  // Mã CLO
        { key: 'colC', width: 44 },  // Mô tả
        { key: 'colD', width: 24 },  // Miền năng lực
        { key: 'colE', width: 24 },  // Bậc Bloom
        { key: 'colF', width: 16 },  // Chỉ tiêu lớp (tau)
        { key: 'colG', width: 18 },  // Tỷ lệ đạt lớp (R)
        { key: 'colH', width: 16 },  // Điểm TB (A)
        { key: 'colI', width: 22 },  // Kết luận
    ];

    // Banner Tiêu đề chính
    ws1.mergeCells('A2:I2');
    const titleCell = ws1.getCell('A2');
    titleCell.value = 'BÁO CÁO ĐÁNH GIÁ MỨC ĐỘ ĐẠT CHUẨN ĐẦU RA HỌC PHẦN (CLO ATTAINMENT REPORT)';
    titleCell.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    ws1.getRow(2).height = 34;

    // Subtitle
    ws1.mergeCells('A3:I3');
    const subtitleCell = ws1.getCell('A3');
    subtitleCell.value = 'Khung tiêu chuẩn bảo đảm chất lượng Outcome-Based Education (OBE) • Tiêu chuẩn AUN-QA / MOET';
    subtitleCell.font = { name: 'Segoe UI', size: 10, italic: true, color: { argb: 'FFE2E8F0' } };
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    subtitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    ws1.getRow(3).height = 20;

    // Khoảng trống
    ws1.getRow(4).height = 8;

    // HỘP THÔNG TIN HỌC PHẦN & CHỈ TIÊU (Rows 5 - 9)
    const infoBg = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    const labelFont = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF334155' } };
    const valFont = { name: 'Segoe UI', size: 10, color: { argb: 'FF0F172A' } };
    const valBoldFont = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF0F172A' } };

    const setMetaRow = (rowNum, label1, val1, label2, val2, highlight2 = false) => {
        const row = ws1.getRow(rowNum);
        row.height = 22;

        ws1.mergeCells(`A${rowNum}:B${rowNum}`);
        const cA = ws1.getCell(`A${rowNum}`);
        cA.value = label1;
        cA.font = labelFont;
        cA.alignment = { vertical: 'middle' };
        cA.fill = infoBg;
        cA.border = thinBorder;

        ws1.mergeCells(`C${rowNum}:D${rowNum}`);
        const cC = ws1.getCell(`C${rowNum}`);
        cC.value = val1;
        cC.font = valBoldFont;
        cC.alignment = { vertical: 'middle' };
        cC.fill = infoBg;
        cC.border = thinBorder;

        ws1.mergeCells(`E${rowNum}:F${rowNum}`);
        const cE = ws1.getCell(`E${rowNum}`);
        cE.value = label2;
        cE.font = labelFont;
        cE.alignment = { vertical: 'middle' };
        cE.fill = infoBg;
        cE.border = thinBorder;

        ws1.mergeCells(`G${rowNum}:I${rowNum}`);
        const cG = ws1.getCell(`G${rowNum}`);
        cG.value = val2;
        cG.font = highlight2
            ? { name: 'Segoe UI', size: 10, bold: true, color: { argb: isOverallMet ? 'FF166534' : 'FF991B1B' } }
            : valBoldFont;
        cG.alignment = { vertical: 'middle' };
        cG.fill = highlight2
            ? { type: 'pattern', pattern: 'solid', fgColor: { argb: isOverallMet ? 'FFDCFCE7' : 'FFFEE2E2' } }
            : infoBg;
        cG.border = thinBorder;
    };

    setMetaRow(5, 'Học phần:', `${course.code || 'N/A'} - ${course.name || 'Học phần'}`, 'Ngưỡng cá nhân (θ):', `${studentThreshold}% (Điểm tối thiểu SV cần đạt)`);
    setMetaRow(6, 'Số tín chỉ:', `${course.credits || 3} tín chỉ`, 'Chỉ tiêu lớp (τ):', `${classTarget}% (Tỷ lệ SV lớp cần đạt CLO)`);
    setMetaRow(7, 'Tổng sinh viên đánh giá:', `${totalStudents} sinh viên`, 'Mức độ đạt chuẩn CLO:', `${metClosCount} / ${totalClosCount} CLO (${cloCompletionRate}%)`, true);
    setMetaRow(8, 'Ngày trích xuất:', new Date().toLocaleString('vi-VN'), 'Kết luận tổng thể:', isOverallMet ? '✓ ĐẠT MỤC TIÊU KIỂM ĐỊNH KHÓA HỌC' : '⚠ CẦN CẢI TIẾN NÂNG CAO MỨC ĐẠT CLO', true);

    ws1.getRow(9).height = 12;

    // SECTION 1: BẢNG TỔNG HỢP CẤP LỚP (Row 10)
    ws1.mergeCells('A10:I10');
    const sec1 = ws1.getCell('A10');
    sec1.value = 'I. BẢNG TỔNG HỢP MỨC ĐỘ ĐẠT CHUẨN ĐẦU RA (CLO) CẤP LỚP';
    sec1.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    sec1.alignment = { vertical: 'middle', indent: 1 };
    sec1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    ws1.getRow(10).height = 28;

    // Header bảng CLO (Row 11)
    const headerRow1 = ws1.getRow(11);
    headerRow1.height = 28;
    const headers1 = [
        'STT',
        'Mã CLO',
        'Mô tả chuẩn đầu ra (CLO)',
        'Miền năng lực',
        'Bậc nhận thức Bloom',
        'Chỉ tiêu lớp (τ)',
        'Tỷ lệ đạt lớp (R)',
        'Điểm TB lớp (A)',
        'Kết luận kiểm định',
    ];

    headers1.forEach((txt, idx) => {
        const cell = headerRow1.getCell(idx + 1);
        cell.value = txt;
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
        cell.border = headerBorder;
    });

    // Dữ liệu từng CLO
    let currentRow1 = 12;
    clos.forEach((c, index) => {
        const row = ws1.getRow(currentRow1);
        row.height = 26;
        const isZebra = index % 2 === 1;
        const rowBg = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isZebra ? 'FFF8FAFC' : 'FFFFFFFF' },
        };

        const domainText = DOMAIN_LABELS[c.domain] || c.domain || 'Nhận thức';
        const bloomText = BLOOM_LABELS[c.bloomLevel] || c.bloomLevel || 'Hiểu (Understand)';
        const targetVal = Number(c.target ?? classTarget);
        const isUnassessed = c.status === 'unassessed'
            || c.isAssessed === false
            || Number(c.assessedCount ?? c.totalStudents ?? 1) === 0;
        const passRateVal = Number(c.passRate ?? 0);
        const avgScoreVal = Number(c.averageAttainment ?? 0);
        const isMet = !isUnassessed && Boolean(c.isMet || passRateVal >= targetVal);

        row.getCell(1).value = index + 1;
        row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(2).value = c.code;
        row.getCell(2).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF1E40AF' } };
        row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(3).value = c.description;
        row.getCell(3).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

        row.getCell(4).value = domainText;
        row.getCell(4).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(5).value = bloomText;
        row.getCell(5).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(6).value = `${targetVal.toFixed(1)}%`;
        row.getCell(6).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(7).value = isUnassessed ? '—' : `${passRateVal.toFixed(1)}%`;
        row.getCell(7).font = { name: 'Segoe UI', size: 10, bold: !isUnassessed };
        row.getCell(7).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(8).value = isUnassessed ? '—' : `${avgScoreVal.toFixed(1)}%`;
        row.getCell(8).alignment = { horizontal: 'center', vertical: 'middle' };

        // Cột kết luận với Badge màu sắc
        const statusCell = row.getCell(9);
        statusCell.value = isUnassessed ? 'Chưa đo lường' : (isMet ? '✓ ĐẠT CHỈ TIÊU' : '✗ CHƯA ĐẠT');
        statusCell.font = {
            name: 'Segoe UI',
            size: 10,
            bold: true,
            color: { argb: isUnassessed ? 'FF64748B' : (isMet ? 'FF166534' : 'FF991B1B') },
        };
        statusCell.alignment = { horizontal: 'center', vertical: 'middle' };
        statusCell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isUnassessed ? 'FFF1F5F9' : (isMet ? 'FFDCFCE7' : 'FFFEE2E2') },
        };

        for (let colIdx = 1; colIdx <= 9; colIdx++) {
            const cell = row.getCell(colIdx);
            if (colIdx !== 9) {
                cell.fill = rowBg;
                if (colIdx !== 2 && colIdx !== 7) {
                    cell.font = valFont;
                }
            }
            cell.border = thinBorder;
        }

        currentRow1++;
    });

    // Dòng tổng kết bảng 1
    const totalRow = ws1.getRow(currentRow1);
    totalRow.height = 26;
    ws1.mergeCells(`A${currentRow1}:E${currentRow1}`);
    const totTitle = ws1.getCell(`A${currentRow1}`);
    totTitle.value = 'TỔNG HỢP TOÀN KHÓA HỌC';
    totTitle.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    totTitle.alignment = { horizontal: 'center', vertical: 'middle' };

    totalRow.getCell(6).value = `${classTarget}%`;
    totalRow.getCell(6).alignment = { horizontal: 'center', vertical: 'middle' };
    totalRow.getCell(6).font = valBoldFont;

    const assessedClos = clos.filter((c) => !(
        c.status === 'unassessed'
        || c.isAssessed === false
        || Number(c.assessedCount ?? c.totalStudents ?? 1) === 0
    ));
    const avgPassRate = assessedClos.length > 0
        ? Math.round(assessedClos.reduce((acc, cur) => acc + Number(cur.passRate || 0), 0) / assessedClos.length)
        : 0;
    totalRow.getCell(7).value = assessedClos.length > 0 ? `${avgPassRate}%` : '—';
    totalRow.getCell(7).alignment = { horizontal: 'center', vertical: 'middle' };
    totalRow.getCell(7).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF1D4ED8' } };

    const avgAttainment = assessedClos.length > 0
        ? Math.round(assessedClos.reduce((acc, cur) => acc + Number(cur.averageAttainment || 0), 0) / assessedClos.length)
        : 0;
    totalRow.getCell(8).value = assessedClos.length > 0 ? `${avgAttainment}%` : '—';
    totalRow.getCell(8).alignment = { horizontal: 'center', vertical: 'middle' };
    totalRow.getCell(8).font = valBoldFont;

    const totStatus = totalRow.getCell(9);
    totStatus.value = `${metClosCount}/${totalClosCount} CLO ĐẠT`;
    totStatus.alignment = { horizontal: 'center', vertical: 'middle' };
    totStatus.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: isOverallMet ? 'FF166534' : 'FF991B1B' } };
    totStatus.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isOverallMet ? 'FFDCFCE7' : 'FFFEE2E2' } };

    for (let c = 1; c <= 9; c++) {
        const cell = totalRow.getCell(c);
        if (c !== 9) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
        }
        cell.border = thinBorder;
    }
    currentRow1 += 2;

    // SECTION 2: KHUYẾN NGHỊ & ĐỀ XUẤT CẢI TIẾN CHẤT LƯỢNG (CQI)
    ws1.mergeCells(`A${currentRow1}:I${currentRow1}`);
    const sec2 = ws1.getCell(`A${currentRow1}`);
    sec2.value = 'II. NHẬN XÉT ĐÁNH GIÁ & KẾ HOẠCH CẢI TIẾN LIÊN TỤC (CQI)';
    sec2.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    sec2.alignment = { vertical: 'middle', indent: 1 };
    sec2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
    ws1.getRow(currentRow1).height = 26;
    currentRow1++;

    const recommendationLines = [];
    const unassessedClos = clos.filter((c) => !assessedClos.includes(c));
    const failedAssessedClos = assessedClos.filter((c) => !c.isMet);

    if (totalClosCount === 0) {
        recommendationLines.push('• Học phần chưa khai báo Chuẩn đầu ra (CLO). Vui lòng thiết lập danh mục CLO để thực hiện đo lường kiểm định.');
    } else if (assessedClos.length === 0) {
        recommendationLines.push('• Chưa có dữ liệu bài thi đo lường các Chuẩn đầu ra (CLO) của học phần này.');
    } else if (failedAssessedClos.length === 0 && unassessedClos.length === 0) {
        recommendationLines.push(`• 100% Chuẩn đầu ra học phần đều đạt chỉ tiêu lớp (≥ ${classTarget}%). Chất lượng đào tạo và phân bổ ngân hàng câu hỏi đáp ứng rất tốt chuẩn đầu ra.`);
    } else {
        if (failedAssessedClos.length > 0) {
            const failedCodes = failedAssessedClos.map((c) => c.code).join(', ');
            recommendationLines.push(`• Cần cải tiến các Chuẩn đầu ra chưa đạt chỉ tiêu: ${failedCodes}.`);
            recommendationLines.push('• Đề xuất: Giảng viên tăng cường bài tập thực hành, bổ sung câu hỏi ôn tập ở các bậc nhận thức tương ứng và hỗ trợ phụ đạo sinh viên yếu.');
        }
        if (unassessedClos.length > 0) {
            const unassessedCodes = unassessedClos.map((c) => c.code).join(', ');
            recommendationLines.push(`• Các Chuẩn đầu ra chưa có dữ liệu đo lường (${unassessedClos.length}): ${unassessedCodes}. Cần bổ sung câu hỏi gắn mã CLO tương ứng vào đề thi.`);
        }
    }

    if (warnings && warnings.length > 0) {
        warnings.forEach((w) => {
            recommendationLines.push(`• Cảnh báo hệ thống: ${w}`);
        });
    }

    recommendationLines.push('• Báo cáo này được kết xuất tự động từ Hệ thống Khảo thí & Đánh giá Chuẩn đầu ra theo chuẩn AUN-QA.');

    recommendationLines.forEach((line) => {
        const r = ws1.getRow(currentRow1);
        r.height = 22;
        ws1.mergeCells(`A${currentRow1}:I${currentRow1}`);
        const c = ws1.getCell(`A${currentRow1}`);
        c.value = line;
        c.font = { name: 'Segoe UI', size: 9.5, italic: true, color: { argb: 'FF334155' } };
        c.alignment = { vertical: 'middle', indent: 1 };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        c.border = thinBorder;
        currentRow1++;
    });

    // ══════════════════════════════════════════════════════════════════════════
    // SHEET 2: MA TRẬN MỨC ĐẠT TỪNG SINH VIÊN
    // ══════════════════════════════════════════════════════════════════════════
    const ws2 = workbook.addWorksheet('Ma trận Sinh viên - CLO', {
        views: [{ showGridLines: true }],
        pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    // Cấu hình cột Sheet 2
    const baseCols = [
        { key: 'stt', width: 8 },
        { key: 'name', width: 26 },
        { key: 'email', width: 30 },
        { key: 'overall', width: 20 },
        { key: 'status', width: 18 },
    ];
    clos.forEach((c) => {
        baseCols.push({ key: c.code, width: 15 });
    });
    ws2.columns = baseCols;

    // Banner Sheet 2
    const totalColsSheet2 = 5 + clos.length;
    const lastColLetter = ws2.getColumn(totalColsSheet2).letter;

    ws2.mergeCells(`A2:${lastColLetter}2`);
    const titleCell2 = ws2.getCell('A2');
    titleCell2.value = 'MA TRẬN ĐÁNH GIÁ MỨC ĐỘ ĐẠT CHUẨN ĐẦU RA TỪNG SINH VIÊN';
    titleCell2.font = { name: 'Segoe UI', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell2.alignment = { horizontal: 'center', vertical: 'middle' };
    titleCell2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    ws2.getRow(2).height = 32;

    ws2.mergeCells(`A3:${lastColLetter}3`);
    const subCell2 = ws2.getCell('A3');
    subCell2.value = `Học phần: ${course.code || ''} - ${course.name || ''} • Ngưỡng cá nhân đạt chuẩn (θ): ${studentThreshold}%`;
    subCell2.font = { name: 'Segoe UI', size: 10, italic: true, color: { argb: 'FFE2E8F0' } };
    subCell2.alignment = { horizontal: 'center', vertical: 'middle' };
    subCell2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    ws2.getRow(3).height = 20;

    ws2.getRow(4).height = 10;

    // Headers Sheet 2 (Row 5)
    const headerRow2 = ws2.getRow(5);
    headerRow2.height = 28;
    const h2Titles = ['STT', 'Họ và tên sinh viên', 'Email tài khoản', 'TB Mức đạt CLO (%)', 'Kết luận OBE'];
    clos.forEach((c) => h2Titles.push(`${c.code} (%)`));

    h2Titles.forEach((t, i) => {
        const cell = headerRow2.getCell(i + 1);
        cell.value = t;
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
        cell.border = headerBorder;
    });

    // Dữ liệu từng sinh viên
    let currentRow2 = 6;
    students.forEach((s, idx) => {
        const row = ws2.getRow(currentRow2);
        row.height = 24;
        const isZebra = idx % 2 === 1;
        const rowBg = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isZebra ? 'FFF8FAFC' : 'FFFFFFFF' },
        };

        const hasAnyAssessedClo = s.isAssessed !== false
            && s.status !== 'unassessed'
            && (clos.length === 0 || clos.some((c) => s.clos?.[c.code]?.assessed));
        const overallAvg = Number(s.averageAttainment ?? 0);
        const isPassedOverall = hasAnyAssessedClo && overallAvg >= studentThreshold;

        row.getCell(1).value = idx + 1;
        row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(2).value = s.name;
        row.getCell(2).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF0F172A' } };
        row.getCell(2).alignment = { horizontal: 'left', vertical: 'middle' };

        row.getCell(3).value = s.email;
        row.getCell(3).alignment = { horizontal: 'left', vertical: 'middle' };

        row.getCell(4).value = hasAnyAssessedClo ? `${overallAvg.toFixed(1)}%` : '—';
        row.getCell(4).font = hasAnyAssessedClo
            ? { name: 'Segoe UI', size: 10, bold: true }
            : { name: 'Segoe UI', size: 9.5, italic: true, color: { argb: 'FF94A3B8' } };
        row.getCell(4).alignment = { horizontal: 'center', vertical: 'middle' };

        const statusCell = row.getCell(5);
        if (!hasAnyAssessedClo) {
            statusCell.value = 'Chưa thi';
            statusCell.font = { name: 'Segoe UI', size: 9.5, italic: true, color: { argb: 'FF64748B' } };
            statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        } else {
            statusCell.value = isPassedOverall ? 'Đạt chuẩn' : 'Cần hỗ trợ';
            statusCell.font = {
                name: 'Segoe UI',
                size: 9.5,
                bold: true,
                color: { argb: isPassedOverall ? 'FF166534' : 'FF991B1B' },
            };
            statusCell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: isPassedOverall ? 'FFDCFCE7' : 'FFFEE2E2' },
            };
        }
        statusCell.alignment = { horizontal: 'center', vertical: 'middle' };

        for (let baseCol = 1; baseCol <= 5; baseCol++) {
            const cell = row.getCell(baseCol);
            if (baseCol !== 5) {
                cell.fill = rowBg;
                if (baseCol !== 2 && baseCol !== 4) cell.font = valFont;
            }
            cell.border = thinBorder;
        }

        // Các cột từng CLO cho sinh viên
        clos.forEach((c, cIdx) => {
            const cloColIdx = 6 + cIdx;
            const cloCell = row.getCell(cloColIdx);
            const sClo = s.clos ? s.clos[c.code] : null;

            if (sClo && sClo.assessed) {
                const p = Number(sClo.percent ?? 0);
                const cloThreshold = Number(sClo.threshold ?? c.threshold ?? studentThreshold);
                const isPassed = p >= cloThreshold;
                cloCell.value = `${p.toFixed(1)}%`;
                cloCell.font = {
                    name: 'Segoe UI',
                    size: 9.5,
                    bold: true,
                    color: { argb: isPassed ? 'FF166534' : 'FF991B1B' },
                };
                cloCell.alignment = { horizontal: 'center', vertical: 'middle' };
                cloCell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: isPassed ? 'FFDCFCE7' : 'FFFEE2E2' },
                };
            } else {
                cloCell.value = 'Chưa thi';
                cloCell.font = { name: 'Segoe UI', size: 9, italic: true, color: { argb: 'FF94A3B8' } };
                cloCell.alignment = { horizontal: 'center', vertical: 'middle' };
                cloCell.fill = rowBg;
            }
            cloCell.border = thinBorder;
        });

        currentRow2++;
    });

    // Dòng Thống kê Tỷ lệ Đạt theo từng CLO (Footer Sheet 2)
    const statPassRow = ws2.getRow(currentRow2);
    statPassRow.height = 24;
    ws2.mergeCells(`A${currentRow2}:E${currentRow2}`);
    const statTitle = ws2.getCell(`A${currentRow2}`);
    statTitle.value = `Tỷ lệ sinh viên đạt chuẩn (≥ ${studentThreshold}%)`;
    statTitle.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    statTitle.alignment = { horizontal: 'right', vertical: 'middle', indent: 1 };

    for (let i = 1; i <= 5; i++) {
        const cell = statPassRow.getCell(i);
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
        cell.border = thinBorder;
    }

    clos.forEach((c, cIdx) => {
        const cell = statPassRow.getCell(6 + cIdx);
        const unassessed = isCloUnassessed(c);
        const passRateVal = Number(c.passRate ?? 0);
        cell.value = unassessed ? '—' : `${passRateVal.toFixed(1)}%`;
        cell.font = {
            name: 'Segoe UI',
            size: 10,
            bold: !unassessed,
            color: { argb: unassessed ? 'FF64748B' : 'FF1E40AF' },
        };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
        cell.border = thinBorder;
    });

    return workbook;
}

function getColLetter(colIdx) {
    let temp = colIdx;
    let letter = '';
    while (temp > 0) {
        const mod = (temp - 1) % 26;
        letter = String.fromCharCode(65 + mod) + letter;
        temp = Math.floor((temp - mod) / 26);
    }
    return letter;
}

/**
 * Xuất Bảng Điểm Khảo Thí & Đánh Giá Chuẩn Đầu Ra (CLO) Lớp Học Phần Chuẩn Đại Học.
 * Định dạng chuẩn hành chính, border, font, màu sắc phù hợp lưu trữ khảo thí và kiểm định.
 */
async function generateClassGradebookExcel(data) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Academic Examination & Accreditation Platform';
    workbook.created = new Date();
    workbook.modified = new Date();

    const classData = data.class || {};
    const summary = data.summary || {};
    const quizzes = data.quizzes || [];
    const clos = data.clos || [];
    const students = data.students || [];
    const warnings = data.warnings || [];

    const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    const headerBorder = {
        top: { style: 'medium', color: { argb: 'FF1E3A8A' } },
        left: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
        right: { style: 'thin', color: { argb: 'FF94A3B8' } },
    };

    const infoBg = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    const labelFont = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF334155' } };
    const valFont = { name: 'Segoe UI', size: 10, color: { argb: 'FF0F172A' } };
    const valBoldFont = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF0F172A' } };

    // ══════════════════════════════════════════════════════════════════════════
    // SHEET 1: BẢNG ĐIỂM BÀI THI & ĐÁNH GIÁ CHUẨN ĐẦU RA (CLO) LỚP HỌC PHẦN
    // ══════════════════════════════════════════════════════════════════════════
    const ws1 = workbook.addWorksheet('Bảng Điểm & Chuẩn Đầu Ra', {
        views: [{ showGridLines: true }],
        pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    // Cấu hình các cột động ("Của bài nào ra bài đó"):
    // 1: STT, 2: MSSV, 3: Họ và tên đệm, 4: Tên, 5: Lớp NC,
    // [Quizzes...], TB Bài thi (Hệ 10), [CLOs...], TB Mức đạt CLO (%), Kết luận OBE
    const cols = [
        { key: 'stt', width: 6 },
        { key: 'student_code', width: 14 },
        { key: 'last_name', width: 22 },
        { key: 'first_name', width: 12 },
        { key: 'cohort_class', width: 14 },
    ];

    quizzes.forEach((q) => {
        cols.push({ key: `quiz_${q.id}`, width: 16 });
    });

    cols.push({ key: 'final_grade_10', width: 14 });

    clos.forEach((c) => {
        cols.push({ key: `clo_${c.code}`, width: 13 });
    });

    cols.push({ key: 'avg_clo_percent', width: 15 });
    cols.push({ key: 'clo_status', width: 18 });
    ws1.columns = cols;

    const totalCols = cols.length;
    const lastColLetter = getColLetter(totalCols);

    // Dòng 2: Quốc hiệu / Tiêu ngữ & Đơn vị đào tạo
    const midColLetter1 = getColLetter(Math.min(5, Math.floor(totalCols / 2)));
    const midColLetter2 = getColLetter(Math.min(6, Math.floor(totalCols / 2) + 1));

    ws1.mergeCells(`A2:${midColLetter1}2`);
    const uniCell = ws1.getCell('A2');
    uniCell.value = 'TRƯỜNG ĐẠI HỌC • PHÒNG ĐÀO TẠO & KHẢO THÍ\nBỘ MÔN / KHOA CHUYÊN MÔN';
    uniCell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF334155' } };
    uniCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

    ws1.mergeCells(`${midColLetter2}2:${lastColLetter}2`);
    const countryCell = ws1.getCell(`${midColLetter2}2`);
    countryCell.value = 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc';
    countryCell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF1E293B' } };
    countryCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    ws1.getRow(2).height = 30;

    // Dòng 3: Khoảng cách
    ws1.getRow(3).height = 6;

    // Dòng 4: Tiêu đề Bảng Điểm
    ws1.mergeCells(`A4:${lastColLetter}4`);
    const titleCell = ws1.getCell('A4');
    titleCell.value = 'BẢNG ĐIỂM HỌC PHẦN & ĐÁNH GIÁ CHUẨN ĐẦU RA (CLO)';
    titleCell.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    ws1.getRow(4).height = 32;

    // Dòng 5: Tiêu đề phụ
    ws1.mergeCells(`A5:${lastColLetter}5`);
    const subtitleCell = ws1.getCell('A5');
    subtitleCell.value = 'Tổng hợp điểm các bài thi trực tuyến & Mức độ đạt Chuẩn đầu ra (CLO) lớp học phần';
    subtitleCell.font = { name: 'Segoe UI', size: 9.5, italic: true, color: { argb: 'FFE2E8F0' } };
    subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    subtitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    ws1.getRow(5).height = 20;

    ws1.getRow(6).height = 8;

    // Hộp Thông tin Lớp học phần & Học kỳ (Rows 7 - 10)
    const setMetaBoxRow = (rowNum, label1, val1, label2, val2, highlight2 = false) => {
        const row = ws1.getRow(rowNum);
        row.height = 22;

        const splitIdx1 = Math.min(2, Math.floor(totalCols / 4));
        const splitIdx2 = Math.min(Math.floor(totalCols / 2), splitIdx1 + 3);
        const splitIdx3 = Math.min(splitIdx2 + 2, totalCols - 2);

        ws1.mergeCells(`A${rowNum}:${getColLetter(splitIdx1)}${rowNum}`);
        const cA = ws1.getCell(`A${rowNum}`);
        cA.value = label1;
        cA.font = labelFont;
        cA.alignment = { vertical: 'middle' };
        cA.fill = infoBg;
        cA.border = thinBorder;

        ws1.mergeCells(`${getColLetter(splitIdx1 + 1)}${rowNum}:${getColLetter(splitIdx2)}${rowNum}`);
        const cB = ws1.getCell(`${getColLetter(splitIdx1 + 1)}${rowNum}`);
        cB.value = val1;
        cB.font = valBoldFont;
        cB.alignment = { vertical: 'middle' };
        cB.fill = infoBg;
        cB.border = thinBorder;

        ws1.mergeCells(`${getColLetter(splitIdx2 + 1)}${rowNum}:${getColLetter(splitIdx3)}${rowNum}`);
        const cC = ws1.getCell(`${getColLetter(splitIdx2 + 1)}${rowNum}`);
        cC.value = label2;
        cC.font = labelFont;
        cC.alignment = { vertical: 'middle' };
        cC.fill = infoBg;
        cC.border = thinBorder;

        ws1.mergeCells(`${getColLetter(splitIdx3 + 1)}${rowNum}:${lastColLetter}${rowNum}`);
        const cD = ws1.getCell(`${getColLetter(splitIdx3 + 1)}${rowNum}`);
        cD.value = val2;
        cD.font = highlight2
            ? { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF166534' } }
            : valBoldFont;
        cD.alignment = { vertical: 'middle' };
        cD.fill = highlight2
            ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } }
            : infoBg;
        cD.border = thinBorder;
    };

    const assessedClosSheet1 = clos.filter((c) => !isCloUnassessed(c));
    const unassessedClosSheet1Count = Math.max(0, clos.length - assessedClosSheet1.length);
    const metClosSheet1Count = assessedClosSheet1.filter((c) => Boolean(c.isMet)).length;
    const cloMetaSummaryLabel = assessedClosSheet1.length === 0
        ? `Chưa có bài thi đo CLO (0/${clos.length} CLO)`
        : unassessedClosSheet1Count > 0
            ? `${metClosSheet1Count}/${assessedClosSheet1.length} CLO đã thi đạt mục tiêu (Còn ${unassessedClosSheet1Count}/${clos.length} chưa thi)`
            : `${metClosSheet1Count}/${clos.length} CLO đạt mục tiêu (${summary.overallAttainmentRate || 0}%)`;

    setMetaBoxRow(7, 'Học phần:', `${classData.courseCode || ''} - ${classData.courseName || ''}`, 'Số tín chỉ:', `${classData.credits || 3} tín chỉ`);
    setMetaBoxRow(8, 'Lớp học phần:', `${classData.classCode || ''} - ${classData.className || ''}`, 'Học kỳ / Năm học:', `${classData.semesterName || ''} (${classData.academicYear || ''})`);
    setMetaBoxRow(9, 'Giảng viên phụ trách:', `${classData.teacherName || ''} (${classData.teacherEmail || ''})`, 'Ngày trích xuất:', new Date().toLocaleDateString('vi-VN'));
    setMetaBoxRow(10, 'Sĩ số lớp:', `${summary.totalEnrolled || 0} SV (Đã làm bài: ${summary.totalAssessed || 0} SV)`, 'Mức đạt CLO lớp:', cloMetaSummaryLabel, metClosSheet1Count > 0 && metClosSheet1Count === assessedClosSheet1.length);

    ws1.getRow(11).height = 10;

    // Header Bảng điểm (Row 12)
    const headerRow = ws1.getRow(12);
    headerRow.height = 32;

    const headers = [
        'STT',
        'Mã SV',
        'Họ và tên đệm',
        'Tên',
        'Lớp sinh hoạt',
    ];

    quizzes.forEach((q) => {
        headers.push(`${q.title}\n(Hệ 10)`);
    });

    headers.push('TB Bài thi\n(Hệ 10)');

    clos.forEach((c) => {
        headers.push(`${c.code}\n(%)`);
    });

    headers.push('TB Mức đạt\nCLO (%)');
    headers.push('Đánh giá');

    headers.forEach((h, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.value = h;
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
        cell.border = headerBorder;
    });

    // Dòng dữ liệu sinh viên
    let currentRow = 13;
    students.forEach((s, idx) => {
        const row = ws1.getRow(currentRow);
        row.height = 22;
        const isZebra = idx % 2 === 1;
        const rowBg = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isZebra ? 'FFF8FAFC' : 'FFFFFFFF' },
        };

        let colIdx = 1;
        // 1: STT
        const c1 = row.getCell(colIdx++);
        c1.value = idx + 1;
        c1.alignment = { horizontal: 'center', vertical: 'middle' };

        // 2: Mã SV
        const c2 = row.getCell(colIdx++);
        c2.value = s.studentCode;
        c2.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF1E40AF' } };
        c2.alignment = { horizontal: 'center', vertical: 'middle' };

        // 3: Họ và tên đệm
        const c3 = row.getCell(colIdx++);
        c3.value = s.lastName || '';
        c3.alignment = { horizontal: 'left', vertical: 'middle' };

        // 4: Tên
        const c4 = row.getCell(colIdx++);
        c4.value = s.firstName || s.fullName;
        c4.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
        c4.alignment = { horizontal: 'left', vertical: 'middle' };

        // 5: Lớp sinh hoạt
        const c5 = row.getCell(colIdx++);
        c5.value = s.cohortClass || '—';
        c5.alignment = { horizontal: 'center', vertical: 'middle' };

        // Điểm từng bài thi ("Của bài nào ra bài đó")
        quizzes.forEach((q) => {
            const qScore = s.quizScores?.[q.id];
            const cQuiz = row.getCell(colIdx++);
            if (qScore && qScore.score10 !== null && qScore.score10 !== undefined) {
                cQuiz.value = Number(Number(qScore.score10).toFixed(1));
                cQuiz.font = {
                    name: 'Segoe UI',
                    size: 9.5,
                    bold: true,
                    color: { argb: qScore.isPassed ? 'FF0F172A' : 'FF991B1B' },
                };
            } else {
                cQuiz.value = '—';
            }
            cQuiz.alignment = { horizontal: 'center', vertical: 'middle' };
        });

        // Điểm TB các bài thi (Hệ 10)
        const cFinal = row.getCell(colIdx++);
        if (s.isAssessed && s.finalGrade10 !== null) {
            cFinal.value = Number(s.finalGrade10.toFixed(1));
            cFinal.font = {
                name: 'Segoe UI',
                size: 10,
                bold: true,
                color: { argb: s.finalGrade10 >= 4.0 ? 'FF1E40AF' : 'FF991B1B' },
            };
        } else {
            cFinal.value = '—';
        }
        cFinal.alignment = { horizontal: 'center', vertical: 'middle' };

        // CLOs
        clos.forEach((c) => {
            const cloData = s.clos?.[c.code];
            const cClo = row.getCell(colIdx++);
            if (cloData && cloData.assessed) {
                cClo.value = `${Number(cloData.percent || 0).toFixed(1)}%`;
                cClo.font = {
                    name: 'Segoe UI',
                    size: 9.5,
                    bold: !cloData.isPassed,
                    color: { argb: cloData.isPassed ? 'FF0F172A' : 'FF991B1B' },
                };
            } else {
                cClo.value = '—';
            }
            cClo.alignment = { horizontal: 'center', vertical: 'middle' };
        });

        // TB Mức đạt CLO (%)
        const cAvgClo = row.getCell(colIdx++);
        if (s.isAssessed) {
            cAvgClo.value = `${Number(s.averageCloAttainment || 0).toFixed(1)}%`;
            cAvgClo.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF0F766E' } };
        } else {
            cAvgClo.value = '—';
        }
        cAvgClo.alignment = { horizontal: 'center', vertical: 'middle' };

        // Kết luận OBE
        const cStatus = row.getCell(colIdx++);
        if (s.isBanned || s.enrollmentStatus === 'banned') {
            cStatus.value = '⛔ CẤM THI';
            cStatus.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF991B1B' } };
            cStatus.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        } else if (!s.isAssessed || s.status === 'unassessed') {
            cStatus.value = 'Chưa thi';
            cStatus.font = { name: 'Segoe UI', size: 9, italic: true, color: { argb: 'FF64748B' } };
        } else if (s.status === 'passed') {
            cStatus.value = '✓ ĐẠT CHUẨN';
            cStatus.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF166534' } };
            cStatus.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
        } else if (s.status === 'in_progress') {
            cStatus.value = `Đạt ${s.passedClosCount || 0}/${s.totalClosCount || clos.length} CLO`;
            cStatus.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF1D4ED8' } };
            cStatus.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
        } else {
            cStatus.value = '⚠ CẦN CẢI THIỆN';
            cStatus.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF991B1B' } };
            cStatus.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        }
        cStatus.alignment = { horizontal: 'center', vertical: 'middle' };

        // Apply borders and fonts to unfilled cells
        for (let col = 1; col <= totalCols; col++) {
            const cell = row.getCell(col);
            if (!cell.fill) {
                cell.fill = rowBg;
            }
            if (!cell.font) {
                cell.font = valFont;
            }
            cell.border = thinBorder;
        }

        currentRow++;
    });

    // Dòng TỔNG HỢP / ĐIỂM TRUNG BÌNH CẢ LỚP
    const avgRow = ws1.getRow(currentRow);
    avgRow.height = 24;
    ws1.mergeCells(`A${currentRow}:E${currentRow}`);
    const avgLabelCell = ws1.getCell(`A${currentRow}`);
    avgLabelCell.value = 'ĐIỂM TRUNG BÌNH & TỶ LỆ ĐẠT CẢ LỚP';
    avgLabelCell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
    avgLabelCell.alignment = { horizontal: 'center', vertical: 'middle' };

    let summaryColIdx = 6;
    quizzes.forEach((q) => {
        const cell = avgRow.getCell(summaryColIdx++);
        cell.value = (q.attemptCount || 0) > 0 ? Number(Number(q.averageScore10 || 0).toFixed(1)) : '—';
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.font = valBoldFont;
    });

    // Điểm TB hệ 10
    const finalAvgCell = avgRow.getCell(summaryColIdx++);
    finalAvgCell.value = Number((summary.averageScore10 || 0).toFixed(1));
    finalAvgCell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF1E40AF' } };
    finalAvgCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Tỷ lệ đạt từng CLO
    clos.forEach((c) => {
        const cell = avgRow.getCell(summaryColIdx++);
        const isUnassessed = c.status === 'unassessed'
            || c.isAssessed === false
            || Number(c.assessedCount ?? c.totalStudents ?? 1) === 0;
        cell.value = isUnassessed ? '—' : `${Number(c.passRate || 0).toFixed(1)}%`;
        cell.font = {
            name: 'Segoe UI',
            size: 9.5,
            bold: !isUnassessed,
            color: { argb: isUnassessed ? 'FF64748B' : (c.isMet ? 'FF166534' : 'FF991B1B') },
        };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isUnassessed ? 'FFF1F5F9' : (c.isMet ? 'FFDCFCE7' : 'FFFEE2E2') },
        };
    });

    // TB Mức đạt CLO chung của sinh viên trong lớp (chỉ tính trên các sinh viên đã đo CLO)
    const studentsWithCloAvg = (students || []).filter(
        (st) => st.isAssessed
            && (st.averageCloAttainment !== null && st.averageCloAttainment !== undefined)
            && Number(st.assessedCloCount ?? st.assessedClosCount ?? 0) > 0
    );
    const assessedClosForClassAvg = clos.filter((c) => !isCloUnassessed(c));
    const classMeanCloAttainment = studentsWithCloAvg.length > 0
        ? Math.round((studentsWithCloAvg.reduce((sum, st) => sum + Number(st.averageCloAttainment ?? st.averageAttainment ?? 0), 0) / studentsWithCloAvg.length) * 10) / 10
        : (assessedClosForClassAvg.length > 0
            ? Math.round((assessedClosForClassAvg.reduce((sum, c) => sum + Number(c.averageAttainment || 0), 0) / assessedClosForClassAvg.length) * 10) / 10
            : null);
    const avgCloSummaryCell = avgRow.getCell(summaryColIdx++);
    avgCloSummaryCell.value = classMeanCloAttainment !== null ? `${classMeanCloAttainment}%` : '—';
    avgCloSummaryCell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF0F766E' } };
    avgCloSummaryCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Kết luận CLO chung
    const statCell = avgRow.getCell(summaryColIdx++);
    statCell.value = assessedClosSheet1.length > 0
        ? `${metClosSheet1Count}/${assessedClosSheet1.length} CLO`
        : 'Chưa đo';
    statCell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF1E3A8A' } };
    statCell.alignment = { horizontal: 'center', vertical: 'middle' };

    for (let c = 1; c <= totalCols; c++) {
        const cell = avgRow.getCell(c);
        if (!cell.fill) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
        }
        cell.border = thinBorder;
    }

    currentRow += 2;

    // PHẦN THỐNG KÊ KẾT QUẢ TỪNG BÀI THI CỦA LỚP HỌC PHẦN ("CỦA BÀI NÀO RA BÀI ĐÓ")
    const distRowTitle = ws1.getRow(currentRow);
    distRowTitle.height = 24;
    ws1.mergeCells(`A${currentRow}:G${currentRow}`);
    const distTitle = ws1.getCell(`A${currentRow}`);
    distTitle.value = 'THỐNG KÊ KẾT QUẢ TỪNG BÀI THI CỦA LỚP HỌC PHẦN';
    distTitle.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    distTitle.alignment = { vertical: 'middle', indent: 1 };
    distTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
    currentRow++;

    const distHeaderRow = ws1.getRow(currentRow);
    distHeaderRow.height = 24;
    ws1.mergeCells(`B${currentRow}:D${currentRow}`);
    const quizTableHeaders = [
        { col: 1, label: 'STT' },
        { col: 2, label: 'Tên bài thi / Đợt kiểm tra' },
        { col: 5, label: 'Số SV dự thi' },
        { col: 6, label: 'Điểm TB (/10)' },
        { col: 7, label: 'Tỷ lệ đạt (%)' },
    ];
    quizTableHeaders.forEach(({ col, label }) => {
        const cell = distHeaderRow.getCell(col);
        cell.value = label;
    });
    for (let col = 1; col <= 7; col++) {
        const cell = distHeaderRow.getCell(col);
        cell.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF1E293B' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
        cell.border = thinBorder;
    }
    currentRow++;

    if (quizzes.length === 0) {
        const emptyRow = ws1.getRow(currentRow);
        emptyRow.height = 22;
        ws1.mergeCells(`A${currentRow}:G${currentRow}`);
        const cell = ws1.getCell(`A${currentRow}`);
        cell.value = 'Chưa có bài thi nào thuộc lớp học phần này.';
        cell.font = valFont;
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.fill = infoBg;
        cell.border = thinBorder;
        currentRow++;
    } else {
        quizzes.forEach((q, qIdx) => {
            const qRow = ws1.getRow(currentRow);
            qRow.height = 22;
            ws1.mergeCells(`B${currentRow}:D${currentRow}`);
            qRow.getCell(1).value = qIdx + 1;
            qRow.getCell(2).value = q.title;
            qRow.getCell(5).value = `${q.attemptCount || 0} / ${summary.totalEnrolled || 0} SV`;
            qRow.getCell(6).value = Number(Number(q.averageScore10 || 0).toFixed(1));
            qRow.getCell(7).value = `${Number(q.passRate || 0).toFixed(1)}%`;

            for (let col = 1; col <= 7; col++) {
                const cell = qRow.getCell(col);
                cell.font = col === 2 || col === 6 ? valBoldFont : valFont;
                cell.alignment = { horizontal: col === 2 ? 'left' : 'center', vertical: 'middle' };
                cell.fill = infoBg;
                cell.border = thinBorder;
            }
            currentRow++;
        });
    }

    // Khoảng trống trước khu vực chữ ký xác nhận
    currentRow += 2;

    // PHẦN CHỮ KÝ XÁC NHẬN (Sign-off Section)
    const sigTitleRow = ws1.getRow(currentRow);
    sigTitleRow.height = 22;

    const colW1 = Math.min(3, Math.floor(totalCols / 3));
    const colW2 = Math.min(6, colW1 + 3);

    ws1.mergeCells(`A${currentRow}:${getColLetter(colW1)}${currentRow}`);
    const sig1 = ws1.getCell(`A${currentRow}`);
    sig1.value = 'NGƯỜI LẬP BẢNG\n(Ký và ghi rõ họ tên)';
    sig1.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF1E293B' } };
    sig1.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

    ws1.mergeCells(`${getColLetter(colW1 + 1)}${currentRow}:${getColLetter(colW2)}${currentRow}`);
    const sig2 = ws1.getCell(`${getColLetter(colW1 + 1)}${currentRow}`);
    sig2.value = 'GIẢNG VIÊN PHỤ TRÁCH\n(Ký và ghi rõ họ tên)';
    sig2.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF1E293B' } };
    sig2.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

    ws1.mergeCells(`${getColLetter(colW2 + 1)}${currentRow}:${lastColLetter}${currentRow}`);
    const sig3 = ws1.getCell(`${getColLetter(colW2 + 1)}${currentRow}`);
    sig3.value = 'TRƯỞNG KHOA / TRƯỞNG BỘ MÔN\n(Ký và ghi rõ họ tên)';
    sig3.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF1E293B' } };
    sig3.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

    currentRow += 4; // Khoảng trống ký tên

    const nameRow = ws1.getRow(currentRow);
    nameRow.height = 22;
    ws1.mergeCells(`${getColLetter(colW1 + 1)}${currentRow}:${getColLetter(colW2)}${currentRow}`);
    const teacherNameCell = ws1.getCell(`${getColLetter(colW1 + 1)}${currentRow}`);
    teacherNameCell.value = classData.teacherName || '';
    teacherNameCell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF1E293B' } };
    teacherNameCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // ══════════════════════════════════════════════════════════════════════════
    // SHEET 2: THỐNG KÊ ĐẠT CHUẨN ĐẦU RA (CLO)
    // ══════════════════════════════════════════════════════════════════════════
    const ws2 = workbook.addWorksheet('Thống kê đạt CLO', {
        views: [{ showGridLines: true }],
        pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });

    ws2.columns = [
        { key: 'colA', width: 8 },   // STT
        { key: 'colB', width: 14 },  // Mã CLO
        { key: 'colC', width: 44 },  // Mô tả
        { key: 'colD', width: 24 },  // Miền năng lực
        { key: 'colE', width: 24 },  // Bậc Bloom
        { key: 'colF', width: 16 },  // Chỉ tiêu lớp (tau)
        { key: 'colG', width: 18 },  // Tỷ lệ đạt lớp (R)
        { key: 'colH', width: 16 },  // Điểm TB (A)
        { key: 'colI', width: 22 },  // Kết luận
    ];

    ws2.mergeCells('A2:I2');
    const s2Title = ws2.getCell('A2');
    s2Title.value = `THỐNG KÊ MỨC ĐỘ ĐẠT CHUẨN ĐẦU RA (CLO) — LỚP ${classData.classCode || ''}`;
    s2Title.font = { name: 'Segoe UI', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
    s2Title.alignment = { horizontal: 'center', vertical: 'middle' };
    s2Title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    ws2.getRow(2).height = 32;

    ws2.mergeCells('A3:I3');
    const s2Subtitle = ws2.getCell('A3');
    s2Subtitle.value = `Học phần: ${classData.courseCode || ''} - ${classData.courseName || ''} • Học kỳ: ${classData.semesterName || ''}`;
    s2Subtitle.font = { name: 'Segoe UI', size: 10, italic: true, color: { argb: 'FFE2E8F0' } };
    s2Subtitle.alignment = { horizontal: 'center', vertical: 'middle' };
    s2Subtitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    ws2.getRow(3).height = 20;

    ws2.getRow(4).height = 10;

    // Table Header Sheet 2
    const s2HRow = ws2.getRow(5);
    s2HRow.height = 28;
    const s2Headers = [
        'STT',
        'Mã CLO',
        'Nội dung Chuẩn đầu ra',
        'Miền năng lực',
        'Bậc nhận thức (Bloom)',
        'Chỉ tiêu (τ)',
        'Tỷ lệ đạt lớp (R)',
        'Điểm TB CLO',
        'Kết luận',
    ];
    s2Headers.forEach((h, idx) => {
        const cell = s2HRow.getCell(idx + 1);
        cell.value = h;
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
        cell.border = headerBorder;
    });

    let s2Row = 6;
    clos.forEach((c, idx) => {
        const row = ws2.getRow(s2Row);
        row.height = 24;
        const isZebra = idx % 2 === 1;
        const bg = { type: 'pattern', pattern: 'solid', fgColor: { argb: isZebra ? 'FFF8FAFC' : 'FFFFFFFF' } };

        row.getCell(1).value = idx + 1;
        row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(2).value = c.code;
        row.getCell(2).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF1E40AF' } };
        row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(3).value = c.description;
        row.getCell(3).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

        row.getCell(4).value = DOMAIN_LABELS[c.domain] || c.domain || 'Nhận thức';
        row.getCell(4).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(5).value = BLOOM_LABELS[c.bloomLevel] || c.bloomLevel || 'Bậc 2';
        row.getCell(5).alignment = { horizontal: 'center', vertical: 'middle' };

        const unassessed = isCloUnassessed(c);
        const isMet = !unassessed && Boolean(c.isMet);

        row.getCell(6).value = `${Number(c.target || classData.classTarget || 70).toFixed(1)}%`;
        row.getCell(6).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(7).value = unassessed ? '—' : `${Number(c.passRate || 0).toFixed(1)}%`;
        row.getCell(7).font = {
            name: 'Segoe UI',
            size: 10,
            bold: !unassessed,
            color: { argb: unassessed ? 'FF64748B' : 'FF0F172A' },
        };
        row.getCell(7).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(8).value = unassessed ? '—' : `${Number(c.averageAttainment || 0).toFixed(1)}%`;
        row.getCell(8).alignment = { horizontal: 'center', vertical: 'middle' };

        const cStatus = row.getCell(9);
        cStatus.value = unassessed ? 'Chưa đo lường' : (isMet ? '✓ ĐẠT CHỈ TIÊU' : '✗ CHƯA ĐẠT');
        cStatus.font = {
            name: 'Segoe UI',
            size: 9.5,
            bold: true,
            color: { argb: unassessed ? 'FF64748B' : (isMet ? 'FF166534' : 'FF991B1B') },
        };
        cStatus.alignment = { horizontal: 'center', vertical: 'middle' };
        cStatus.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: unassessed ? 'FFF1F5F9' : (isMet ? 'FFDCFCE7' : 'FFFEE2E2') },
        };

        for (let col = 1; col <= 9; col++) {
            const cell = row.getCell(col);
            if (col !== 9) {
                cell.fill = bg;
                if (col !== 2 && col !== 7) cell.font = valFont;
            }
            cell.border = thinBorder;
        }

        s2Row++;
    });

    s2Row += 2;

    // Nhận xét & Gợi ý cải tiến trên Sheet 2
    ws2.mergeCells(`A${s2Row}:I${s2Row}`);
    const cqiTitle = ws2.getCell(`A${s2Row}`);
    cqiTitle.value = 'NHẬN XÉT & GỢI Ý CẢI TIẾN GIẢNG DẠY';
    cqiTitle.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cqiTitle.alignment = { vertical: 'middle', indent: 1 };
    cqiTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
    ws2.getRow(s2Row).height = 24;
    s2Row++;

    const cqiLines = [];
    const assessedClosSheet2 = clos.filter((c) => !isCloUnassessed(c));
    const unassessedClosSheet2 = clos.filter((c) => isCloUnassessed(c));
    const failedAssessedClosSheet2 = assessedClosSheet2.filter((c) => !c.isMet);

    if (clos.length === 0) {
        cqiLines.push('• Học phần chưa khai báo danh mục Chuẩn đầu ra (CLO).');
    } else if (assessedClosSheet2.length === 0) {
        cqiLines.push(`• Lớp học phần ${classData.classCode || ''} chưa có dữ liệu đo lường các Chuẩn đầu ra (CLO).`);
    } else if (failedAssessedClosSheet2.length === 0 && unassessedClosSheet2.length === 0) {
        cqiLines.push(`• Lớp học phần ${classData.classCode} đạt 100% các Chuẩn đầu ra theo chỉ tiêu yêu cầu.`);
    } else {
        if (failedAssessedClosSheet2.length > 0) {
            const failedCodes = failedAssessedClosSheet2.map((c) => c.code).join(', ');
            cqiLines.push(`• Các Chuẩn đầu ra cần cải tiến cho lớp: ${failedCodes}.`);
            cqiLines.push('• Khuyến nghị: Bổ sung bài tập bổ trợ, tổ chức chữa bài thi và phụ đạo sinh viên yếu trước kỳ thi tiếp theo.');
        } else {
            cqiLines.push(`• Tất cả ${assessedClosSheet2.length} Chuẩn đầu ra đã đo lường đều đạt chỉ tiêu lớp.`);
        }
        if (unassessedClosSheet2.length > 0) {
            const unassessedCodes = unassessedClosSheet2.map((c) => c.code).join(', ');
            cqiLines.push(`• Các Chuẩn đầu ra chưa có dữ liệu đo lường (${unassessedClosSheet2.length}): ${unassessedCodes}. Cần bổ sung bài đánh giá gắn các CLO này.`);
        }
    }

    if (warnings && warnings.length > 0) {
        warnings.forEach((w) => cqiLines.push(`• Ghi chú: ${w}`));
    }

    cqiLines.forEach((line) => {
        const r = ws2.getRow(s2Row);
        r.height = 20;
        ws2.mergeCells(`A${s2Row}:I${s2Row}`);
        const c = ws2.getCell(`A${s2Row}`);
        c.value = line;
        c.font = { name: 'Segoe UI', size: 9.5, italic: true, color: { argb: 'FF334155' } };
        c.alignment = { vertical: 'middle', indent: 1 };
        c.fill = infoBg;
        c.border = thinBorder;
        s2Row++;
    });

    return workbook;
}

module.exports = {
    generateCourseAttainmentExcel,
    generateClassGradebookExcel,
};

