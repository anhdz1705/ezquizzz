// Academic Internal Policy: All features are fully available to faculty & students.
// SaaS commercial subscription restrictions are disabled.

async function getEntitlements(teacherId, options = {}) {
    return {
        planName: 'Academic Full',
        maxQuizzes: null,
        maxQuestions: null,
        maxPublicPracticeQuizzes: null,
        canUseAdvancedAnticheat: true,
        canExportReports: true,
    };
}

async function assertCanCreateQuiz(teacherId, options = {}) {
    return getEntitlements(teacherId, options);
}

async function assertCanCreateQuestion(teacherId, amount = 1, options = {}) {
    return getEntitlements(teacherId, options);
}

async function assertCanPublishPractice(teacherId, options = {}) {
    return getEntitlements(teacherId, options);
}

async function assertCanUseAdvancedAnticheat(teacherId, options = {}) {
    return getEntitlements(teacherId, options);
}

async function assertCanExportReport(teacherId, options = {}) {
    return getEntitlements(teacherId, options);
}

module.exports = {
    getEntitlements,
    assertCanCreateQuiz,
    assertCanCreateQuestion,
    assertCanPublishPractice,
    assertCanUseAdvancedAnticheat,
    assertCanUseAdvancedAntiCheat: assertCanUseAdvancedAnticheat,
    assertCanExportReport,
};
