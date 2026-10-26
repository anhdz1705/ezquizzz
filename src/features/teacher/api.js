// Facade tạm thời — toàn bộ API teacher đã chuyển sang feature API (ARCH-009/010).
// Barrel này giữ nguyên bề mặt module cho các consumer legacy (Navbar credits,
// TeacherPaymentResult, các component chưa repoint); xóa ở PR cleanup cuối.
export { getCategories, createCategory } from './shared/api/categoriesApi';
export {
    getQuestions,
    getQuestion,
    createQuestion,
    bulkCreateQuestions,
    bulkAssignClo,
    importQuestionsCsv,
    updateQuestion,
    deleteQuestion,
    approveQuestion,
    rejectQuestion,
    generateQuestionsWithAI,
} from './question-bank/api/questionsApi';
export {
    getQuizzes,
    getQuiz,
    createQuiz,
    updateQuiz,
    deleteQuiz,
    updateQuizQuestions,
    scheduleCommonQuiz,
    getQuizJoinCode,
    enableQuizJoinCode,
    disableQuizJoinCode,
    releaseQuizResults,
    submitCommunityContribution,
    withdrawCommunityContribution,
    getQuizCloMatrix,
    checkBlueprintAvailability,
    generateBlueprintSamplePreview,
} from './quiz-management/api/quizzesApi';
export { getTeacherDashboard } from './overview/api/overviewApi';
export {
    getTeacherSubscription,
    getSubscriptionPlans,
    createZaloPaySubscriptionPayment,
    getPaymentStatus,
    getPaymentHistory,
    getTeacherBillingOverview,
    getTeacherPaymentHistory,
    getTeacherCreditHistory,
} from './billing/api/billingApi';
export { getCommunityContributions } from './community-contributions/api/contributionsApi';
export {
    getReports,
    getQuizAttempts,
    getQuizQuestionStats,
    getQuizSecurityReport,
    getQuizSecurityEvents,
    getQuizItemAnalysis,
    streamExamRoomMonitor,
} from './reports/api/reportsApi';
export {
    getTeacherProfile,
    updateTeacherProfile,
    uploadTeacherAvatar,
} from './profile/api/profileApi';
export {
    getCourses,
    getCourse,
    createCourse,
    updateCourse,
    deleteCourse,
    getCourseClos,
    createClo,
    updateClo,
    deleteClo,
    reorderClos,
    getComponents,
    createComponent,
    updateComponent,
    deleteComponent,
    getCourseAlignment,
    getCourseAttainment,
    getCourseClassesComparison,
    getQuizCloAttainment,
    exportCourseAttainment,
    downloadCourseAttainmentExcel,
} from './course-outcomes/api/outcomesApi';
export {
    getActiveSemesters,
    getTeacherClasses,
    getClassById,
    createClass,
    updateClass,
    deleteClass,
    getClassStudents,
    getClassAttainment,
    downloadClassGradebookExcel,
    formatSemesterLabel,
} from './classes/api/classesApi';


