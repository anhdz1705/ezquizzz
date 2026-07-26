export const EMPTY_DASHBOARD = {
    stats: {
        totalUsers: 0,
        totalStudents: 0,
        totalTeachers: 0,
        totalAdmins: 0,
        activeUsers: 0,
        lockedUsers: 0,
        newUsersToday: 0,
        totalQuizzes: 0,
        publishedQuizzes: 0,
        activeQuestions: 0,
        activeCategories: 0,
        pendingCommunityContributions: 0,
        submittedAttempts: 0,
        attemptsToday: 0,
        attemptsYesterday: 0,
        attemptsTodayDelta: 0,
        avgScore: 0,
    },
    roleDistribution: [],
    statusDistribution: [],
    categoryStats: [],
    attemptTrend: [],
    recentActivities: [],
};

export function normalizeDashboard(payload) {
    return {
        ...EMPTY_DASHBOARD,
        ...payload,
        stats: { ...EMPTY_DASHBOARD.stats, ...(payload?.stats || {}) },
        roleDistribution: payload?.roleDistribution || [],
        statusDistribution: payload?.statusDistribution || [],
        categoryStats: payload?.categoryStats || [],
        attemptTrend: payload?.attemptTrend || [],
        recentActivities: payload?.recentActivities || [],
    };
}
