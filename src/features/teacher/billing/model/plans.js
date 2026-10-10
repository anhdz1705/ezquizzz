export const PLAN_FEATURE_DETAILS = {
    free: [
        '10 AI Credits / tháng',
        'Tối đa 5 câu AI / lần',
        '10 đề thi & 100 câu hỏi',
        'Chia sẻ đề qua Link, PIN, QR',
        'Học viên làm bài miễn phí',
        'Hỗ trợ cơ bản',
    ],
    teacher_pro: [
        '300 AI Credits / tháng',
        'Tối đa 20 câu AI / lần',
        '100 đề thi & 1.000 câu hỏi',
        'Chuẩn đầu ra (CLO) & ma trận đề',
        'Xuất báo cáo Excel & chống gian lận',
        'Ưu tiên hỗ trợ kỹ thuật',
    ],
    organization: [
        '2.000 AI Credits / tháng',
        'Tối đa 40 câu AI / lần',
        'Không giới hạn đề & câu hỏi',
        'Đầy đủ tính năng CLO & báo cáo',
        'Quản trị tổ chức & chia sẻ ngân hàng',
        'Hỗ trợ kỹ thuật ưu tiên 24/7',
    ],
};

export const FALLBACK_SUBSCRIPTION_PLANS = [
    {
        code: 'free',
        name: 'Free',
        description: 'Dành cho giảng viên trải nghiệm',
        priceMonthly: 0,
        aiCreditsPerMonth: 10,
        maxAiQuestionsPerRequest: 5,
        features: PLAN_FEATURE_DETAILS.free,
    },
    {
        code: 'teacher_pro',
        name: 'Teacher Pro',
        description: 'Dành cho giảng viên cá nhân',
        priceMonthly: 120000,
        aiCreditsPerMonth: 300,
        maxAiQuestionsPerRequest: 20,
        popular: true,
        features: PLAN_FEATURE_DETAILS.teacher_pro,
    },
    {
        code: 'organization',
        name: 'Organization',
        description: 'Dành cho bộ môn & nhà trường',
        priceMonthly: 400000,
        aiCreditsPerMonth: 2000,
        maxAiQuestionsPerRequest: 40,
        features: PLAN_FEATURE_DETAILS.organization,
    },
];
