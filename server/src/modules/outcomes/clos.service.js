const db = require('../../infrastructure/database/pool');
const {
    ensureTeacherOwnsCourse,
    ensureTeacherCanManageCourseSyllabus,
} = require('./courses.service');

const VALID_DOMAINS = ['cognitive', 'skill', 'attitude'];
const VALID_BLOOMS = ['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'];

const DEFAULT_CLO_RUBRIC_LEVELS = Object.freeze([
    {
        level: 1,
        code: 'L1',
        label: 'Mức 1 - Chưa đạt',
        min_percent: 0,
        max_percent: 49.99,
        tone: 'danger',
        description: 'Chưa nắm vững kiến thức nền tảng và chưa đáp ứng ngưỡng đạt tối thiểu của chuẩn đầu ra.',
    },
    {
        level: 2,
        code: 'L2',
        label: 'Mức 2 - Đạt yêu cầu',
        min_percent: 50,
        max_percent: 69.99,
        tone: 'warning',
        description: 'Đạt ngưỡng tối thiểu của chuẩn đầu ra, nắm được kiến thức cơ bản nhưng vận dụng còn hạn chế.',
    },
    {
        level: 3,
        code: 'L3',
        label: 'Mức 3 - Khá / Đạt chuẩn',
        min_percent: 70,
        max_percent: 84.99,
        tone: 'info',
        description: 'Hiểu rõ và vận dụng tốt kiến thức của chuẩn đầu ra để giải quyết các bài toán chuẩn.',
    },
    {
        level: 4,
        code: 'L4',
        label: 'Mức 4 - Giỏi / Xuất sắc',
        min_percent: 85,
        max_percent: 100,
        tone: 'success',
        description: 'Làm chủ hoàn toàn chuẩn đầu ra, phân tích và giải quyết chính xác các tình huống vận dụng cao.',
    },
]);

const GENERIC_RUBRIC_DESCRIPTIONS = new Set(DEFAULT_CLO_RUBRIC_LEVELS.map((l) => l.description));

function buildContextualRubricDescriptions(cloDescription = '', bloomLevel = 'understand') {
    const cleanTopic = String(cloDescription || '')
        .trim()
        .replace(/[.!?]+$/, '');
    if (!cleanTopic) {
        return DEFAULT_CLO_RUBRIC_LEVELS.map((l) => l.description);
    }

    const topicLower = cleanTopic.toLowerCase();
    if (topicLower.includes('mô hình dữ liệu quan hệ') || topicLower.includes('quan hệ')) {
        return [
            'Chưa phân biệt được các khái niệm bảng (quan hệ), bộ (tuple), thuộc tính và khóa trong mô hình dữ liệu quan hệ.',
            'Nhận biết được khái niệm bảng, khóa chính (Primary Key) và khóa ngoại (Foreign Key), nhưng còn nhầm lẫn khi xác định ràng buộc toàn vẹn.',
            'Hiểu rõ bản chất mô hình quan hệ, xác định đúng khóa chính, khóa ngoại, các ràng buộc toàn vẹn thực thể và tham chiếu trên lược đồ CSDL.',
            'Làm chủ hoàn toàn lý thuyết mô hình quan hệ và đại số quan hệ; chuyển đổi chuẩn xác từ mô hình thực thể liên kết (ERD) sang lược đồ quan hệ tối ưu.',
        ];
    }
    if (topicLower.includes('sql') || topicLower.includes('truy vấn')) {
        return [
            'Chưa viết đúng cú pháp lệnh SELECT - FROM - WHERE cơ bản; câu lệnh lỗi cú pháp hoặc không lấy được dữ liệu trên bảng đơn.',
            'Viết được câu lệnh truy vấn, lọc điều kiện và sắp xếp dữ liệu trên 1 bảng đơn, nhưng còn sai sót khi kết nối nhiều bảng (JOIN).',
            'Vận dụng thành thạo INNER/LEFT JOIN nhiều bảng, gom nhóm GROUP BY - HAVING và các hàm tổng hợp (COUNT, SUM, AVG) để giải quyết bài toán truy vấn chuẩn.',
            'Làm chủ các truy vấn lồng nhau (Subquery, EXISTS), phép chia quan hệ và tối ưu hóa câu lệnh SQL cho các yêu cầu thống kê dữ liệu phức tạp.',
        ];
    }
    if (topicLower.includes('3nf') || topicLower.includes('chuẩn hóa')) {
        return [
            'Chưa xác định được phụ thuộc hàm (Functional Dependency) và chưa nhận diện được hiện tượng dư thừa hay dị thường dữ liệu.',
            'Xác định được phụ thuộc hàm cơ bản và đưa được lược đồ về dạng chuẩn 1NF, 2NF nhưng còn sót phụ thuộc bắc cầu khi lên 3NF.',
            'Phân tích đúng bao đóng thuộc tính, tìm khóa tối tiểu và chuẩn hóa lược đồ cơ sở dữ liệu đạt chuẩn 3NF bảo toàn thông tin.',
            'Phân tích toàn diện các phụ thuộc hàm phức tạp, chuẩn hóa đạt 3NF/BCNF, bảo toàn phụ thuộc hàm và thiết kế lược đồ CSDL tối ưu cho hệ thống thực tế.',
        ];
    }

    switch (bloomLevel) {
        case 'remember':
            return [
                `Chưa nhớ hoặc nhận diện sai các thuật ngữ, định nghĩa cốt lõi thuộc phạm vi "${cleanTopic}".`,
                `Nhận biết và liệt kê được một phần khái niệm cơ bản về "${cleanTopic}", nhưng còn thiếu chính xác ở các chi tiết quan trọng.`,
                `Trình bày đúng, đầy đủ các khái niệm, quy tắc và thuật ngữ chuẩn thuộc nội dung "${cleanTopic}".`,
                `Nắm vững toàn diện hệ thống lý thuyết và liên kết chính xác các khái niệm thuộc phạm vi "${cleanTopic}".`,
            ];
        case 'apply':
            return [
                `Chưa áp dụng được quy trình, công thức hoặc cú pháp cơ bản để giải quyết yêu cầu "${cleanTopic}".`,
                `Thực hiện được các bước cơ bản theo mẫu có sẵn đối với "${cleanTopic}", nhưng còn lúng túng khi bài toán thay đổi tham số.`,
                `Vận dụng đúng phương pháp, công cụ để giải quyết chính xác các bài toán thực hành chuẩn thuộc nội dung "${cleanTopic}".`,
                `Vận dụng linh hoạt, tối ưu hóa cách giải quyết và xử lý chính xác các tình huống thực tế nâng cao của "${cleanTopic}".`,
            ];
        case 'analyze':
        case 'evaluate':
        case 'create':
            return [
                `Chưa phân tích được cấu trúc bài toán và chưa xác định được các thành phần cốt lõi trong "${cleanTopic}".`,
                `Bước đầu nhận diện được các yếu tố chính của "${cleanTopic}", nhưng phân tích mối quan hệ/ràng buộc còn thiếu chặt chẽ.`,
                `Phân tích đúng bản chất, đánh giá chính xác các ràng buộc kỹ thuật và giải quyết trọn vẹn yêu cầu "${cleanTopic}".`,
                `Phân tích sâu sắc các trường hợp biên phức tạp, phát hiện điểm nghẽn và đề xuất giải pháp thiết kế tối ưu cho "${cleanTopic}".`,
            ];
        case 'understand':
        default:
            return [
                `Chưa nắm được khái niệm nền tảng và chưa giải thích được nguyên lý cơ bản của "${cleanTopic}".`,
                `Nhận diện và mô tả lại được các ý chính về "${cleanTopic}", nhưng giải thích bản chất hoặc lấy ví dụ minh họa còn hạn chế.`,
                `Hiểu rõ bản chất, giải thích chính xác nguyên lý hoạt động và phân biệt được các trường hợp áp dụng của "${cleanTopic}".`,
                `Hiểu sâu sắc, tổng hợp và liên hệ linh hoạt kiến thức "${cleanTopic}" để lý giải chính xác các bài toán mở rộng.`,
            ];
    }
}

function normalizeRubricLevels(rawLevels, cloContext = null) {
    let parsed = rawLevels;
    if (typeof parsed === 'string') {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            parsed = null;
        }
    }
    const contextualDescriptions = cloContext
        ? buildContextualRubricDescriptions(cloContext.description, cloContext.bloom_level)
        : null;

    if (!Array.isArray(parsed) || parsed.length < 2) {
        return DEFAULT_CLO_RUBRIC_LEVELS.map((item, idx) => ({
            ...item,
            description: contextualDescriptions ? contextualDescriptions[idx] : item.description,
        }));
    }

    const isAllGeneric = parsed.every(
        (item) => !item?.description || GENERIC_RUBRIC_DESCRIPTIONS.has(String(item.description).trim())
    );
    const tones = ['danger', 'warning', 'info', 'success'];
    return parsed
        .map((item, idx) => {
            const levelNum = Number(item?.level || idx + 1);
            const description =
                isAllGeneric && contextualDescriptions
                    ? contextualDescriptions[Math.min(idx, contextualDescriptions.length - 1)]
                    : String(item?.description || '').trim();
            return {
                level: levelNum,
                code: String(item?.code || `L${levelNum}`).trim(),
                label: String(item?.label || `Mức ${levelNum}`).trim(),
                min_percent: Math.max(0, Math.min(100, Number(item?.min_percent ?? 0))),
                max_percent: Math.max(0, Math.min(100, Number(item?.max_percent ?? 100))),
                tone: item?.tone || tones[Math.min(idx, tones.length - 1)],
                description,
            };
        })
        .sort((a, b) => a.level - b.level);
}

function evaluateRubricLevel(percent, rawLevels = null) {
    if (percent === null || percent === undefined || Number.isNaN(Number(percent))) {
        return null;
    }
    const numeric = Math.max(0, Math.min(100, Number(percent)));
    const levels = normalizeRubricLevels(rawLevels);
    for (let i = levels.length - 1; i >= 0; i -= 1) {
        const lvl = levels[i];
        if (numeric >= lvl.min_percent) {
            return { ...lvl };
        }
    }
    return { ...levels[0] };
}

function computeRubricDistribution(studentPercents = [], rawLevels = null) {
    const levels = normalizeRubricLevels(rawLevels);
    const validPercents = studentPercents.filter(
        (p) => p !== null && p !== undefined && !Number.isNaN(Number(p))
    );
    const total = validPercents.length;
    const counts = new Map(levels.map((l) => [l.level, 0]));

    for (const p of validPercents) {
        const matched = evaluateRubricLevel(p, levels);
        if (matched) {
            counts.set(matched.level, (counts.get(matched.level) || 0) + 1);
        }
    }

    return levels.map((l) => {
        const count = counts.get(l.level) || 0;
        return {
            ...l,
            student_count: count,
            rate_percent: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
        };
    });
}

function buildDefaultRubricCriteriaFromClos(allocations = [], clos = []) {
    const cloById = new Map((clos || []).map((c) => [Number(c.id), c]));
    const validAllocs = (allocations || [])
        .map((a) => ({
            clo_id: Number(a.clo_id || a.cloId),
            percent: Number(a.percent || 0),
        }))
        .filter((a) => a.clo_id > 0 && a.percent > 0 && cloById.has(a.clo_id));

    if (validAllocs.length > 0) {
        return validAllocs.map((alloc, idx) => {
            const clo = cloById.get(alloc.clo_id);
            return {
                id: `crit_clo_${clo.id}`,
                code: `TC${idx + 1}`,
                title: clo.description ? `${clo.code}: ${clo.description}` : clo.code,
                clo_id: Number(clo.id),
                clo_code: clo.code,
                weight: Math.round(alloc.percent * 100) / 100,
                levels: normalizeRubricLevels(clo.rubric_levels, clo),
            };
        });
    }

    return [{
        id: 'crit_overall',
        code: 'TC1',
        title: 'Mức độ đạt tổng thể bài thi',
        clo_id: null,
        clo_code: null,
        weight: 100,
        levels: DEFAULT_CLO_RUBRIC_LEVELS.map((l) => ({ ...l })),
    }];
}

function normalizeRubricCriteria(rawCriteria, fallbackLevels = null) {
    let parsed = rawCriteria;
    if (typeof parsed === 'string') {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            parsed = null;
        }
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
        return null;
    }

    const items = parsed
        .filter((item) => item && typeof item === 'object')
        .map((item, idx) => {
            const cloId = item.clo_id !== undefined && item.clo_id !== null && item.clo_id !== ''
                ? Number(item.clo_id)
                : (item.cloId !== undefined && item.cloId !== null && item.cloId !== '' ? Number(item.cloId) : null);
            const rawWeight = Number(item.weight ?? 0);
            const safeWeight = Number.isFinite(rawWeight) ? Math.max(0, Math.min(100, Math.round(rawWeight * 100) / 100)) : 0;
            return {
                id: String(item.id || `crit_${idx + 1}`).trim(),
                code: String(item.code || `TC${idx + 1}`).trim(),
                title: String(item.title || `Tiêu chí ${idx + 1}`).trim(),
                clo_id: Number.isInteger(cloId) && cloId > 0 ? cloId : null,
                clo_code: item.clo_code || item.cloCode ? String(item.clo_code || item.cloCode).trim().toUpperCase() : null,
                weight: safeWeight,
                levels: normalizeRubricLevels(item.levels || fallbackLevels),
            };
        });

    if (!items.length) return null;

    const totalWeight = items.reduce((s, item) => s + item.weight, 0);
    if (totalWeight <= 0) {
        const equal = Math.round((100 / items.length) * 100) / 100;
        items.forEach((item, idx) => {
            item.weight = idx === items.length - 1
                ? Math.round((100 - equal * (items.length - 1)) * 100) / 100
                : equal;
        });
    }

    return items;
}

function validateRubricCriteria(criteria) {
    if (criteria === null || criteria === undefined) return;
    if (!Array.isArray(criteria) || criteria.length === 0) {
        const err = new Error('Rubric nhiều tiêu chí cần có ít nhất 1 tiêu chí đánh giá.');
        err.statusCode = 400;
        err.code = 'INVALID_RUBRIC_CRITERIA';
        throw err;
    }
    if (criteria.length > 10) {
        const err = new Error('Mỗi bảng Rubric hỗ trợ tối đa 10 tiêu chí.');
        err.statusCode = 400;
        err.code = 'INVALID_RUBRIC_CRITERIA';
        throw err;
    }

    let weightSum = 0;
    for (let idx = 0; idx < criteria.length; idx += 1) {
        const crit = criteria[idx];
        const label = crit.code || `Tiêu chí #${idx + 1}`;
        if (!crit.title || !String(crit.title).trim()) {
            const err = new Error(`${label}: Tên tiêu chí không được để trống.`);
            err.statusCode = 400;
            err.code = 'INVALID_RUBRIC_CRITERIA';
            throw err;
        }
        const weight = Number(crit.weight);
        if (!Number.isFinite(weight) || weight <= 0 || weight > 100) {
            const err = new Error(`${label}: Trọng số tiêu chí phải lớn hơn 0% và không vượt quá 100%.`);
            err.statusCode = 400;
            err.code = 'INVALID_RUBRIC_CRITERIA';
            throw err;
        }
        weightSum += weight;

        const levels = Array.isArray(crit.levels) ? crit.levels : [];
        if (levels.length < 2 || levels.length > 6) {
            const err = new Error(`${label}: Mỗi tiêu chí cần từ 2 đến 6 mức đánh giá.`);
            err.statusCode = 400;
            err.code = 'INVALID_RUBRIC_CRITERIA';
            throw err;
        }
        const sorted = [...levels].sort((a, b) => Number(a.min_percent) - Number(b.min_percent));
        if (Math.abs(Number(sorted[0].min_percent)) > 0.01) {
            const err = new Error(`${label}: Mức 1 phải bắt đầu từ 0%.`);
            err.statusCode = 400;
            err.code = 'INVALID_RUBRIC_CRITERIA';
            throw err;
        }
        if (Math.abs(Number(sorted[sorted.length - 1].max_percent) - 100) > 0.01) {
            const err = new Error(`${label}: Mức cao nhất phải kết thúc ở 100%.`);
            err.statusCode = 400;
            err.code = 'INVALID_RUBRIC_CRITERIA';
            throw err;
        }
        for (let i = 0; i < sorted.length; i += 1) {
            const cur = sorted[i];
            if (Number(cur.min_percent) >= Number(cur.max_percent)) {
                const err = new Error(`${label}: Mức ${i + 1} có ngưỡng dưới phải nhỏ hơn ngưỡng trên.`);
                err.statusCode = 400;
                err.code = 'INVALID_RUBRIC_CRITERIA';
                throw err;
            }
            if (i > 0) {
                const prevMax = Number(sorted[i - 1].max_percent);
                const curMin = Number(cur.min_percent);
                if (curMin < prevMax || curMin - prevMax > 1.01) {
                    const err = new Error(`${label}: Khoảng điểm giữa Mức ${i} và Mức ${i + 1} bị chồng lấn hoặc đứt quãng.`);
                    err.statusCode = 400;
                    err.code = 'INVALID_RUBRIC_CRITERIA';
                    throw err;
                }
            }
        }
    }

    const roundedSum = Math.round(weightSum * 100) / 100;
    if (Math.abs(roundedSum - 100) > 0.5) {
        const err = new Error(`Tổng trọng số các tiêu chí Rubric phải bằng 100% (hiện tại: ${roundedSum}%).`);
        err.statusCode = 400;
        err.code = 'INVALID_RUBRIC_CRITERIA';
        throw err;
    }
}

function evaluateMultiCriteriaRubric(rawCriteria, { overallPercent = 0, cloScores = {} } = {}, fallbackLevels = null) {
    const criteria = normalizeRubricCriteria(rawCriteria, fallbackLevels);
    if (!criteria || criteria.length === 0) {
        return null;
    }

    const resolveCloEntry = (cloId, cloCode) => {
        if (!cloScores) return null;
        if (cloScores instanceof Map) {
            if (cloId && cloScores.has(Number(cloId))) return cloScores.get(Number(cloId));
            if (cloCode && cloScores.has(String(cloCode).toUpperCase())) return cloScores.get(String(cloCode).toUpperCase());
            return null;
        }
        if (cloCode && cloScores[cloCode] !== undefined) return cloScores[cloCode];
        if (cloCode && cloScores[String(cloCode).toUpperCase()] !== undefined) return cloScores[String(cloCode).toUpperCase()];
        if (cloId && cloScores[cloId] !== undefined) return cloScores[cloId];
        if (cloId && cloScores[String(cloId)] !== undefined) return cloScores[String(cloId)];
        return null;
    };

    let weightedSum = 0;
    let assessedWeightSum = 0;

    const evaluatedCriteria = criteria.map((crit) => {
        let scorePercent = null;
        let isAssessed = false;
        let earned = null;
        let max = null;

        if (crit.clo_id || crit.clo_code) {
            const entry = resolveCloEntry(crit.clo_id, crit.clo_code);
            if (entry !== null && entry !== undefined) {
                if (typeof entry === 'number' && Number.isFinite(entry)) {
                    scorePercent = Math.round(Math.max(0, Math.min(100, entry)) * 10) / 10;
                    isAssessed = true;
                } else if (typeof entry === 'object' && !entry.unassessed && entry.assessed !== false) {
                    const rawPct = entry.percent ?? entry.scorePercent ?? entry.percentage;
                    if (rawPct !== null && rawPct !== undefined && Number.isFinite(Number(rawPct))) {
                        scorePercent = Math.round(Math.max(0, Math.min(100, Number(rawPct))) * 10) / 10;
                        isAssessed = true;
                        earned = entry.earned ?? null;
                        max = entry.max ?? null;
                    }
                }
            }
        } else if (overallPercent !== null && overallPercent !== undefined && Number.isFinite(Number(overallPercent))) {
            scorePercent = Math.round(Math.max(0, Math.min(100, Number(overallPercent))) * 10) / 10;
            isAssessed = true;
        }

        const levelEval = isAssessed ? evaluateRubricLevel(scorePercent, crit.levels) : null;
        if (isAssessed) {
            weightedSum += scorePercent * crit.weight;
            assessedWeightSum += crit.weight;
        }

        return {
            id: crit.id,
            code: crit.code,
            title: crit.title,
            cloId: crit.clo_id,
            cloCode: crit.clo_code,
            weight: crit.weight,
            isAssessed,
            scorePercent,
            score10: scorePercent !== null ? Math.round((scorePercent / 10) * 10) / 10 : null,
            earned,
            max,
            level: levelEval,
            achievedLevel: levelEval,
        };
    });

    const overallWeightedPercent = assessedWeightSum > 0
        ? Math.round((weightedSum / assessedWeightSum) * 10) / 10
        : (overallPercent !== null && overallPercent !== undefined ? Math.round(Number(overallPercent) * 10) / 10 : 0);

    const overallLevel = evaluateRubricLevel(overallWeightedPercent, fallbackLevels || DEFAULT_CLO_RUBRIC_LEVELS);

    return {
        isMultiCriteria: criteria.length > 1 || criteria.some((c) => Boolean(c.clo_id || c.clo_code)),
        criteriaCount: criteria.length,
        assessedCriteriaCount: evaluatedCriteria.filter((c) => c.isAssessed).length,
        overallWeightedPercent,
        weightedPercent: overallWeightedPercent,
        overallScore10: Math.round((overallWeightedPercent / 10) * 10) / 10,
        overallLevel,
        criteria: evaluatedCriteria,
    };
}

async function listCourseClos(teacherId, courseId, { includeInactive = true } = {}) {
    await ensureTeacherOwnsCourse(teacherId, courseId);

    const conds = ['course_id = ?'];
    const vals = [courseId];

    if (!includeInactive) {
        conds.push('is_active = TRUE');
    }

    const [rows] = await db.query(
        `SELECT id, course_id, code, description, domain, bloom_level, level_text,
                is_core, threshold, target, quota_easy, quota_medium, quota_hard,
                rubric_levels, sort_order, is_active, created_at, updated_at,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive') AS question_count,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive' AND COALESCE(q.review_status, 'approved') = 'approved') AS approved_question_count,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive' AND COALESCE(q.review_status, 'approved') = 'approved' AND q.difficulty = 'easy') AS approved_easy_count,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive' AND COALESCE(q.review_status, 'approved') = 'approved' AND q.difficulty = 'medium') AS approved_medium_count,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive' AND COALESCE(q.review_status, 'approved') = 'approved' AND q.difficulty = 'hard') AS approved_hard_count,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive' AND q.review_status = 'pending_review') AS pending_question_count,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive' AND q.review_status = 'needs_revision') AS revision_question_count,
                (SELECT COUNT(*) FROM component_clo_allocations WHERE clo_id = course_clos.id) AS component_count
         FROM course_clos
         WHERE ${conds.join(' AND ')}
         ORDER BY sort_order ASC, code ASC`,
        vals
    );

    return rows.map((row) => {
        const quotaEasy = Math.max(0, Number(row.quota_easy || 0));
        const quotaMedium = Math.max(0, Number(row.quota_medium || 0));
        const quotaHard = Math.max(0, Number(row.quota_hard || 0));
        return {
            ...row,
            is_core: Boolean(row.is_core),
            is_active: Boolean(row.is_active),
            threshold: row.threshold !== null ? Number(row.threshold) : null,
            target: row.target !== null ? Number(row.target) : null,
            quota_easy: quotaEasy,
            quota_medium: quotaMedium,
            quota_hard: quotaHard,
            quota_total: quotaEasy + quotaMedium + quotaHard,
            rubric_levels: normalizeRubricLevels(row.rubric_levels, row),
            sort_order: Number(row.sort_order || 0),
            question_count: Number(row.question_count || 0),
            approved_question_count: Number(row.approved_question_count || 0),
            approved_easy_count: Number(row.approved_easy_count || 0),
            approved_medium_count: Number(row.approved_medium_count || 0),
            approved_hard_count: Number(row.approved_hard_count || 0),
            pending_question_count: Number(row.pending_question_count || 0),
            revision_question_count: Number(row.revision_question_count || 0),
            component_count: Number(row.component_count || 0),
        };
    });
}

async function getCloById(teacherId, cloId, { requireManageSyllabus = false } = {}) {
    const [rows] = await db.query(
        `SELECT c.*, cr.created_by AS course_owner_id
         FROM course_clos c
         JOIN courses cr ON cr.id = c.course_id
         WHERE c.id = ?`,
        [cloId]
    );

    if (!rows.length) {
        const error = new Error('Chuẩn đầu ra (CLO) không tồn tại hoặc bạn không có quyền truy cập.');
        error.statusCode = 404;
        error.code = 'CLO_NOT_FOUND';
        throw error;
    }

    const row = rows[0];
    if (requireManageSyllabus) {
        await ensureTeacherCanManageCourseSyllabus(teacherId, row.course_id);
    } else {
        await ensureTeacherOwnsCourse(teacherId, row.course_id);
    }

    const quotaEasy = Math.max(0, Number(row.quota_easy || 0));
    const quotaMedium = Math.max(0, Number(row.quota_medium || 0));
    const quotaHard = Math.max(0, Number(row.quota_hard || 0));

    return {
        ...row,
        is_core: Boolean(row.is_core),
        is_active: Boolean(row.is_active),
        threshold: row.threshold !== null ? Number(row.threshold) : null,
        target: row.target !== null ? Number(row.target) : null,
        quota_easy: quotaEasy,
        quota_medium: quotaMedium,
        quota_hard: quotaHard,
        quota_total: quotaEasy + quotaMedium + quotaHard,
        rubric_levels: normalizeRubricLevels(row.rubric_levels, row),
        sort_order: Number(row.sort_order || 0),
    };
}

async function createClo(teacherId, courseId, data) {
    await ensureTeacherCanManageCourseSyllabus(teacherId, courseId);

    const code = String(data.code || '').trim().toUpperCase();
    const description = String(data.description || '').trim();

    if (!code) {
        const error = new Error('Mã chuẩn đầu ra (CLO) là bắt buộc (ví dụ: CLO1).');
        error.statusCode = 400;
        throw error;
    }
    if (!description) {
        const error = new Error('Nội dung mô tả chuẩn đầu ra là bắt buộc.');
        error.statusCode = 400;
        throw error;
    }

    // CLO-01: Unique code within course
    const [existing] = await db.query(
        'SELECT id FROM course_clos WHERE course_id = ? AND UPPER(code) = ? LIMIT 1',
        [courseId, code]
    );
    if (existing.length) {
        const error = new Error(`Mã chuẩn đầu ra "${code}" đã tồn tại trong học phần này.`);
        error.statusCode = 409;
        error.code = 'CLO_CODE_DUPLICATE';
        throw error;
    }

    const domain = VALID_DOMAINS.includes(data.domain) ? data.domain : 'cognitive';
    const bloomLevel = VALID_BLOOMS.includes(data.bloom_level) ? data.bloom_level : null;
    const levelText = String(data.level_text || '').trim() || null;
    const isCore = Boolean(data.is_core);
    const threshold = data.threshold != null ? Math.max(0, Math.min(100, Number(data.threshold))) : null;
    const target = data.target != null ? Math.max(0, Math.min(100, Number(data.target))) : null;
    const quotaEasy = Math.max(0, Math.min(5000, Math.trunc(Number(data.quota_easy ?? 0) || 0)));
    const quotaMedium = Math.max(0, Math.min(5000, Math.trunc(Number(data.quota_medium ?? 0) || 0)));
    const quotaHard = Math.max(0, Math.min(5000, Math.trunc(Number(data.quota_hard ?? 0) || 0)));
    const rubricLevelsJson = JSON.stringify(
        normalizeRubricLevels(data.rubric_levels, { description, bloom_level: bloomLevel })
    );

    // Get next sort_order
    const [maxOrderRows] = await db.query(
        'SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM course_clos WHERE course_id = ?',
        [courseId]
    );
    const sortOrder = Number(maxOrderRows[0]?.max_order || 0) + 1;

    const [result] = await db.query(
        `INSERT INTO course_clos (
            course_id, code, description, domain, bloom_level, level_text,
            is_core, threshold, target, quota_easy, quota_medium, quota_hard,
            rubric_levels, sort_order, is_active
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, TRUE)`,
        [
            courseId,
            code,
            description,
            domain,
            bloomLevel,
            levelText,
            isCore,
            threshold,
            target,
            quotaEasy,
            quotaMedium,
            quotaHard,
            rubricLevelsJson,
            sortOrder,
        ]
    );

    return getCloById(teacherId, result.insertId);
}

async function updateClo(teacherId, cloId, data) {
    const existing = await getCloById(teacherId, cloId, { requireManageSyllabus: true });
    const updates = [];
    const values = [];

    if (data.code !== undefined) {
        const code = String(data.code || '').trim().toUpperCase();
        if (!code) {
            const error = new Error('Mã chuẩn đầu ra không được để trống.');
            error.statusCode = 400;
            throw error;
        }

        if (code !== existing.code) {
            // Check reference in questions or allocations
            const [refRows] = await db.query(
                `SELECT
                    (SELECT COUNT(*) FROM question_clos WHERE clo_id = ?) AS q_count,
                    (SELECT COUNT(*) FROM component_clo_allocations WHERE clo_id = ?) AS cmp_count`,
                [cloId, cloId]
            );
            const isReferenced = (Number(refRows[0]?.q_count || 0) + Number(refRows[0]?.cmp_count || 0)) > 0;
            if (isReferenced) {
                const error = new Error(`Không thể đổi mã "${existing.code}" vì đã được sử dụng trong câu hỏi hoặc đề thi.`);
                error.statusCode = 409;
                error.code = 'CLO_CODE_LOCKED';
                throw error;
            }

            const [dupRows] = await db.query(
                'SELECT id FROM course_clos WHERE course_id = ? AND UPPER(code) = ? AND id <> ? LIMIT 1',
                [existing.course_id, code, cloId]
            );
            if (dupRows.length) {
                const error = new Error(`Mã chuẩn đầu ra "${code}" đã tồn tại trong học phần này.`);
                error.statusCode = 409;
                error.code = 'CLO_CODE_DUPLICATE';
                throw error;
            }

            updates.push('code = ?');
            values.push(code);
        }
    }

    if (data.description !== undefined) {
        const description = String(data.description || '').trim();
        if (!description) {
            const error = new Error('Nội dung mô tả chuẩn đầu ra không được để trống.');
            error.statusCode = 400;
            throw error;
        }
        updates.push('description = ?');
        values.push(description);
    }

    if (data.domain !== undefined && VALID_DOMAINS.includes(data.domain)) {
        updates.push('domain = ?');
        values.push(data.domain);
    }

    if (data.bloom_level !== undefined) {
        const bloom = VALID_BLOOMS.includes(data.bloom_level) ? data.bloom_level : null;
        updates.push('bloom_level = ?');
        values.push(bloom);
    }

    if (data.level_text !== undefined) {
        updates.push('level_text = ?');
        values.push(String(data.level_text || '').trim() || null);
    }

    if (data.is_core !== undefined) {
        updates.push('is_core = ?');
        values.push(Boolean(data.is_core));
    }

    if (data.threshold !== undefined) {
        const threshold = data.threshold != null ? Math.max(0, Math.min(100, Number(data.threshold))) : null;
        updates.push('threshold = ?');
        values.push(threshold);
    }

    if (data.target !== undefined) {
        const target = data.target != null ? Math.max(0, Math.min(100, Number(data.target))) : null;
        updates.push('target = ?');
        values.push(target);
    }

    if (data.quota_easy !== undefined) {
        updates.push('quota_easy = ?');
        values.push(Math.max(0, Math.min(5000, Math.trunc(Number(data.quota_easy) || 0))));
    }

    if (data.quota_medium !== undefined) {
        updates.push('quota_medium = ?');
        values.push(Math.max(0, Math.min(5000, Math.trunc(Number(data.quota_medium) || 0))));
    }

    if (data.quota_hard !== undefined) {
        updates.push('quota_hard = ?');
        values.push(Math.max(0, Math.min(5000, Math.trunc(Number(data.quota_hard) || 0))));
    }

    if (data.is_active !== undefined) {
        updates.push('is_active = ?');
        values.push(Boolean(data.is_active));
    }

    if (data.rubric_levels !== undefined) {
        updates.push('rubric_levels = ?::jsonb');
        values.push(JSON.stringify(normalizeRubricLevels(data.rubric_levels)));
    }

    if (!updates.length) {
        return existing;
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(cloId);

    await db.query(`UPDATE course_clos SET ${updates.join(', ')} WHERE id = ?`, values);

    // Đồng bộ tự động bậc Bloom xuống toàn bộ câu hỏi thuộc CLO này nếu bậc Bloom của CLO thay đổi
    if (data.bloom_level !== undefined) {
        const nextBloom = VALID_BLOOMS.includes(data.bloom_level) ? data.bloom_level : null;
        await db.query(
            `UPDATE questions
             SET bloom_level = ?
             WHERE id IN (SELECT question_id FROM question_clos WHERE clo_id = ?)`,
            [nextBloom, cloId]
        );
    }

    return getCloById(teacherId, cloId);
}

async function deleteClo(teacherId, cloId) {
    const existing = await getCloById(teacherId, cloId, { requireManageSyllabus: true });

    // CLO-03: Check if referenced in questions or assessment component allocations
    const [refRows] = await db.query(
        `SELECT
            (SELECT COUNT(*) FROM question_clos WHERE clo_id = ?) AS question_count,
            (SELECT COUNT(*) FROM component_clo_allocations WHERE clo_id = ?) AS component_count`,
        [cloId, cloId]
    );

    const questionCount = Number(refRows[0]?.question_count || 0);
    const componentCount = Number(refRows[0]?.component_count || 0);

    if (questionCount > 0 || componentCount > 0) {
        // Soft delete: toggle is_active to FALSE
        await db.query('UPDATE course_clos SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [cloId]);
        return {
            deactivated: true,
            message: `CLO "${existing.code}" đang được tham chiếu (${questionCount} câu hỏi, ${componentCount} thành phần đánh giá). Đã chuyển sang trạng thái "Ngừng dùng".`,
        };
    }

    // Completely unreferenced -> safe to hard delete
    await db.query('DELETE FROM course_clos WHERE id = ?', [cloId]);
    return {
        deleted: true,
        message: `Đã xóa chuẩn đầu ra "${existing.code}" thành công.`,
    };
}

async function updateClosOrder(teacherId, courseId, orderedIds = []) {
    await ensureTeacherCanManageCourseSyllabus(teacherId, courseId);
    if (!Array.isArray(orderedIds) || !orderedIds.length) {
        return listCourseClos(teacherId, courseId);
    }

    for (let index = 0; index < orderedIds.length; index++) {
        await db.query(
            'UPDATE course_clos SET sort_order = ? WHERE id = ? AND course_id = ?',
            [index + 1, orderedIds[index], courseId]
        );
    }

    return listCourseClos(teacherId, courseId);
}

module.exports = {
    DEFAULT_CLO_RUBRIC_LEVELS,
    normalizeRubricLevels,
    evaluateRubricLevel,
    computeRubricDistribution,
    buildDefaultRubricCriteriaFromClos,
    normalizeRubricCriteria,
    validateRubricCriteria,
    evaluateMultiCriteriaRubric,
    listCourseClos,
    getCloById,
    createClo,
    updateClo,
    deleteClo,
    updateClosOrder,
};
