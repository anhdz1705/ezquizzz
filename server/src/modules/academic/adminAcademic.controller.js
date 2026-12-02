const { logActivity } = require('../../shared/activityLog');
const semestersService = require('./semesters.service');
const assignmentsService = require('./assignments.service');
const classesService = require('./classes.service');
const coursesService = require('../outcomes/courses.service');

// Semesters Management
exports.getSemesters = async (req, res, next) => {
    try {
        const semesters = await semestersService.listSemesters();
        res.json({ success: true, semesters, data: semesters });
    } catch (err) {
        next(err);
    }
};

exports.getSemester = async (req, res, next) => {
    try {
        const semester = await semestersService.getSemesterById(req.params.id);
        res.json({ success: true, semester, data: semester });
    } catch (err) {
        next(err);
    }
};

exports.createSemester = async (req, res, next) => {
    try {
        const semester = await semestersService.createSemester(req.body);
        await logActivity(req, 'admin_semester_created', 'semester', semester.id, { name: semester.name, code: semester.code });
        res.status(201).json({ success: true, semester, data: semester });
    } catch (err) {
        next(err);
    }
};

exports.updateSemester = async (req, res, next) => {
    try {
        const semester = await semestersService.updateSemester(req.params.id, req.body);
        await logActivity(req, 'admin_semester_status_updated', 'semester', req.params.id, { name: semester.name, is_active: semester.is_active });
        res.json({ success: true, semester, data: semester });
    } catch (err) {
        next(err);
    }
};

exports.deleteSemester = async (req, res, next) => {
    try {
        const result = await semestersService.deleteSemester(req.params.id);
        await logActivity(req, 'admin_semester_deleted', 'semester', Number(req.params.id) || null, {
            message: result?.message,
        });
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
};

// Course Teacher Assignments & Catalog for Admin
exports.getCourses = async (req, res, next) => {
    try {
        const courses = await assignmentsService.listAllCourses(req.query);
        res.json({ success: true, courses, data: courses });
    } catch (err) {
        next(err);
    }
};

exports.createCourse = async (req, res, next) => {
    try {
        const course = await coursesService.createCourse(req.user.id, req.body);
        await logActivity(req, 'admin_course_created', 'course', course.id, { code: course.code, name: course.name });
        res.status(201).json({ success: true, course, data: course });
    } catch (err) {
        next(err);
    }
};

exports.getAvailableTeachers = async (req, res, next) => {
    try {
        const teachers = await assignmentsService.getAvailableTeachers();
        res.json({ success: true, teachers, data: teachers });
    } catch (err) {
        next(err);
    }
};

exports.getCourseAssignments = async (req, res, next) => {
    try {
        const assignments = await assignmentsService.listCourseAssignments(
            req.params.courseId,
            req.query.semester_id
        );
        res.json({ success: true, assignments, data: assignments });
    } catch (err) {
        next(err);
    }
};

exports.assignTeacher = async (req, res, next) => {
    try {
        const assignment = await assignmentsService.assignTeacherToCourse({

            ...req.body,
            course_id: req.params.courseId || req.body.course_id,
        });
        await logActivity(req, 'admin_assignment_created', 'assignment', assignment?.id || null, { role: assignment?.role, teacher_id: assignment?.teacher_id, course_id: assignment?.course_id });
        res.status(201).json({ success: true, assignment, data: assignment });
    } catch (err) {
        next(err);
    }
};

exports.removeAssignment = async (req, res, next) => {
    try {
        const result = await assignmentsService.removeTeacherAssignment(req.params.id);
        await logActivity(req, 'admin_assignment_removed', 'assignment', Number(req.params.id) || null, {
            message: result?.message,
        });
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
};

// Master Classes List for Admin
exports.getClasses = async (req, res, next) => {
    try {
        const classes = await classesService.listClasses({
            userRole: 'admin',
            semester_id: req.query.semester_id,
            course_id: req.query.course_id,
            teacherId: req.query.teacher_id,
            status: req.query.status,
            search: req.query.search,
        });
        res.json({ success: true, classes, data: classes });
    } catch (err) {
        next(err);
    }
};

exports.reassignClassTeacher = async (req, res, next) => {
    try {
        const updated = await classesService.reassignClassTeacher(req.params.id, req.body.teacher_id);
        await logActivity(req, 'admin_class_reassigned', 'class', Number(req.params.id) || null, {
            class_code: updated?.class_code,
            teacher_id: updated?.teacher_id,
            teacher_name: updated?.teacher_name,
        });
        res.json({
            success: true,
            message: `Đã điều chuyển lớp học phần ${updated.class_code} sang giảng viên ${updated.teacher_name}.`,
            class: updated,
            data: updated,
        });
    } catch (err) {
        next(err);
    }
};
