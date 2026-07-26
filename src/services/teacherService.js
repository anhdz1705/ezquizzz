// Facade tạm thời — toàn bộ API teacher đã chuyển sang feature API (ARCH-009/010).
// Barrel này giữ nguyên bề mặt module cho các consumer legacy (Navbar credits,
// TeacherPaymentResult, các component chưa repoint); xóa ở PR cleanup cuối.
export { getCategories, createCategory } from '../features/teacher/shared/api/categoriesApi';
export {
    getQuestions,
    getQuestion,
    createQuestion,
    bulkCreateQuestions,
    updateQuestion,
    deleteQuestion,
    generateQuestionsWithAI,
} from '../features/teacher/question-bank/api/questionsApi';
export {
    getQuizzes,
    getQuiz,
    createQuiz,
    updateQuiz,
    deleteQuiz,
    updateQuizQuestions,
    getQuizJoinCode,
    enableQuizJoinCode,
    disableQuizJoinCode,
    releaseQuizResults,
    submitCommunityContribution,
    withdrawCommunityContribution,
} from '../features/teacher/quiz-management/api/quizzesApi';
export { getTeacherDashboard } from '../features/teacher/overview/api/overviewApi';
export {
    getTeacherSubscription,
    getSubscriptionPlans,
    createZaloPaySubscriptionPayment,
    getPaymentStatus,
    getPaymentHistory,
    getTeacherBillingOverview,
    getTeacherPaymentHistory,
    getTeacherCreditHistory,
} from '../features/teacher/billing/api/billingApi';
export { getCommunityContributions } from '../features/teacher/community-contributions/api/contributionsApi';
export {
    getReports,
    getQuizAttempts,
    getQuizQuestionStats,
    getQuizSecurityReport,
    getQuizSecurityEvents,
} from '../features/teacher/reports/api/reportsApi';
export {
    getTeacherProfile,
    updateTeacherProfile,
    uploadTeacherAvatar,
} from '../features/teacher/profile/api/profileApi';
