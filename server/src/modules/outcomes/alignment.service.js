const { getCourseById } = require('./courses.service');

async function getCourseAlignment(teacherId, courseId) {
    const course = await getCourseById(teacherId, courseId);
    const clos = course.clos.filter((c) => c.is_active);
    const components = course.components;

    // 1. Total component weight
    const totalComponentWeight = Math.round(
        components.reduce((sum, c) => sum + Number(c.weight || 0), 0) * 100
    ) / 100;

    // 2. Matrix: CLO x Component
    // Map allocations by component
    const matrix = [];
    const cloEffectiveWeights = new Map();
    clos.forEach((clo) => cloEffectiveWeights.set(Number(clo.id), 0));

    for (const clo of clos) {
        const cloId = Number(clo.id);
        const componentCells = components.map((cmp) => {
            const alloc = (cmp.allocations || []).find((a) => Number(a.clo_id) === cloId);
            const percent = alloc ? Number(alloc.percent) : 0;
            const effectiveWeight = Math.round((Number(cmp.weight) * percent / 100) * 100) / 100;

            const current = cloEffectiveWeights.get(cloId) || 0;
            cloEffectiveWeights.set(cloId, Math.round((current + effectiveWeight) * 100) / 100);

            return {
                component_id: Number(cmp.id),
                component_name: cmp.name,
                component_weight: Number(cmp.weight),
                percent,
                effective_weight: effectiveWeight,
            };
        });

        matrix.push({
            clo_id: cloId,
            clo_code: clo.code,
            clo_description: clo.description,
            domain: clo.domain,
            bloom_level: clo.bloom_level,
            is_core: clo.is_core,
            total_effective_weight: cloEffectiveWeights.get(cloId) || 0,
            cells: componentCells,
        });
    }

    // 3. Warnings analysis
    const warnings = [];

    // CMP-02: Total component weight != 100%
    if (Math.abs(totalComponentWeight - 100) > 0.01) {
        warnings.push({
            code: 'CMP-02-TOTAL-WEIGHT',
            severity: 'warning',
            message: `Tổng trọng số các thành phần đánh giá là ${totalComponentWeight}%, chưa bằng 100%.`,
        });
    }

    // CLO-02: Advice/Recommendation checks
    if (clos.length > 5) {
        warnings.push({
            code: 'CLO-02-TOO-MANY',
            severity: 'info',
            message: `Học phần có ${clos.length} chuẩn đầu ra (khuyến nghị thông thường từ 3 đến 5 CLO).`,
        });
    }

    const hasCoreClo = clos.some((c) => c.is_core);
    if (clos.length > 0 && !hasCoreClo) {
        warnings.push({
            code: 'CLO-02-NO-CORE',
            severity: 'info',
            message: 'Chưa có chuẩn đầu ra nào được đánh dấu là CLO cốt lõi.',
        });
    }

    // CMP-03: Orphan CLO (CLO-MOCOI)
    for (const item of matrix) {
        if (item.total_effective_weight === 0) {
            warnings.push({
                code: 'CLO-MOCOI',
                severity: 'warning',
                clo_code: item.clo_code,
                message: `Chuẩn đầu ra "${item.clo_code}" chưa được thành phần đánh giá nào đo lường.`,
            });
        }
    }

    // Check components with incomplete allocations
    for (const cmp of components) {
        const allocSum = Math.round(
            (cmp.allocations || []).reduce((sum, a) => sum + Number(a.percent || 0), 0) * 100
        ) / 100;
        if (Math.abs(allocSum - 100) > 0.01) {
            warnings.push({
                code: 'CMP-ALLOCATION-INCOMPLETE',
                severity: 'warning',
                component_name: cmp.name,
                message: `Thành phần "${cmp.name}" có tổng phân bổ CLO là ${allocSum}%, chưa đạt 100%.`,
            });
        }
    }

    // Build lookup maps for frontend consumption
    const cloSummaries = {};
    const componentSummaries = {};
    const matrixMap = {};

    for (const clo of clos) {
        const cloId = Number(clo.id);
        matrixMap[cloId] = {};
        for (const cmp of components) {
            const alloc = (cmp.allocations || []).find((a) => Number(a.clo_id) === cloId);
            const percent = alloc ? Number(alloc.percent) : 0;
            const effectiveWeight = Math.round((Number(cmp.weight) * percent / 100) * 100) / 100;
            matrixMap[cloId][cmp.id] = { percent, effectiveWeight };
        }
        cloSummaries[cloId] = {
            effectiveWeight: cloEffectiveWeights.get(cloId) || 0,
            is_core: clo.is_core,
        };
    }

    for (const cmp of components) {
        const allocSum = Math.round(
            (cmp.allocations || []).reduce((sum, a) => sum + Number(a.percent || 0), 0) * 100
        ) / 100;
        componentSummaries[cmp.id] = {
            weight: Number(cmp.weight),
            totalPercent: allocSum,
            is_valid: Math.abs(allocSum - 100) < 0.01,
        };
    }

    return {
        course: {
            id: course.id,
            code: course.code,
            name: course.name,
            credits: course.credits,
            academic_term: course.academic_term,
            student_threshold: course.student_threshold,
            class_target: course.class_target,
        },
        clos,
        components,
        total_component_weight: totalComponentWeight,
        totalCourseWeight: totalComponentWeight,
        clos_count: clos.length,
        components_count: components.length,
        matrix: matrixMap,
        matrix_rows: matrix,
        cloSummaries,
        componentSummaries,
        warnings,
    };
}

module.exports = {
    getCourseAlignment,
};
