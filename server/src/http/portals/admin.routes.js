const express = require('express');
const dashboardsAdminController = require('../../modules/dashboards/admin.controller');
const categoriesAdminController = require('../../modules/categories/admin.controller');
const usersAdminController = require('../../modules/users/admin.controller');
const activityController = require('../../modules/activity/activity.controller');
const adminAcademicController = require('../../modules/academic/adminAcademic.controller');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const { schemas } = require('../validation/writeSchemas');

const router = express.Router();

router.use(protect);
router.use(restrictTo('admin'));

// Admin Portal
router.get('/dashboard', dashboardsAdminController.getDashboard);
router.get('/users', usersAdminController.getUsers);
router.get('/users/students/template', usersAdminController.downloadStudentTemplate);
router.post('/users/students/import-preview', validate(schemas.empty, { skipContentTypes: ['application/', 'multipart/'] }), usersAdminController.previewStudentImport);
router.post('/users/students/import-execute', validate(schemas.batchStudentImportExecute), usersAdminController.executeStudentImport);
router.post('/users/students/export-vouchers', validate(schemas.batchStudentExportVouchers), usersAdminController.exportStudentVouchers);
router.get('/users/teachers/template', usersAdminController.downloadTeacherTemplate);
router.post('/users/teachers/import-preview', validate(schemas.empty, { skipContentTypes: ['application/', 'multipart/'] }), usersAdminController.previewTeacherImport);
router.post('/users/teachers/import-execute', validate(schemas.batchTeacherImportExecute), usersAdminController.executeTeacherImport);
router.post('/users/teachers/export-vouchers', validate(schemas.batchTeacherExportVouchers), usersAdminController.exportTeacherVouchers);
router.post('/users', validate(schemas.createAdminUser), usersAdminController.createUser);
router.post('/users/:id/reset-password', validate(schemas.adminResetPassword), usersAdminController.resetUserPassword);
router.get('/activity-logs/export', activityController.exportActivityLogs);
router.get('/activity-logs', activityController.getActivityLogs);
router.patch('/users/:id/status', validate(schemas.adminUserStatus), usersAdminController.updateUserStatus);
router.get('/categories', categoriesAdminController.getCategories);
router.post('/categories', validate(schemas.createCategory), categoriesAdminController.createCategory);
router.patch('/categories/:id', validate(schemas.updateCategory), categoriesAdminController.updateCategory);
router.delete('/categories/:id', validate(schemas.empty), categoriesAdminController.deleteCategory);

// Academic Structure & Course Assignments
router.get('/semesters', adminAcademicController.getSemesters);
router.post('/semesters', validate(schemas.createSemester), adminAcademicController.createSemester);
router.get('/semesters/:id', adminAcademicController.getSemester);
router.patch('/semesters/:id', validate(schemas.updateSemester), adminAcademicController.updateSemester);
router.delete('/semesters/:id', validate(schemas.empty), adminAcademicController.deleteSemester);

router.get('/courses', adminAcademicController.getCourses);
router.post('/courses', validate(schemas.createCourse), adminAcademicController.createCourse);
router.get('/academic/teachers', adminAcademicController.getAvailableTeachers);
router.get('/courses/:courseId/assignments', adminAcademicController.getCourseAssignments);
router.post('/courses/:courseId/assignments', validate(schemas.assignTeacherCourse), adminAcademicController.assignTeacher);
router.delete('/academic/assignments/:id', validate(schemas.empty), adminAcademicController.removeAssignment);
router.get('/classes', adminAcademicController.getClasses);
router.patch('/classes/:id/reassign', validate(schemas.reassignClassTeacher), adminAcademicController.reassignClassTeacher);

module.exports = router;
