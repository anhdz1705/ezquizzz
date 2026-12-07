const coursesService = require('./courses.service');
const closService = require('./clos.service');
const componentsService = require('./components.service');
const alignmentService = require('./alignment.service');
const attainmentService = require('./attainment.service');
const attainmentExcelService = require('./attainmentExcel.service');

// Courses
exports.getCourses = async (req, res, next) => {
    try {
        const courses = await coursesService.listTeacherCourses(req.user.id, req.query);
        res.json({ success: true, courses, data: courses });
    } catch (err) {
        next(err);
    }
};

exports.getCourse = async (req, res, next) => {
    try {
        const course = await coursesService.getCourseById(req.user.id, req.params.id);
        res.json({ success: true, course, data: course });
    } catch (err) {
        next(err);
    }
};

exports.createCourse = async (req, res, next) => {
    try {
        const course = await coursesService.createCourse(req.user.id, req.body);
        res.status(201).json({ success: true, course, data: course });
    } catch (err) {
        next(err);
    }
};

exports.updateCourse = async (req, res, next) => {
    try {
        const course = await coursesService.updateCourse(req.user.id, req.params.id, req.body, req.user.role);
        res.json({ success: true, course, data: course });
    } catch (err) {
        next(err);
    }
};

exports.deleteCourse = async (req, res, next) => {
    try {
        const force = req.query.force === 'true' || req.query.force === true;
        const result = await coursesService.deleteCourse(req.user.id, req.params.id, req.user.role, force);
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
};

// CLOs
exports.getCourseClos = async (req, res, next) => {
    try {
        const clos = await closService.listCourseClos(req.user.id, req.params.courseId);
        res.json({ success: true, clos, data: clos });
    } catch (err) {
        next(err);
    }
};

exports.createClo = async (req, res, next) => {
    try {
        const clo = await closService.createClo(req.user.id, req.params.courseId, req.body);
        res.status(201).json({ success: true, clo, data: clo });
    } catch (err) {
        next(err);
    }
};

exports.updateClo = async (req, res, next) => {
    try {
        const clo = await closService.updateClo(req.user.id, req.params.id, req.body);
        res.json({ success: true, clo, data: clo });
    } catch (err) {
        next(err);
    }
};

exports.deleteClo = async (req, res, next) => {
    try {
        const result = await closService.deleteClo(req.user.id, req.params.id);
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
};

exports.reorderClos = async (req, res, next) => {
    try {
        const clos = await closService.updateClosOrder(req.user.id, req.params.courseId, req.body.orderedIds);
        res.json({ success: true, clos, data: clos });
    } catch (err) {
        next(err);
    }
};

// Components
exports.getComponents = async (req, res, next) => {
    try {
        const components = await componentsService.listCourseComponents(req.user.id, req.params.courseId);
        res.json({ success: true, components, data: components });
    } catch (err) {
        next(err);
    }
};

exports.createComponent = async (req, res, next) => {
    try {
        const component = await componentsService.createComponent(req.user.id, req.params.courseId, req.body);
        res.status(201).json({ success: true, component, data: component });
    } catch (err) {
        next(err);
    }
};

exports.updateComponent = async (req, res, next) => {
    try {
        const component = await componentsService.updateComponent(req.user.id, req.params.id, req.body);
        res.json({ success: true, component, data: component });
    } catch (err) {
        next(err);
    }
};

exports.deleteComponent = async (req, res, next) => {
    try {
        const result = await componentsService.deleteComponent(req.user.id, req.params.id);
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
};

// Alignment
exports.getAlignment = async (req, res, next) => {
    try {
        const alignment = await alignmentService.getCourseAlignment(req.user.id, req.params.courseId);
        res.json({ success: true, alignment, data: alignment });
    } catch (err) {
        next(err);
    }
};

// Attainment & Accreditation
exports.getCourseAttainment = async (req, res, next) => {
    try {
        const classId = req.query.classId ? Number(req.query.classId) : null;
        const attainment = await attainmentService.calculateCourseCloAttainment(
            req.params.courseId,
            req.user.id,
            classId ? { classId } : {}
        );
        res.json({ success: true, attainment, data: attainment });
    } catch (err) {
        next(err);
    }
};

exports.getQuizCloAttainment = async (req, res, next) => {
    try {
        const report = await attainmentService.calculateQuizCloAttainment(req.params.quizId, req.user.id);
        res.json({ success: true, report, data: report });
    } catch (err) {
        next(err);
    }
};

exports.exportCourseAttainment = async (req, res, next) => {
    try {
        const courseId = Number(req.params.courseId);
        const classId = req.query.classId ? Number(req.query.classId) : null;
        const format = (req.query.format || '').toLowerCase();

        if (format === 'xlsx') {
            const data = await attainmentService.calculateCourseCloAttainment(
                courseId,
                req.user.id,
                classId ? { classId } : {}
            );
            const workbook = await attainmentExcelService.generateCourseAttainmentExcel(data);

            const courseCode = data.course?.code || data.class?.courseCode || 'CLO';
            const classSuffix = data.class?.classCode ? `_${data.class.classCode}` : '';
            const filename = `Bao_cao_kiem_dinh_${courseCode}${classSuffix}_${new Date().toISOString().slice(0, 10)}.xlsx`;

            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);

            await workbook.xlsx.write(res);
            res.end();
            return;
        }

        const exportData = await attainmentService.generateCourseAccreditationExport(courseId, req.user.id);
        res.json({ success: true, exportData, data: exportData });
    } catch (err) {
        next(err);
    }
};

exports.getClassAttainment = async (req, res, next) => {
    try {
        const classId = Number(req.params.id);
        const report = await attainmentService.calculateClassCloAttainment(classId, req.user.id, req.user.role);
        res.json({ success: true, report, data: report });
    } catch (err) {
        next(err);
    }
};

exports.exportClassGradebookExcel = async (req, res, next) => {
    try {
        const classId = Number(req.params.id);
        const data = await attainmentService.calculateClassCloAttainment(classId, req.user.id, req.user.role);
        const workbook = await attainmentExcelService.generateClassGradebookExcel(data);

        const classCode = data.class?.classCode || 'Lop';
        const filename = `Bang_diem_khao_thi_${classCode}_${new Date().toISOString().slice(0, 10)}.xlsx`;

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        next(err);
    }
};

exports.getCourseClassesComparison = async (req, res, next) => {
    try {
        const courseId = Number(req.params.courseId);
        const semesterId = req.query.semesterId ? Number(req.query.semesterId) : null;
        const comparison = await attainmentService.compareCourseClassesAttainment(courseId, req.user.id, semesterId, req.user.role);
        res.json({ success: true, comparison, data: comparison });
    } catch (err) {
        next(err);
    }
};

