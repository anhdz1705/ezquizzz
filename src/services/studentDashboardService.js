/* ── Barrel thuần (ARCH-023) — mọi API đã chuyển về feature; facade xóa ở cleanup. ── */
export {
    getDashboardSummary,
    getDashboardQuizzes,
    getDashboardHistory,
    lookupJoinCode,
    joinQuizByCode,
    publicJoinLookup,
} from '../features/student/dashboard-overview/api/summaryApi';
export { getMyQuizzes } from '../features/student/my-quizzes/api/myQuizzesApi';
export { getPracticeQuizzes, getPracticeQuizDetail } from '../features/student/practice-quizzes/api/practiceApi';
export {
    updateDashboardProfile,
    updateDashboardPassword,
    uploadDashboardAvatar,
} from '../features/student/profile/api/profileApi';
export {
    getCommunityQuizReviews,
    saveCommunityQuizReview,
    deleteCommunityQuizReview,
} from '../features/student/quiz-result/api/reviewsApi';
export {
    getQuizInfo,
    startQuiz,
    submitQuiz,
    saveAnswer,
    logQuizSecurityEvent,
    reviewAttempt,
} from '../features/student/quiz-attempt/api/attemptApi';
