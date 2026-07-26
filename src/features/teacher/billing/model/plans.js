export const FALLBACK_SUBSCRIPTION_PLANS = [
    {
        code: 'free',
        name: 'Free',
        description: 'Gói mặc định cho giảng viên mới bắt đầu.',
        priceMonthly: 0,
        aiCreditsPerMonth: 10,
        maxAiQuestionsPerRequest: 5,
    },
    {
        code: 'teacher_pro',
        name: 'Teacher Pro',
        description: 'Dành cho giảng viên tạo đề thường xuyên với AI.',
        priceMonthly: 120000,
        aiCreditsPerMonth: 300,
        maxAiQuestionsPerRequest: 20,
        popular: true,
    },
    {
        code: 'organization',
        name: 'Organization',
        description: 'Dành cho trung tâm, tổ chức và nhóm giảng viên.',
        priceMonthly: 400000,
        aiCreditsPerMonth: 2000,
        maxAiQuestionsPerRequest: 50,
    },
];
