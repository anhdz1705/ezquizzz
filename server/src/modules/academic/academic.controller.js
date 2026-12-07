const semestersService = require('./semesters.service');
const classesService = require('./classes.service');
const classRosterExcelService = require('./classRosterExcel.service');
const { safeCreateNotification } = require('../notifications/notifications.service');

// Semesters (for Teacher view/filtering)
exports.getSemesters = async (req, res, next) => {
    try {
        const semesters = await semestersService.listSemesters({ activeOnly: true });
        res.json({ success: true, semesters, data: semesters });
    } catch (err) {
        next(err);
    }
};

// Course Classes
exports.getClasses = async (req, res, next) => {
    try {
        const classes = await classesService.listClasses({
            teacherId: req.user.role === 'admin'
                ? (req.query.teacher_id ? Number(req.query.teacher_id) : null)
                : req.user.id,
            userRole: req.user.role,
            semester_id: req.query.semester_id,
            course_id: req.query.course_id,
            status: req.query.status,
            search: req.query.search,
        });
        res.json({ success: true, classes, data: classes });
    } catch (err) {
        next(err);
    }
};

exports.getClass = async (req, res, next) => {
    try {
        const classRecord = await classesService.getClassById(req.params.id, req.user.id, req.user.role);
        res.json({ success: true, class: classRecord, data: classRecord });
    } catch (err) {
        next(err);
    }
};

exports.createClass = async (req, res, next) => {
    try {
        const classRecord = await classesService.createClass(req.user.id, req.user.role, req.body);

        if (classRecord?.teacher_id && Number(classRecord.teacher_id) !== Number(req.user.id)) {
            const courseLabel = classRecord.course_code
                ? `[${classRecord.course_code}] ${classRecord.course_name || ''}`.trim()
                : (classRecord.course_name || 'học phần');
            const semesterSuffix = classRecord.semester_name ? ` (${classRecord.semester_name})` : '';
            const classLabel = classRecord.class_name && classRecord.class_name !== classRecord.class_code
                ? `${classRecord.class_code} (${classRecord.class_name})`
                : classRecord.class_code || '';

            await safeCreateNotification(classRecord.teacher_id, {
                title: `Phân công giảng dạy lớp ${classRecord.class_code || ''}`.trim(),
                message: `Bạn vừa được phân công giảng dạy lớp học phần ${classLabel} — ${courseLabel}${semesterSuffix}.`,
                type: 'info',
                link: '/teacher/dashboard?tab=classes',
            });
        }

        res.status(201).json({ success: true, class: classRecord, data: classRecord });
    } catch (err) {
        next(err);
    }
};

exports.updateClass = async (req, res, next) => {
    try {
        const classRecord = await classesService.updateClass(req.params.id, req.user.id, req.user.role, req.body);
        res.json({ success: true, class: classRecord, data: classRecord });
    } catch (err) {
        next(err);
    }
};

exports.deleteClass = async (req, res, next) => {
    try {
        const result = await classesService.deleteClass(req.params.id, req.user.id, req.user.role);
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
};

// Class Students / Enrollments
exports.lookupStudent = async (req, res, next) => {
    try {
        const studentCode = req.query.student_code || req.query.code || '';
        const classId = req.query.class_id ? Number(req.query.class_id) : null;
        const result = await classesService.lookupStudentProfileByCode(studentCode, classId);
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
};

exports.getStudents = async (req, res, next) => {
    try {
        const students = await classesService.getEnrolledStudents(
            req.params.id,
            req.user.id,
            req.user.role,
            req.query
        );
        res.json({ success: true, students, data: students });
    } catch (err) {
        next(err);
    }
};

exports.addStudent = async (req, res, next) => {
    try {
        const student = await classesService.addStudentToClass(
            req.params.id,
            req.user.id,
            req.user.role,
            req.body
        );
        res.status(201).json({ success: true, student, data: student });
    } catch (err) {
        next(err);
    }
};

exports.updateStudent = async (req, res, next) => {
    try {
        const student = await classesService.updateStudentEnrollment(
            req.params.id,
            req.params.enrollmentId,
            req.user.id,
            req.user.role,
            req.body
        );
        res.json({ success: true, student, data: student });
    } catch (err) {
        next(err);
    }
};

exports.removeStudent = async (req, res, next) => {
    try {
        const result = await classesService.removeStudentFromClass(
            req.params.id,
            req.params.enrollmentId,
            req.user.id,
            req.user.role
        );
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
};

// Excel Roster Template & Import
exports.downloadRosterTemplate = async (req, res, next) => {
    try {
        const classCode = req.query.class_code ? String(req.query.class_code).trim() : '';
        const safeCode = classCode.replace(/[^a-zA-Z0-9_-]/g, '');
        const filename = safeCode
            ? `Mau_GV_Danh_Sach_Lop_Hoc_Phan_${safeCode}.xlsx`
            : 'Mau_GV_Danh_Sach_Lop_Hoc_Phan_DAU.xlsx';
        const workbook = await classRosterExcelService.generateTemplateWorkbook({ classCode });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        next(err);
    }
};

exports.importRoster = async (req, res, next) => {
    try {
        const fileBuffer = await classRosterExcelService.readRosterBuffer(req);
        const result = await classRosterExcelService.importRosterToClass(
            req.params.id,
            req.user.id,
            req.user.role,
            fileBuffer
        );
        res.json(result);
    } catch (err) {
        next(err);
    }
};

exports.exportRosterCredentials = async (req, res, next) => {
    try {
        const classRecord = await classesService.getClassById(req.params.id, req.user.id, req.user.role);
        const workbook = await classRosterExcelService.generateCredentialsHandoutWorkbook(
            req.params.id,
            req.user.id,
            req.user.role
        );
        const filename = `Phieu_ban_giao_tai_khoan_${classRecord.class_code}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        next(err);
    }
};

exports.resetStudentPassword = async (req, res, next) => {
    try {
        const result = await classesService.resetStudentPassword(
            req.params.id,
            req.params.enrollmentId,
            req.user.id,
            req.user.role,
            { mode: req.body?.mode }
        );
        res.json(result);
    } catch (err) {
        next(err);
    }
};

