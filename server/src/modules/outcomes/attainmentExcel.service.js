const ExcelJS = require('exceljs');

const DOMAIN_LABELS = {
    cognitive: 'Nhận thức (Cognitive)',
    psychomotor: 'Kỹ năng (Psychomotor)',
    affective: 'Thái độ (Affective)',
};

const BLOOM_LABELS = {
    remember: 'Bậc 1: Nhớ (Remember)',
    understand: 'Bậc 2: Hiểu (Understand)',
    apply: 'Bậc 3: Vận dụng (Apply)',
    analyze: 'Bậc 4: Phân tích (Analyze)',
    evaluate: 'Bậc 5: Đánh giá (Evaluate)',
    create: 'Bậc 6: Sáng tạo (Create)',
};

/**
 * Tạo workbook Excel (.xlsx) chuyên nghiệp cho Báo cáo Kiểm định Chuẩn đầu ra (CLO Attainment)
 * Đáp ứng tiêu chuẩn minh chứng bảo đảm chất lượng giáo dục AUN-QA / MOET.
 */
async function generateCourseAttainmentExcel(data) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'EZQuizzz Examination & Accreditation Platform';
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
        const passRateVal = Number(c.passRate ?? 0);
        const avgScoreVal = Number(c.averageAttainment ?? 0);
        const isMet = Boolean(c.isMet || passRateVal >= targetVal);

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

        row.getCell(7).value = `${passRateVal.toFixed(1)}%`;
        row.getCell(7).font = { name: 'Segoe UI', size: 10, bold: true };
        row.getCell(7).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(8).value = `${avgScoreVal.toFixed(1)}%`;
        row.getCell(8).alignment = { horizontal: 'center', vertical: 'middle' };

        // Cột kết luận với Badge màu sắc
        const statusCell = row.getCell(9);
        statusCell.value = isMet ? '✓ ĐẠT CHỈ TIÊU' : '✗ CHƯA ĐẠT';
        statusCell.font = {
            name: 'Segoe UI',
            size: 10,
            bold: true,
            color: { argb: isMet ? 'FF166534' : 'FF991B1B' },
        };
        statusCell.alignment = { horizontal: 'center', vertical: 'middle' };
        statusCell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isMet ? 'FFDCFCE7' : 'FFFEE2E2' },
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

    const avgPassRate = clos.length > 0
        ? Math.round(clos.reduce((acc, cur) => acc + Number(cur.passRate || 0), 0) / clos.length)
        : 0;
    totalRow.getCell(7).value = `${avgPassRate}%`;
    totalRow.getCell(7).alignment = { horizontal: 'center', vertical: 'middle' };
    totalRow.getCell(7).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF1D4ED8' } };

    const avgAttainment = clos.length > 0
        ? Math.round(clos.reduce((acc, cur) => acc + Number(cur.averageAttainment || 0), 0) / clos.length)
        : 0;
    totalRow.getCell(8).value = `${avgAttainment}%`;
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
    if (metClosCount === totalClosCount) {
        recommendationLines.push(`• 100% Chuẩn đầu ra học phần đều đạt chỉ tiêu lớp (≥ ${classTarget}%). Chất lượng đào tạo và phân bổ ngân hàng câu hỏi đáp ứng rất tốt chuẩn đầu ra.`);
    } else {
        const failedClos = clos.filter((c) => !c.isMet).map((c) => c.code).join(', ');
        recommendationLines.push(`• Cần cải tiến các Chuẩn đầu ra chưa đạt chỉ tiêu: ${failedClos}.`);
        recommendationLines.push(`• Đề xuất: Giảng viên tăng cường bài tập thực hành, bổ sung câu hỏi ôn tập ở các bậc nhận thức tương ứng và hỗ trợ phụ đạo sinh viên yếu.`);
    }

    if (warnings && warnings.length > 0) {
        warnings.forEach((w) => {
            recommendationLines.push(`• Cảnh báo hệ thống: ${w}`);
        });
    }

    recommendationLines.push('• Báo cáo này được kết xuất tự động từ Hệ thống Khảo thí & Đánh giá năng lực EZQuizzz theo chuẩn AUN-QA.');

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
    const h2Titles = ['STT', 'Họ và tên sinh viên', 'Email tài khoản', 'Điểm TB toàn môn', 'Đánh giá chung'];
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

        const overallAvg = Number(s.averageAttainment ?? 0);
        const isPassedOverall = overallAvg >= studentThreshold;

        row.getCell(1).value = idx + 1;
        row.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

        row.getCell(2).value = s.name;
        row.getCell(2).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF0F172A' } };
        row.getCell(2).alignment = { horizontal: 'left', vertical: 'middle' };

        row.getCell(3).value = s.email;
        row.getCell(3).alignment = { horizontal: 'left', vertical: 'middle' };

        row.getCell(4).value = `${overallAvg.toFixed(1)}%`;
        row.getCell(4).font = { name: 'Segoe UI', size: 10, bold: true };
        row.getCell(4).alignment = { horizontal: 'center', vertical: 'middle' };

        const statusCell = row.getCell(5);
        statusCell.value = isPassedOverall ? 'Đạt môn' : 'Cần hỗ trợ';
        statusCell.font = {
            name: 'Segoe UI',
            size: 9.5,
            bold: true,
            color: { argb: isPassedOverall ? 'FF166534' : 'FF991B1B' },
        };
        statusCell.alignment = { horizontal: 'center', vertical: 'middle' };
        statusCell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isPassedOverall ? 'FFDCFCE7' : 'FFFEE2E2' },
        };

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
                const isPassed = p >= studentThreshold;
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
        const passRateVal = Number(c.passRate ?? 0);
        cell.value = `${passRateVal.toFixed(1)}%`;
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF1E40AF' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
        cell.border = thinBorder;
    });

    return workbook;
}

module.exports = {
    generateCourseAttainmentExcel,
};
