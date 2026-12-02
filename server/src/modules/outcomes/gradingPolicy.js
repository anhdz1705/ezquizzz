const DEFAULT_PASSING_SCORE_PERCENT = 40; // 4.0 / 10.0 — Quy chế tín chỉ đại học Việt Nam

const LETTER_GRADE_ORDER = ['A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F'];

/**
 * Quy đổi điểm tổng kết hệ 10 sang điểm chữ (8 bậc) và thang điểm 4
 * theo Quy chế đào tạo trình độ đại học theo hệ thống tín chỉ (Thông tư 08/2021/TT-BGDĐT).
 * Đạt học phần khi điểm tổng kết >= 4.0/10 (từ mức D trở lên).
 */
function calculateLetterGrade(score10) {
    if (score10 === null || score10 === undefined || score10 === '') {
        return { letter: '—', gpa4: null, label: 'Chưa có điểm', isPassed: false };
    }
    const s = Number(score10);
    if (!Number.isFinite(s) || s < 0) {
        return { letter: 'F', gpa4: 0.0, label: 'Kém (Không đạt)', isPassed: false };
    }
    if (s >= 8.5) return { letter: 'A', gpa4: 4.0, label: 'Giỏi / Xuất sắc', isPassed: true };
    if (s >= 8.0) return { letter: 'B+', gpa4: 3.5, label: 'Khá giỏi', isPassed: true };
    if (s >= 7.0) return { letter: 'B', gpa4: 3.0, label: 'Khá', isPassed: true };
    if (s >= 6.5) return { letter: 'C+', gpa4: 2.5, label: 'Trung bình khá', isPassed: true };
    if (s >= 5.5) return { letter: 'C', gpa4: 2.0, label: 'Trung bình', isPassed: true };
    if (s >= 5.0) return { letter: 'D+', gpa4: 1.5, label: 'Trung bình yếu', isPassed: true };
    if (s >= 4.0) return { letter: 'D', gpa4: 1.0, label: 'Yếu (Đạt)', isPassed: true };
    return { letter: 'F', gpa4: 0.0, label: 'Kém (Không đạt)', isPassed: false };
}

function getLetterGrade(score10) {
    return calculateLetterGrade(score10).letter;
}

function isCoursePassed(score10) {
    if (score10 === null || score10 === undefined || score10 === '') return false;
    const s = Number(score10);
    return Number.isFinite(s) && s >= 4.0;
}

function createEmptyGradeDistribution() {
    return {
        A: 0,
        'B+': 0,
        B: 0,
        'C+': 0,
        C: 0,
        'D+': 0,
        D: 0,
        F: 0,
    };
}

/**
 * Kiểm tra trạng thái công bố kết quả (điểm số & đáp án) của bài thi.
 * Thống nhất dùng chung cho mọi API Cổng Sinh viên.
 */
function isQuizResultReleased(settings = {}) {
    const showExplanation = settings.show_explanation === undefined || settings.show_explanation === null
        ? true
        : Boolean(settings.show_explanation);
    if (!showExplanation) return false;

    const showResultAfter = settings.show_result_after || 'immediately';
    if (showResultAfter === 'never' || showResultAfter === 'manual') return false;
    if (showResultAfter === 'after_close') {
        const closeRef = settings.close_at || settings.close_time || settings.closeTime || null;
        if (!closeRef) return false;
        const closeAtMs = new Date(closeRef).getTime();
        return Number.isFinite(closeAtMs) && closeAtMs <= Date.now();
    }
    return true;
}

/**
 * Chọn lượt thi đại diện cho 1 sinh viên trên 1 bài thi theo chính sách học phần (`latest` | `best` | `average`).
 */
function selectQuizAttemptForPolicy(attempts = [], attemptPolicy = 'latest') {
    if (!Array.isArray(attempts) || attempts.length === 0) return null;
    const policy = String(attemptPolicy || 'latest').toLowerCase();
    const sortedByLatest = [...attempts].sort((a, b) => {
        const tA = new Date(a.submitted_at || a.submittedAt || 0).getTime();
        const tB = new Date(b.submitted_at || b.submittedAt || 0).getTime();
        if (tB !== tA) return tB - tA;
        return Number(b.id || b.attempt_id || 0) - Number(a.id || a.attempt_id || 0);
    });

    if (policy === 'best') {
        return sortedByLatest.reduce(
            (best, cur) => (Number(cur.score || 0) > Number(best.score || 0) ? cur : best),
            sortedByLatest[0]
        );
    }
    if (policy === 'average') {
        const avgScore = sortedByLatest.reduce((sum, cur) => sum + Number(cur.score || 0), 0) / sortedByLatest.length;
        return {
            ...sortedByLatest[0],
            score: avgScore,
            _isAveraged: true,
            _allAttempts: sortedByLatest,
        };
    }
    return sortedByLatest[0];
}

module.exports = {
    DEFAULT_PASSING_SCORE_PERCENT,
    LETTER_GRADE_ORDER,
    calculateLetterGrade,
    getLetterGrade,
    isCoursePassed,
    createEmptyGradeDistribution,
    isQuizResultReleased,
    selectQuizAttemptForPolicy,
};
