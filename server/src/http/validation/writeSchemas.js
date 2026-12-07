const Joi = require('joi');
const { passwordSchema } = require('../../shared/passwordPolicy');

const shortText = Joi.string().trim().max(255);
const id = Joi.number().integer().positive();
const deviceToken = Joi.string().trim().max(255).allow('', null);
const empty = Joi.object({}).unknown(false);

const option = Joi.object({
    id: id.optional(),
    option_text: Joi.string().trim().min(1).max(1000).required(),
    is_correct: Joi.boolean().required(),
    sort_order: Joi.number().integer().min(0).optional(),
}).unknown(false);

const generatedOption = Joi.object({
    optionText: Joi.string().trim().min(1).max(1000).required(),
    isCorrect: Joi.boolean().required(),
}).unknown(false);

const visualHint = Joi.object({
    hasImage: Joi.boolean().optional(),
    description: Joi.string().trim().max(1000).allow('', null).optional(),
    suggestedCaption: Joi.string().trim().max(500).allow('', null).optional(),
}).unknown(true);

const generatedQuestion = Joi.object({
    questionText: Joi.string().trim().min(1).max(20000).required(),
    topic: shortText.allow('', null),
    difficulty: Joi.string().valid('easy', 'medium', 'hard').default('medium'),
    questionType: Joi.string().valid('single_choice', 'multiple_choice', 'true_false', 'fill_blank').default('single_choice'),
    question_type: Joi.string().valid('single_choice', 'multiple_choice', 'true_false', 'fill_blank').optional(),
    explanation: Joi.string().trim().max(10000).allow('', null),
    citation: Joi.string().trim().max(1000).allow('', null),
    visualHint: visualHint.allow(null).optional(),
    svgDiagram: Joi.string().trim().max(50000).allow('', null).optional(),
    imageUrl: Joi.string().trim().max(500000).allow('', null).optional(),
    options: Joi.array().items(generatedOption).min(1).max(10).required(),
    course_id: id.allow(null).optional(),
    courseId: id.allow(null).optional(),
    bloom_level: Joi.string().valid('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create').allow(null).optional(),
    bloomLevel: Joi.string().valid('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create').allow(null).optional(),
    clo_id: id.allow(null).optional(),
    cloId: id.allow(null).optional(),
    clo_code: Joi.string().trim().max(50).allow('', null).optional(),
    cloCode: Joi.string().trim().max(50).allow('', null).optional(),
    clos: Joi.array().items(Joi.object({
        clo_id: id.required(),
        weight: Joi.number().min(0.01).max(100).required(),
    }).unknown(false)).optional(),
}).unknown(false);

const question = Joi.object({
    content: Joi.string().trim().min(1).max(20000).required(),
    category_id: id.allow(null).optional(),
    topic: shortText.allow('', null),
    difficulty: Joi.string().valid('easy', 'medium', 'hard').default('medium'),
    question_type: Joi.string().valid(
        'single_choice',
        'multiple_choice',
        'true_false',
        'fill_blank'
    ).default('single_choice'),
    explanation: Joi.string().trim().max(10000).allow('', null),
    options: Joi.array().items(option).min(1).max(10).required(),
    course_id: id.allow(null).optional(),
    bloom_level: Joi.string().valid('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create').allow(null).optional(),
    status: Joi.string().valid('draft', 'active', 'inactive').optional(),
    clo_id: id.allow(null).optional(),
    weight: Joi.number().min(0.01).max(100).optional(),
    clos: Joi.array().items(Joi.object({
        clo_id: id.required(),
        weight: Joi.number().min(0.01).max(100).required(),
    }).unknown(false)).optional(),
}).unknown(false);

const quizSettings = Joi.object({
    open_at: Joi.date().iso().allow('', null),
    close_at: Joi.date().iso().allow('', null),
    shuffle_questions: Joi.boolean(),
    shuffle_options: Joi.boolean(),
    scoring_policy: Joi.string().valid('equal_weight_percent', 'weighted_percent'),
    negative_marking_rate: Joi.number().min(0).max(1),
    max_attempts: Joi.number().integer().min(0).max(100),
    show_result_after: Joi.string().valid('immediately', 'after_close', 'manual', 'never'),
    show_explanation: Joi.boolean(),
    anti_cheat_enabled: Joi.boolean(),
    max_tab_switches: Joi.number().integer().min(1).max(100),
    fullscreen_mode: Joi.boolean(),
    violation_action: Joi.string().valid('log', 'warn', 'auto_submit', 'lock'),
}).unknown(false);

const quizRubricLevelItem = Joi.object({
    level: Joi.number().integer().min(1).max(10).required(),
    code: Joi.string().trim().max(20).allow('', null).optional(),
    label: Joi.string().trim().min(1).max(120).required(),
    min_percent: Joi.number().min(0).max(100).required(),
    max_percent: Joi.number().min(0).max(100).required(),
    tone: Joi.string().valid('danger', 'warning', 'info', 'success').allow('', null).optional(),
    description: Joi.string().trim().max(1000).allow('', null).optional(),
});

const quizFields = {
    title: Joi.string().trim().min(1).max(255),
    description: Joi.string().trim().max(5000).allow('', null),
    category_id: id.allow(null),
    difficulty: Joi.string().valid('easy', 'medium', 'hard'),
    duration: Joi.number().integer().min(0).max(1440),
    passing_score: Joi.number().min(0).max(100),
    status: Joi.string().valid('draft', 'published', 'archived'),
    settings: quizSettings,
    course_id: id.allow(null),
    assessment_component_id: id.allow(null),
    class_id: id.allow(null),
    semester_id: id.allow(null),
    exam_type: Joi.string().valid('quiz', 'midterm', 'final', 'practice').default('quiz'),
    open_time: Joi.date().iso().allow('', null),
    close_time: Joi.date().iso().allow('', null),
    is_strict_roster: Joi.boolean(),
    scope: Joi.string().valid('common', 'class').default('class'),
    parent_quiz_id: id.allow(null),
    exam_set_count: Joi.number().integer().min(1).max(20).optional(),
    rubric_levels: Joi.array().items(quizRubricLevelItem).min(2).max(6).allow(null).optional(),
};

const categoryFields = {
    name: Joi.string().trim().min(1).max(100),
    slug: Joi.string().trim().max(100).allow('', null),
    description: Joi.string().trim().max(1000).allow('', null),
    icon: Joi.string().trim().max(100).allow('', null),
    color: Joi.string().trim().pattern(/^#[0-9a-fA-F]{6}$/),
    parent_id: id.allow(null),
    sort_order: Joi.number().integer().min(0).max(100000),
    is_active: Joi.boolean(),
};

const blueprintRuleItem = Joi.object({
    topic: shortText.allow('', null).optional(),
    difficulty: Joi.string().valid('easy', 'medium', 'hard', 'all').default('all'),
    count: Joi.number().integer().min(1).optional(),
    questionCount: Joi.number().integer().min(1).optional(),
    points: Joi.number().positive().max(1000).default(1).optional(),
    target_score: Joi.number().min(0).optional(),
    clo_id: id.allow('', null).optional(),
    cloId: id.allow('', null).optional(),
    bloom_level: Joi.string().valid('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create', 'all').allow('', null).optional(),
    bloomLevel: Joi.string().valid('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create', 'all').allow('', null).optional(),
}).or('count', 'questionCount').unknown(true);

const schemas = Object.freeze({
    empty,
    authLogin: Joi.object({
        email: Joi.string().trim().max(255).optional(),
        identifier: Joi.string().trim().max(255).optional(),
        password: Joi.string().max(256).required(),
        role: Joi.string().valid('student', 'teacher', 'admin').default('student'),
        loginMode: Joi.string().valid('password', 'bypass_code').default('password'),
    }).or('email', 'identifier').unknown(false),
    changePassword: Joi.object({
        currentPassword: Joi.string().max(256).required(),
        newPassword: passwordSchema.required(),
    }).unknown(false),
    twoFactorLogin: Joi.object({
        challengeToken: Joi.string().trim().min(1).max(2048).required(),
        code: Joi.string().trim().pattern(/^\d{6}$/).required(),
    }).unknown(false),
    totpCode: Joi.object({
        code: Joi.string().trim().pattern(/^\d{6}$/).required(),
    }).unknown(false),
    registerStudent: Joi.object({
        name: Joi.string().trim().min(1).max(100).required(),
        email: Joi.string().trim().email({ tlds: { allow: false } }).max(255).required(),
        password: passwordSchema.required(),
        role: Joi.string().valid('student').default('student'),
    }).unknown(false),
    registerTeacher: Joi.object({
        name: Joi.string().trim().min(1).max(100).required(),
        email: Joi.string().trim().email({ tlds: { allow: false } }).max(255).required(),
        password: passwordSchema.required(),
        // Endpoint luôn gán role teacher; vẫn chấp nhận field legacy để giữ
        // hợp đồng và không bao giờ tin role do client gửi.
        role: Joi.string().valid('student', 'teacher', 'admin').optional(),
    }).unknown(false),
    token: Joi.object({
        token: Joi.string().trim().min(1).max(512).required(),
    }).unknown(false),
    email: Joi.object({
        email: Joi.string().trim().email({ tlds: { allow: false } }).max(255).required(),
    }).unknown(false),
    resetPassword: Joi.object({
        token: Joi.string().trim().min(1).max(512).required(),
        newPassword: passwordSchema.required(),
    }).unknown(false),
    adminUserStatus: Joi.object({
        status: Joi.string().valid('active', 'locked', 'inactive').required(),
    }).unknown(false),
    createAdminUser: Joi.object({
        role: Joi.string().valid('teacher', 'student').required(),
        name: Joi.string().trim().min(2).max(100).required(),
        email: Joi.string().trim().email({ tlds: { allow: false } }).max(255).required(),
        student_code: Joi.string().trim().max(50).allow('', null).optional(),
        studentCode: Joi.string().trim().max(50).allow('', null).optional(),
        cohort_class: Joi.string().trim().max(50).allow('', null).optional(),
        cohortClass: Joi.string().trim().max(50).allow('', null).optional(),
        department: Joi.string().trim().max(100).allow('', null).optional(),
        password: Joi.string().min(6).max(256).allow('', null).optional(),
    }).unknown(false),
    adminResetPassword: Joi.object({
        password: Joi.string().min(6).max(256).allow('', null).optional(),
    }).unknown(false),
    createCategory: Joi.object(categoryFields)
        .fork(['name'], field => field.required())
        .unknown(false),
    updateCategory: Joi.object(categoryFields).min(1).unknown(false),
    teacherCategory: Joi.object({
        name: categoryFields.name.required(),
        description: categoryFields.description,
        icon: categoryFields.icon,
        color: categoryFields.color.default('#059669'),
    }).unknown(false),
    aiGenerate: Joi.object({
        categoryId: id.allow(null).optional(),
        category_id: id.allow(null).optional(),
        courseId: id.allow(null).optional(),
        course_id: id.allow(null).optional(),
        cloId: id.allow(null).optional(),
        clo_id: id.allow(null).optional(),
        topic: shortText.allow('', null),
        difficulty: Joi.string().valid('easy', 'medium', 'hard', 'mixed'),
        distribution: Joi.object({
            easy: Joi.number().integer().min(0).default(0),
            medium: Joi.number().integer().min(0).default(0),
            hard: Joi.number().integer().min(0).default(0),
        }).allow(null).optional(),
        questionType: Joi.string().valid('auto', 'single_choice', 'multiple_choice', 'true_false', 'fill_blank').default('auto'),
        question_type: Joi.string().valid('auto', 'single_choice', 'multiple_choice', 'true_false', 'fill_blank').optional(),
        language: Joi.string().valid('auto', 'vi', 'en').default('auto'),
        questionCount: Joi.number().integer().min(1).max(50),
        count: Joi.number().integer().min(1).max(50),
        content: Joi.string().trim().min(50).max(300000),
        sourceText: Joi.string().trim().min(50).max(300000),
        excludeQuestions: Joi.array().items(Joi.string().trim().max(500)).max(30).optional(),
    })
        .or('content', 'sourceText')
        .unknown(false),
    question,
    bulkAssignClo: Joi.object({
        question_ids: Joi.array().items(id).min(1).required(),
        course_id: id.required(),
        clo_id: id.allow(null).optional(),
        bloom_level: Joi.string().valid('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create').allow(null).optional(),
        weight: Joi.number().min(0.01).max(100).default(100),
        clos: Joi.array().items(Joi.object({
            clo_id: id.required(),
            weight: Joi.number().min(0.01).max(100).required(),
        }).unknown(false)).optional(),
    }).unknown(false),
    bulkQuestions: Joi.object({
        categoryId: id.allow(null).optional(),
        category_id: id.allow(null).optional(),
        courseId: id.allow(null).optional(),
        course_id: id.allow(null).optional(),
        topic: shortText.allow('', null),
        questions: Joi.array().items(generatedQuestion).min(1).max(50).required(),
    }).unknown(false),
    createQuiz: Joi.object(quizFields)
        .fork(['title'], field => field.required())
        .unknown(false),
    updateQuiz: Joi.object(quizFields).min(1).unknown(false),
    joinCodeOptions: Joi.object({
        rotate: Joi.boolean(),
        expiresAt: Joi.date().iso().allow('', null),
        maxUses: Joi.number().integer().min(0).max(1000000),
    }).unknown(false),
    quizQuestions: Joi.object({
        questionIds: Joi.array().items(id).unique().max(500),
        questions: Joi.array().items(Joi.object({
            id: id.required(),
            score: Joi.number().positive().max(1000).default(1),
        }).unknown(false)).unique('id').max(500),
        blueprintRules: Joi.array().items(Joi.object({
            topic: shortText.allow('', null),
            difficulty: Joi.string().valid('easy', 'medium', 'hard', 'all').default('medium'),
            questionCount: Joi.number().integer().min(1).max(500).required(),
            points: Joi.number().positive().max(1000).default(1),
            clo_id: id.allow(null),
            bloom_level: Joi.string().valid('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create', 'all').allow('', null),
        }).unknown(false)).max(30).default([]),
        exam_set_count: Joi.number().integer().min(1).max(20).optional(),
        examSetCount: Joi.number().integer().min(1).max(20).optional(),
        regenerateSets: Joi.boolean().optional(),
        examSets: Joi.array().items(Joi.object({
            set_number: Joi.number().integer().min(1).max(20).optional(),
            set_code: Joi.string().trim().max(30).optional(),
            label: Joi.string().trim().max(100).optional(),
            questions: Joi.array().items(Joi.object({
                id: id.optional(),
                question_id: id.optional(),
                order_number: Joi.number().integer().min(1).optional(),
                score: Joi.number().positive().max(1000).default(1).optional(),
            }).unknown(true)).min(1).required(),
        }).unknown(true)).max(20).optional(),
    }).or('questionIds', 'questions', 'blueprintRules').unknown(false),
    invalidateAttempt: Joi.object({
        reason: Joi.string().trim().min(1).max(500).required(),
    }).unknown(false),
    join: Joi.object({
        code: Joi.string().trim().alphanum().min(4).max(20).required(),
        joinedBy: Joi.string().valid('code', 'link').optional(),
    }).unknown(false),
    studentProfile: Joi.object({
        phone: Joi.string().trim().pattern(/^0(3|5|7|8|9)\d{8}$/).allow('', null),
        name: Joi.string().trim().max(100).allow('', null).optional(),
        email: Joi.string().trim().max(255).allow('', null).optional(),
        school: shortText.allow('', null).optional(),
        major: shortText.allow('', null).optional(),
        bio: Joi.string().trim().max(1000).allow('', null).optional(),
    }).unknown(false),
    studentPassword: Joi.object({
        currentPassword: Joi.string().max(256).required(),
        newPassword: passwordSchema.required(),
    }).unknown(false),
    teacherProfile: Joi.object({
        name: Joi.string().trim().min(2).max(100).required(),
        phone: Joi.string().trim().pattern(/^0(3|5|7|8|9)\d{8}$/).allow('', null),
        bio: Joi.string().trim().max(500).allow('', null),
        password: Joi.string().max(256).allow('', null),
        newPassword: Joi.alternatives().try(
            Joi.string().valid('').allow(null),
            passwordSchema
        ),
    }).unknown(false),
    startAttempt: Joi.object({
        deviceToken,
    }).unknown(false),
    submitAttempt: Joi.object({
        attemptId: id.required(),
        deviceToken,
        answers: Joi.array().items(Joi.object({
            questionId: id.required(),
            selectedOptionId: id.allow(null),
            selectedOptionIds: Joi.array().items(id).unique().max(10),
            textAnswer: Joi.string().trim().max(1000).allow('', null),
        }).unknown(false)).max(500).default([]),
    }).unknown(false),
    saveAnswer: Joi.object({
        attemptId: id.required(),
        questionId: id.required(),
        selectedOptionId: id.allow(null),
        selectedOptionIds: Joi.array().items(id).unique().max(10),
        textAnswer: Joi.string().trim().max(1000).allow('', null),
        isFlagged: Joi.boolean(),
        deviceToken,
    }).unknown(false),
    smartReviewAnswer: Joi.object({
        selectedOptionId: id.allow(null),
        selectedOptionIds: Joi.array().items(id).unique().max(10),
        textAnswer: Joi.string().trim().max(1000).allow('', null),
    }).or('selectedOptionId', 'selectedOptionIds', 'textAnswer').unknown(false),
    securityEvent: Joi.object({
        attemptId: id.required(),
        quizId: id.optional(),
        deviceToken,
        eventType: Joi.string().valid(
            'tab_switch',
            'copy',
            'right_click',
            'fullscreen_exit',
            'window_blur',
            'window_focus',
            'paste',
            'blocked_shortcut'
        ).required(),
        metadata: Joi.object().max(50).unknown(true),
    }).unknown(false),
    heartbeat: Joi.object({
        attemptId: id.required(),
        deviceToken,
        visibilityState: Joi.string().valid('visible', 'hidden').required(),
        fullscreen: Joi.boolean().required(),
    }).unknown(false),
    contact: Joi.object({
        full_name: shortText,
        fullName: shortText,
        name: shortText,
        email: Joi.string().trim().max(255).allow(''),
        phone: Joi.string().trim().max(20).allow('', null),
        organization: shortText.allow('', null),
        company: shortText.allow('', null),
        school: shortText.allow('', null),
        role: Joi.string().trim().max(100).allow('', null),
        subject: shortText.allow(''),
        message: Joi.string().trim().max(10000).allow(''),
    }).unknown(false),
    createCourse: Joi.object({
        code: Joi.string().trim().max(50).required(),
        name: Joi.string().trim().max(255).required(),
        name_en: Joi.string().trim().max(255).allow('', null).optional(),
        credits: Joi.number().integer().min(1).max(20).default(3),
        academic_term: Joi.string().trim().max(50).allow('', null).optional(),
        description: Joi.string().trim().max(5000).allow('', null).optional(),
        student_threshold: Joi.number().min(0).max(100).default(50),
        class_target: Joi.number().min(0).max(100).default(70),
        aggregation_method: Joi.string().valid('effective_weight', 'equal_components').default('effective_weight'),
        attempt_policy: Joi.string().valid('latest', 'best').default('latest'),
        show_clo_to_students: Joi.boolean().default(false),
        status: Joi.string().valid('active', 'archived').default('active'),
    }).unknown(false),
    updateCourse: Joi.object({
        code: Joi.string().trim().max(50).optional(),
        name: Joi.string().trim().max(255).optional(),
        name_en: Joi.string().trim().max(255).allow('', null).optional(),
        credits: Joi.number().integer().min(1).max(20).optional(),
        academic_term: Joi.string().trim().max(50).allow('', null).optional(),
        description: Joi.string().trim().max(5000).allow('', null).optional(),
        student_threshold: Joi.number().min(0).max(100).optional(),
        class_target: Joi.number().min(0).max(100).optional(),
        aggregation_method: Joi.string().valid('effective_weight', 'equal_components').optional(),
        attempt_policy: Joi.string().valid('latest', 'best').optional(),
        show_clo_to_students: Joi.boolean().optional(),
        status: Joi.string().valid('active', 'archived').optional(),
    }).min(1).unknown(false),
    createClo: Joi.object({
        code: Joi.string().trim().max(50).required(),
        description: Joi.string().trim().max(5000).required(),
        domain: Joi.string().valid('cognitive', 'skill', 'attitude').default('cognitive'),
        bloom_level: Joi.string().valid('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create').allow(null).optional(),
        level_text: Joi.string().trim().max(100).allow('', null).optional(),
        is_core: Joi.boolean().default(false),
        threshold: Joi.number().min(0).max(100).allow(null).optional(),
        target: Joi.number().min(0).max(100).allow(null).optional(),
        quota_easy: Joi.number().integer().min(0).max(5000).default(0).optional(),
        quota_medium: Joi.number().integer().min(0).max(5000).default(0).optional(),
        quota_hard: Joi.number().integer().min(0).max(5000).default(0).optional(),
        rubric_levels: Joi.array().items(Joi.object({
            level: Joi.number().integer().min(1).max(10).required(),
            code: Joi.string().trim().max(20).optional(),
            label: Joi.string().trim().min(1).max(120).required(),
            min_percent: Joi.number().min(0).max(100).required(),
            max_percent: Joi.number().min(0).max(100).required(),
            description: Joi.string().trim().max(1000).allow('', null).optional(),
        }).unknown(true)).min(2).max(6).allow(null).optional(),
        sort_order: Joi.number().integer().min(0).optional(),
        is_active: Joi.boolean().optional(),
    }).unknown(false),
    updateClo: Joi.object({
        code: Joi.string().trim().max(50).optional(),
        description: Joi.string().trim().max(5000).optional(),
        domain: Joi.string().valid('cognitive', 'skill', 'attitude').optional(),
        bloom_level: Joi.string().valid('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create').allow(null).optional(),
        level_text: Joi.string().trim().max(100).allow('', null).optional(),
        is_core: Joi.boolean().optional(),
        threshold: Joi.number().min(0).max(100).allow(null).optional(),
        target: Joi.number().min(0).max(100).allow(null).optional(),
        quota_easy: Joi.number().integer().min(0).max(5000).optional(),
        quota_medium: Joi.number().integer().min(0).max(5000).optional(),
        quota_hard: Joi.number().integer().min(0).max(5000).optional(),
        rubric_levels: Joi.array().items(Joi.object({
            level: Joi.number().integer().min(1).max(10).required(),
            code: Joi.string().trim().max(20).optional(),
            label: Joi.string().trim().min(1).max(120).required(),
            min_percent: Joi.number().min(0).max(100).required(),
            max_percent: Joi.number().min(0).max(100).required(),
            description: Joi.string().trim().max(1000).allow('', null).optional(),
        }).unknown(true)).min(2).max(6).allow(null).optional(),
        sort_order: Joi.number().integer().min(0).optional(),
        is_active: Joi.boolean().optional(),
    }).min(1).unknown(false),
    reorderClos: Joi.object({
        orderedIds: Joi.array().items(id).min(1).required(),
    }).unknown(false),
    createAssessmentComponent: Joi.object({
        name: Joi.string().trim().max(255).required(),
        group_type: Joi.string().valid('regular', 'midterm', 'final').default('regular'),
        weight: Joi.number().min(0.01).max(100).required(),
        is_final_exam: Joi.boolean().optional(),
        allocations: Joi.array().items(Joi.object({
            clo_id: id.required(),
            percent: Joi.number().min(0.01).max(100).required(),
        }).unknown(false)).optional(),
        rubric_criteria: Joi.array().items(Joi.object({
            id: Joi.string().trim().max(64).optional(),
            code: Joi.string().trim().max(24).optional(),
            title: Joi.string().trim().min(1).max(300).required(),
            clo_id: id.allow(null, '').optional(),
            clo_code: Joi.string().trim().max(32).allow('', null).optional(),
            weight: Joi.number().min(0.01).max(100).required(),
            levels: Joi.array().items(quizRubricLevelItem).min(2).max(6).optional(),
        }).unknown(true)).min(1).max(10).allow(null).optional(),
    }).unknown(false),
    updateAssessmentComponent: Joi.object({
        name: Joi.string().trim().max(255).optional(),
        group_type: Joi.string().valid('regular', 'midterm', 'final').optional(),
        weight: Joi.number().min(0.01).max(100).optional(),
        is_final_exam: Joi.boolean().optional(),
        allocations: Joi.array().items(Joi.object({
            clo_id: id.required(),
            percent: Joi.number().min(0.01).max(100).required(),
        }).unknown(false)).optional(),
        rubric_criteria: Joi.array().items(Joi.object({
            id: Joi.string().trim().max(64).optional(),
            code: Joi.string().trim().max(24).optional(),
            title: Joi.string().trim().min(1).max(300).required(),
            clo_id: id.allow(null, '').optional(),
            clo_code: Joi.string().trim().max(32).allow('', null).optional(),
            weight: Joi.number().min(0.01).max(100).required(),
            levels: Joi.array().items(quizRubricLevelItem).min(2).max(6).optional(),
        }).unknown(true)).min(1).max(10).allow(null).optional(),
    }).min(1).unknown(false),
    blueprintAvailability: Joi.object({
        course_id: id.allow('', null).optional(),
        courseId: id.allow('', null).optional(),
        category_id: id.allow('', null).optional(),
        categoryId: id.allow('', null).optional(),
        rules: Joi.array().items(blueprintRuleItem).min(1).optional(),
        blueprintRules: Joi.array().items(blueprintRuleItem).min(1).optional(),
    }).or('rules', 'blueprintRules').unknown(true),
    blueprintSamplePreview: Joi.object({
        course_id: id.allow('', null).optional(),
        courseId: id.allow('', null).optional(),
        category_id: id.allow('', null).optional(),
        categoryId: id.allow('', null).optional(),
        rules: Joi.array().items(blueprintRuleItem).min(1).optional(),
        blueprintRules: Joi.array().items(blueprintRuleItem).min(1).optional(),
        total_questions: Joi.number().integer().min(1).optional(),
    }).or('rules', 'blueprintRules').unknown(true),
    createSemester: Joi.object({
        code: Joi.string().trim().max(50).required(),
        name: Joi.string().trim().max(100).required(),
        academic_year: Joi.string().trim().max(20).required(),
        start_date: Joi.date().iso().allow('', null).optional(),
        end_date: Joi.date().iso().allow('', null).optional(),
        is_active: Joi.boolean().optional(),
    }).unknown(false),
    updateSemester: Joi.object({
        code: Joi.string().trim().max(50).optional(),
        name: Joi.string().trim().max(100).optional(),
        academic_year: Joi.string().trim().max(20).optional(),
        start_date: Joi.date().iso().allow('', null).optional(),
        end_date: Joi.date().iso().allow('', null).optional(),
        is_active: Joi.boolean().optional(),
    }).min(1).unknown(false),
    assignTeacherCourse: Joi.object({
        course_id: id.optional(),
        teacher_id: id.optional(),
        teacher_ids: Joi.array().items(id).min(1).max(50).optional(),
        semester_id: id.allow('', null).optional(),
        role: Joi.string().valid('author', 'reviewer').default('author'),
        roles: Joi.array().items(
            Joi.string().valid('author', 'reviewer')
        ).min(1).max(2).optional(),
    }).or('teacher_id', 'teacher_ids').unknown(false),
    reviewQuestion: Joi.object({
        action: Joi.string().valid('approve', 'request_revision', 'reject').required(),
        comment: Joi.string().trim().max(2000).allow('', null).optional(),
        review_comment: Joi.string().trim().max(2000).allow('', null).optional(),
    }).unknown(false),
    bulkReviewQuestions: Joi.object({
        question_ids: Joi.array().items(id).min(1).max(200).required(),
        action: Joi.string().valid('approve', 'request_revision', 'reject').required(),
        comment: Joi.string().trim().max(2000).allow('', null).optional(),
        review_comment: Joi.string().trim().max(2000).allow('', null).optional(),
    }).unknown(false),
    bulkDeleteQuestions: Joi.object({
        question_ids: Joi.array().items(id).min(1).max(200).required(),
    }).unknown(false),
    reassignClassTeacher: Joi.object({
        teacher_id: id.required(),
    }).unknown(false),

    createClass: Joi.object({
        course_id: id.required(),
        semester_id: id.required(),
        class_code: Joi.string().trim().max(50).required(),
        class_name: Joi.string().trim().max(150).required(),
        room: Joi.string().trim().max(100).allow('', null).optional(),
        schedule_desc: Joi.string().trim().max(255).allow('', null).optional(),
        teacher_id: id.optional(),
    }).unknown(false),
    updateClass: Joi.object({
        class_code: Joi.string().trim().max(50).optional(),
        class_name: Joi.string().trim().max(150).optional(),
        room: Joi.string().trim().max(100).allow('', null).optional(),
        schedule_desc: Joi.string().trim().max(255).allow('', null).optional(),
        status: Joi.string().valid('active', 'completed', 'archived').optional(),
        teacher_id: id.optional(),
    }).min(1).unknown(false),
    classEnrollment: Joi.object({
        student_code: Joi.string().trim().max(50).required(),
        full_name: Joi.string().trim().max(150).required(),
        email: Joi.string().email({ tlds: { allow: false } }).trim().max(150).required(),
        dob: Joi.date().iso().allow('', null).optional(),
        gender: Joi.string().valid('male', 'female', 'other', 'Nam', 'Nữ', 'Nu', 'Khác', 'Khac', 'nam', 'nữ', 'nu', 'khác', 'khac').allow('', null).optional(),
        cohort_class: Joi.string().trim().max(50).allow('', null).optional(),
        status: Joi.string().valid('enrolled', 'banned', 'withdrawn', 'dropped').default('enrolled'),
        ban_reason: Joi.string().trim().max(500).allow('', null).optional(),
    }).unknown(false),
    updateClassEnrollment: Joi.object({
        full_name: Joi.string().trim().max(150).optional(),
        email: Joi.string().email({ tlds: { allow: false } }).trim().max(150).optional(),
        dob: Joi.date().iso().allow('', null).optional(),
        gender: Joi.string().valid('male', 'female', 'other', 'Nam', 'Nữ', 'Nu', 'Khác', 'Khac', 'nam', 'nữ', 'nu', 'khác', 'khac').allow('', null).optional(),
        cohort_class: Joi.string().trim().max(50).allow('', null).optional(),
        status: Joi.string().valid('enrolled', 'banned', 'withdrawn', 'dropped').optional(),
        ban_reason: Joi.string().trim().max(500).allow('', null).optional(),
    }).min(1).unknown(false),
    studentAccessAssistance: Joi.object({
        mode: Joi.string().valid('auto', 'initial_password', 'bypass_code').default('auto'),
    }).unknown(false),
    proctorAttemptAction: Joi.object({
        action: Joi.string().valid('unlock_resume', 'extend_time', 'force_submit', 'issue_bypass_code').required(),
        extraMinutes: Joi.number().integer().min(1).max(180).optional(),
        reason: Joi.string().trim().max(500).allow('', null).optional(),
    }).unknown(false),
    scheduleCommonQuiz: Joi.object({
        class_id: id.required(),
        title: Joi.string().trim().min(1).max(255).optional(),
        open_time: Joi.date().iso().allow('', null),
        close_time: Joi.date().iso().allow('', null),
        duration: Joi.number().integer().min(1).max(1440).optional(),
        exam_type: Joi.string().valid('quiz', 'midterm', 'final', 'practice').optional(),
        is_strict_roster: Joi.boolean().optional(),
    }).unknown(false),
    batchStudentImportExecute: Joi.object({
        rows: Joi.array().items(Joi.object({
            student_code: Joi.string().trim().max(100).allow('', null).optional(),
            studentCode: Joi.string().trim().max(100).allow('', null).optional(),
            name: Joi.string().trim().max(255).allow('', null).optional(),
            cohort_class: Joi.string().trim().max(100).allow('', null).optional(),
            cohortClass: Joi.string().trim().max(100).allow('', null).optional(),
            email: Joi.string().trim().max(255).allow('', null).optional(),
            phone: Joi.string().trim().max(50).allow('', null).optional(),
            note: Joi.string().trim().max(500).allow('', null).optional(),
            status: Joi.string().trim().allow('', null).optional(),
            message: Joi.string().trim().allow('', null).optional(),
        }).unknown(true)).min(1).required(),
        onConflict: Joi.string().valid('skip', 'update').default('skip'),
        defaultCohortClass: Joi.string().trim().max(100).allow('', null).optional(),
    }).unknown(false),
    batchStudentExportVouchers: Joi.object({
        credentials: Joi.array().items(Joi.object({
            student_code: Joi.string().trim().max(100).allow('', null).optional(),
            name: Joi.string().trim().max(255).allow('', null).optional(),
            cohort_class: Joi.string().trim().max(100).allow('', null).optional(),
            email: Joi.string().trim().max(255).allow('', null).optional(),
            temporary_password: Joi.string().trim().max(255).allow('', null).optional(),
            action: Joi.string().trim().max(50).allow('', null).optional(),
        }).unknown(true)).min(1).required(),
        title: Joi.string().trim().max(255).allow('', null).optional(),
        cohortClass: Joi.string().trim().max(100).allow('', null).optional(),
    }).unknown(false),
    batchTeacherImportExecute: Joi.object({
        rows: Joi.array().items(Joi.object({
            name: Joi.string().trim().max(255).allow('', null).optional(),
            email: Joi.string().trim().max(255).allow('', null).optional(),
            department: Joi.string().trim().max(255).allow('', null).optional(),
            phone: Joi.string().trim().max(50).allow('', null).optional(),
            note: Joi.string().trim().max(500).allow('', null).optional(),
            status: Joi.string().trim().allow('', null).optional(),
            message: Joi.string().trim().allow('', null).optional(),
        }).unknown(true)).min(1).required(),
        onConflict: Joi.string().valid('skip', 'update').default('skip'),
        defaultDepartment: Joi.string().trim().max(255).allow('', null).optional(),
    }).unknown(false),
    batchTeacherExportVouchers: Joi.object({
        credentials: Joi.array().items(Joi.object({
            name: Joi.string().trim().max(255).allow('', null).optional(),
            department: Joi.string().trim().max(255).allow('', null).optional(),
            email: Joi.string().trim().max(255).allow('', null).optional(),
            temporary_password: Joi.string().trim().max(255).allow('', null).optional(),
            status: Joi.string().trim().max(50).allow('', null).optional(),
        }).unknown(true)).min(1).required(),
        title: Joi.string().trim().max(255).allow('', null).optional(),
        department: Joi.string().trim().max(255).allow('', null).optional(),
    }).unknown(false),
    sessionTokenBody: Joi.object({
        refreshToken: Joi.string().trim().max(1024).allow('', null).optional(),
    }).unknown(false),
});

module.exports = {
    schemas,
};
