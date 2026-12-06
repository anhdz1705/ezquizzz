const { logActivity } = require('../../shared/activityLog');
const {
    safeCreateNotification,
    safeCreateNotifications,
} = require('../notifications/notifications.service');
const semestersService = require('./semesters.service');
const assignmentsService = require('./assignments.service');
const classesService = require('./classes.service');
const coursesService = require('../outcomes/courses.service');

const COURSE_ROLE_LABELS = {
    author: 'Người tạo ngân hàng câu hỏi',
    reviewer: 'Người phản biện ngân hàng',
};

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

        const targetIds = Array.isArray(assignment?.teacherIds) && assignment.teacherIds.length > 0
            ? assignment.teacherIds
            : (assignment?.teacher_id ? [assignment.teacher_id] : []);
        const roleKey = assignment?.roles?.[0] || assignment?.role || 'author';
        const roleLabel = COURSE_ROLE_LABELS[roleKey] || roleKey;
        const courseCode = assignment?.course?.code ? `[${assignment.course.code}] ` : '';
        const courseName = assignment?.course?.name || 'học phần';
        const semesterSuffix = assignment?.semester?.name ? ` (${assignment.semester.name})` : '';
        const targetLink = roleKey === 'reviewer'
            ? '/teacher/dashboard?tab=question-review'
            : '/teacher/dashboard?tab=questions';

        if (targetIds.length > 0) {
            await safeCreateNotifications(targetIds, {
                title: `Phân công vai trò: ${roleLabel}`,
                message: `Bạn vừa được phân công vai trò "${roleLabel}" cho học phần ${courseCode}${courseName}${semesterSuffix}.`,
                type: 'info',
                link: targetLink,
            });
        }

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

        if (result?.removed?.teacher_id) {
            const roleLabel = COURSE_ROLE_LABELS[result.removed.role] || result.removed.role;
            const courseCode = result.removed.course_code ? `[${result.removed.course_code}] ` : '';
            const courseName = result.removed.course_name || 'học phần';
            await safeCreateNotification(result.removed.teacher_id, {
                title: 'Cập nhật phân công học phần',
                message: `Phân công vai trò "${roleLabel}" của bạn tại học phần ${courseCode}${courseName} đã được gỡ bỏ.`,
                type: 'warning',
                link: '/teacher/dashboard?tab=overview',
            });
        }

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

        const courseLabel = updated?.course_code
            ? `[${updated.course_code}] ${updated.course_name || ''}`.trim()
            : (updated?.course_name || 'học phần');
        const classLabel = updated?.class_name && updated.class_name !== updated.class_code
            ? `${updated.class_code} (${updated.class_name})`
            : updated?.class_code || '';

        if (updated?.teacher_id) {
            await safeCreateNotification(updated.teacher_id, {
                title: `Phân công phụ trách lớp ${updated.class_code || ''}`.trim(),
                message: `Bạn vừa được điều chuyển phụ trách giảng dạy lớp học phần ${classLabel} — ${courseLabel}.`,
                type: 'info',
                link: '/teacher/dashboard?tab=classes',
            });
        }

        if (updated?.previous_teacher_id && Number(updated.previous_teacher_id) !== Number(updated.teacher_id)) {
            await safeCreateNotification(updated.previous_teacher_id, {
                title: `Thay đổi phân công lớp ${updated.class_code || ''}`.trim(),
                message: `Lớp học phần ${classLabel} — ${courseLabel} đã được điều chuyển cho giảng viên khác phụ trách.`,
                type: 'warning',
                link: '/teacher/dashboard?tab=classes',
            });
        }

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
