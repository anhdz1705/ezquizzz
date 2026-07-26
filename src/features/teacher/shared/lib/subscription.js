export function getPlanTone(planCode = '') {
    if (planCode === 'organization') return 'organization';
    if (planCode === 'teacher_pro') return 'pro';
    return 'free';
}

export function mergeSubscription(current, patch) {
    if (!patch) return current;
    return {
        ...(current || {}),
        ...patch,
        remainingCredits: Number(patch.remainingCredits ?? current?.remainingCredits ?? 0),
        bonusCredits: Number(patch.bonusCredits ?? current?.bonusCredits ?? 0),
        usedCredits: Number(patch.usedCredits ?? current?.usedCredits ?? 0),
        aiCreditsPerMonth: Number(patch.aiCreditsPerMonth ?? current?.aiCreditsPerMonth ?? 0),
        maxAiQuestionsPerRequest: Number(patch.maxAiQuestionsPerRequest ?? current?.maxAiQuestionsPerRequest ?? 0),
    };
}
