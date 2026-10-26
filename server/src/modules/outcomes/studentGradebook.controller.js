const studentGradebookService = require('./studentGradebook.service');
const examReminderService = require('../quizzes/examReminder.service');

function getStudentId(req) {
    const studentId = Number(req.user?.id);
    if (!studentId) {
        const error = new Error('Bạn cần đăng nhập với vai trò sinh viên.');
        error.statusCode = 401;
        throw error;
    }
    return studentId;
}

exports.getGradebook = async (req, res, next) => {
    try {
        const studentId = getStudentId(req);
        const data = await studentGradebookService.getStudentGradebook(studentId);
        res.json({
            success: true,
            data,
        });
    } catch (err) {
        next(err);
    }
};

exports.getCloRadar = async (req, res, next) => {
    try {
        const studentId = getStudentId(req);
        const courseId = Number(req.params.courseId);
        if (!courseId) {
            const error = new Error('Thiếu mã học phần.');
            error.statusCode = 400;
            throw error;
        }
        const data = await studentGradebookService.getStudentCourseCloRadar(studentId, courseId);
        res.json({
            success: true,
            data,
        });
    } catch (err) {
        next(err);
    }
};

exports.getExamTimeline = async (req, res, next) => {
    try {
        const studentId = getStudentId(req);
        // Tự động quét và phát thông báo nhắc thi nếu có ca thi cận kề
        examReminderService.scanAndSendExamReminders().catch((err) => {
            console.error('Lỗi ngầm khi quét nhắc thi:', err);
        });

        const timeline = await examReminderService.getUpcomingExamsTimeline(studentId);
        res.json({
            success: true,
            data: timeline,
        });
    } catch (err) {
        next(err);
    }
};
