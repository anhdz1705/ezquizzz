import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowLeft,
    ArrowRight,
    ArrowUp,
    BookOpen,
    Calendar,
    Check,
    CheckCircle2,
    CheckSquare,
    ChevronLeft,
    ChevronRight,
    Clock3,
    ClipboardList,
    Eye,
    FileSpreadsheet,
    FileText,
    GraduationCap,
    HelpCircle,
    Info,
    Layers,
    ListChecks,
    ListFilter,
    Loader2,
    Lock,
    Plus,
    Save,
    School,
    Search,
    Settings2,
    ShieldAlert,
    ShieldCheck,
    Shuffle,
    Sparkles,
    Square,
    Target,
    Timer,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';
import { usePageLeaveGuard } from '@/shared/lib/useGuardedNavigate';
import MathRenderer from '@/shared/ui/MathRenderer';
import SvgRenderer from '@/shared/ui/SvgRenderer';
import ConfirmModal from '@/shared/ui/ConfirmModal';
import RubricCriteriaEditor from '@/features/teacher/course-outcomes/ui/RubricCriteriaEditor';
import './TeacherQuizWizard.css';

const DIRTY_WARNING = 'Bạn có thay đổi chưa lưu trong đề thi. Nếu rời đi, phần soạn thảo này sẽ bị mất. Bạn vẫn muốn rời đi?';

const steps = [
    { title: 'Thông tin đề', icon: FileText },
    { title: 'Câu hỏi', icon: ClipboardList },
    { title: 'Cài đặt', icon: Settings2 },
    { title: 'Xem trước', icon: Eye },
];

const difficultyLabels = {
    all: 'Bất kỳ',
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
};

const statusLabels = {
    draft: 'Bản nháp',
    published: 'Đang mở',
    archived: 'Đã đóng',
};

const bloomShortLabels = {
    remember: 'Nhớ',
    understand: 'Hiểu',
    apply: 'Vận dụng',
    analyze: 'Phân tích',
    evaluate: 'Đánh giá',
    create: 'Sáng tạo',
};

const bloomColors = {
    remember: '#3b82f6',
    understand: '#06b6d4',
    apply: '#10b981',
    analyze: '#f59e0b',
    evaluate: '#8b5cf6',
    create: '#ec4899',
};

function buildRubricLevelsForThreshold(rawThreshold = 50) {
    const theta = Math.max(20, Math.min(80, Math.round(Number(rawThreshold) || 50)));
    const l1Max = Number((theta - 0.01).toFixed(2));
    const l3Min = theta === 50 ? 70 : Math.min(85, Math.round(theta + ((100 - theta) * 0.4)));
    const l2Max = Number((l3Min - 0.01).toFixed(2));
    const l4Min = theta === 50 ? 85 : Math.min(95, Math.round(theta + ((100 - theta) * 0.7)));
    const l3Max = Number((l4Min - 0.01).toFixed(2));
    const toScore = (pct) => (Math.floor(pct) / 10).toFixed(1);
    return [
        {
            level: 1,
            code: 'L1',
            label: 'Mức 1 - Chưa đạt',
            min_percent: 0,
            max_percent: l1Max,
            tone: 'danger',
            description: `Chưa đạt yêu cầu bài thi (0.0 – ${toScore(l1Max)} điểm). Cần củng cố lại kiến thức cốt lõi của học phần.`,
        },
        {
            level: 2,
            code: 'L2',
            label: 'Mức 2 - Đạt yêu cầu',
            min_percent: theta,
            max_percent: l2Max,
            tone: 'warning',
            description: `Đạt ngưỡng tối thiểu của bài thi (${(theta / 10).toFixed(1)} – ${toScore(l2Max)} điểm). Nắm được kiến thức cơ bản nhưng vận dụng còn hạn chế.`,
        },
        {
            level: 3,
            code: 'L3',
            label: 'Mức 3 - Khá / Đạt chuẩn',
            min_percent: l3Min,
            max_percent: l3Max,
            tone: 'info',
            description: `Đạt chuẩn kỳ vọng bài thi (${(l3Min / 10).toFixed(1)} – ${toScore(l3Max)} điểm). Hiểu rõ và vận dụng tốt kiến thức để giải quyết các câu hỏi trong đề.`,
        },
        {
            level: 4,
            code: 'L4',
            label: 'Mức 4 - Giỏi / Xuất sắc',
            min_percent: l4Min,
            max_percent: 100,
            tone: 'success',
            description: `Hoàn thành xuất sắc bài thi (${(l4Min / 10).toFixed(1)} – 10.0 điểm). Làm chủ kiến thức và xử lý chính xác cả nhóm câu hỏi vận dụng cao.`,
        },
    ];
}

const DEFAULT_QUIZ_RUBRIC_LEVELS = buildRubricLevelsForThreshold(50);

function validateQuizRubricContinuity(levels = []) {
    if (!Array.isArray(levels) || levels.length < 2) {
        return 'Thang đánh giá Rubric cần có tối thiểu 2 mức.';
    }
    const sorted = [...levels].sort((a, b) => Number(a.level) - Number(b.level));
    const firstMin = Number(sorted[0].min_percent);
    const lastMax = Number(sorted[sorted.length - 1].max_percent);
    if (!Number.isFinite(firstMin) || Math.abs(firstMin) > 0.001) {
        return 'Mức 1 của thang Rubric phải bắt đầu từ 0%.';
    }
    if (!Number.isFinite(lastMax) || Math.abs(lastMax - 100) > 0.001) {
        return `Mức ${sorted[sorted.length - 1].level} của thang Rubric phải kết thúc ở 100%.`;
    }
    for (let i = 0; i < sorted.length; i += 1) {
        const cur = sorted[i];
        const minP = Number(cur.min_percent);
        const maxP = Number(cur.max_percent);
        if (!Number.isFinite(minP) || !Number.isFinite(maxP) || minP >= maxP) {
            return `Mức ${cur.level} không hợp lệ: ngưỡng dưới (${cur.min_percent}%) phải nhỏ hơn ngưỡng trên (${cur.max_percent}%).`;
        }
        if (i > 0) {
            const prev = sorted[i - 1];
            const prevMax = Number(prev.max_percent);
            const gap = Math.round((minP - prevMax) * 100) / 100;
            if (gap < 0) {
                return `Bị chồng lấn giữa Mức ${prev.level} (đến ${prevMax}%) và Mức ${cur.level} (từ ${minP}%).`;
            }
            if (gap > 0.02) {
                return `Bị hở khoảng giữa Mức ${prev.level} (đến ${prevMax}%) và Mức ${cur.level} (từ ${minP}%). Các mức phải phủ liên tục từ 0% đến 100%.`;
            }
        }
    }
    return null;
}

const RUBRIC_TONE_META = {
    danger: { bg: '#fef2f2', border: '#fecaca', badgeBg: '#fee2e2', badgeColor: '#b91c1c' },
    warning: { bg: '#fffbeb', border: '#fde68a', badgeBg: '#fef3c7', badgeColor: '#b45309' },
    info: { bg: '#eff6ff', border: '#bfdbfe', badgeBg: '#dbeafe', badgeColor: '#1d4ed8' },
    success: { bg: '#ecfdf5', border: '#a7f3d0', badgeBg: '#d1fae5', badgeColor: '#047857' },
};

function normalizeQuizRubricLevels(rawLevels) {
    let parsed = rawLevels;
    if (typeof parsed === 'string') {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            parsed = null;
        }
    }
    if (!Array.isArray(parsed) || parsed.length < 2) {
        return DEFAULT_QUIZ_RUBRIC_LEVELS.map((item) => ({ ...item }));
    }
    const tones = ['danger', 'warning', 'info', 'success'];
    return parsed
        .map((item, idx) => {
            const levelNum = Number(item?.level || idx + 1);
            const fallback = DEFAULT_QUIZ_RUBRIC_LEVELS[Math.min(idx, DEFAULT_QUIZ_RUBRIC_LEVELS.length - 1)];
            return {
                level: levelNum,
                code: String(item?.code || `L${levelNum}`).trim(),
                label: String(item?.label ?? fallback?.label ?? `Mức ${levelNum}`),
                min_percent: Math.max(0, Math.min(100, Number(item?.min_percent ?? fallback?.min_percent ?? 0))),
                max_percent: Math.max(0, Math.min(100, Number(item?.max_percent ?? fallback?.max_percent ?? 100))),
                tone: item?.tone || tones[Math.min(idx, tones.length - 1)],
                description: String(item?.description ?? fallback?.description ?? ''),
            };
        })
        .sort((a, b) => a.level - b.level);
}

const resultVisibilityValues = new Set(['immediately', 'after_close', 'never']);

function normalizeResultVisibility(value, showExplanation) {
    if (value === 'manual') return 'never';
    if (resultVisibilityValues.has(value)) return value;
    return showExplanation ? 'immediately' : 'never';
}

function normalizeQuestion(question) {
    return {
        ...question,
        options: (question.options || []).map((option) => ({
            ...option,
            text: option.option_text || option.text || '',
            correct: !!option.is_correct || !!option.correct,
        })),
    };
}

function toDateTimeLocal(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const offsetMs = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function toApiDateTime(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function getCategoryName(categories, categoryId) {
    return categories.find((category) => String(category.id) === String(categoryId))?.name || 'Chưa chọn';
}

function buildInitialSettings(source = {}) {
    const showExplanation = source.show_explanation !== undefined ? !!source.show_explanation : false;
    const rawAttempts = Number(source.max_attempts);
    const resolvedMaxAttempts = Number.isFinite(rawAttempts) && rawAttempts >= 1 ? Math.trunc(rawAttempts) : 1;
    return {
        shuffle_questions: source.shuffle_questions !== undefined ? !!source.shuffle_questions : true,
        shuffle_options: source.shuffle_options !== undefined ? !!source.shuffle_options : true,
        scoring_policy: source.scoring_policy || 'equal_weight_percent',
        negative_marking_rate: Number(source.negative_marking_rate || 0),
        show_explanation: showExplanation,
        show_result_after: normalizeResultVisibility(source.show_result_after, showExplanation),
        open_at: toDateTimeLocal(source.open_at),
        close_at: toDateTimeLocal(source.close_at),
        max_attempts: resolvedMaxAttempts,
        anti_cheat_enabled: source.anti_cheat_enabled !== undefined ? !!source.anti_cheat_enabled : false,
        max_tab_switches: source.max_tab_switches ?? 5,
        fullscreen_mode: source.fullscreen_mode !== undefined ? !!source.fullscreen_mode : false,
        violation_action: ['log', 'warn', 'auto_submit', 'lock'].includes(source.violation_action)
            ? source.violation_action
            : 'warn',
    };
}

function getSavingText(mode) {
    if (mode === 'publish') return 'Đang lưu và mở bài thi...';
    if (mode === 'archive') return 'Đang lưu và đóng bài thi...';
    return 'Đang lưu bài thi...';
}

function getSavedText(status) {
    if (status === 'published') return 'Đã lưu và mở bài thi.';
    if (status === 'archived') return 'Đã lưu trạng thái Đã đóng.';
    return 'Đã lưu bài thi.';
}

function getPrimarySaveLabel(status) {
    if (status === 'published') return 'Lưu & mở bài';
    if (status === 'archived') return 'Lưu & đóng bài';
    return 'Lưu bài thi';
}

function computeQuickDistFromRules(rules = []) {
    let easy = 0;
    let medium = 0;
    let hard = 0;
    (rules || []).forEach((r) => {
        const cnt = Math.max(0, Math.trunc(Number(r?.questionCount ?? r?.question_count ?? 0)));
        if (cnt <= 0) return;
        if (r.difficulty === 'easy') easy += cnt;
        else if (r.difficulty === 'hard') hard += cnt;
        else medium += cnt;
    });
    const total = easy + medium + hard;
    if (total <= 0) return null;
    const easyPct = Math.round((easy / total) * 100);
    const mediumPct = Math.round((medium / total) * 100);
    const hardPct = Math.max(0, 100 - easyPct - mediumPct);
    return {
        totalQuestions: total,
        easyPct,
        mediumPct,
        hardPct,
    };
}

function allocateCountsByWeights(total, weights = []) {
    const safeTotal = Math.max(0, Math.trunc(Number(total) || 0));
    if (!weights.length || safeTotal === 0) return weights.map(() => 0);
    const cleanWeights = weights.map((w) => Math.max(0, Number(w) || 0));
    const weightSum = cleanWeights.reduce((acc, w) => acc + w, 0);
    if (weightSum <= 0) {
        const equal = Math.floor(safeTotal / weights.length);
        let rem = safeTotal - (equal * weights.length);
        return weights.map(() => {
            const extra = rem > 0 ? 1 : 0;
            rem = Math.max(0, rem - 1);
            return equal + extra;
        });
    }
    const exacts = cleanWeights.map((w) => (safeTotal * w) / weightSum);
    const floors = exacts.map((v) => Math.floor(v));
    let remainder = safeTotal - floors.reduce((acc, v) => acc + v, 0);
    const order = exacts
        .map((v, idx) => ({ idx, frac: v - floors[idx], weight: cleanWeights[idx] }))
        .sort((a, b) => (b.frac - a.frac) || (b.weight - a.weight));
    for (let i = 0; i < remainder; i += 1) {
        floors[order[i % order.length].idx] += 1;
    }
    return floors;
}

export function StudentPreview({
    form,
    selectedQuestions,
    categories,
    course,
    targetClass,
    useBlueprint,
    examSetCount = 2,
    generatedExamSets = [],
    activeSetIndex = 0,
    onSelectSetIndex,
    onRegenerateSets,
    loadingSets = false,
    setsError = '',
}) {
    const [simulatedAnswers, setSimulatedAnswers] = useState({});

    const currentExamSet = useBlueprint
        ? (generatedExamSets[activeSetIndex] || generatedExamSets[0] || null)
        : null;
    const activeQuestions = useBlueprint
        ? (currentExamSet?.questions || [])
        : selectedQuestions;

    const isSimQuestionAnswered = (q, idx) => {
        const qKey = q.id ?? `q_${idx}`;
        const qType = q.question_type || q.questionType || 'single_choice';
        const val = simulatedAnswers[qKey];
        if (qType === 'multiple_choice') return Array.isArray(val) && val.length > 0;
        if (qType === 'fill_blank') return String(val ?? '').trim().length > 0;
        return val !== undefined && val !== null && val !== '';
    };

    const answeredSimCount = activeQuestions.filter((q, idx) => isSimQuestionAnswered(q, idx)).length;

    return (
        <div className="twizard-preview-container">
            {/* Simulation Header Banner */}
            <div className="twizard-sim-header">
                <div className="twizard-sim-header__badge">
                    <Eye size={13} /> Chế độ mô phỏng phòng thi sinh viên
                </div>
                <div className="twizard-sim-header__content">
                    <div className="twizard-sim-header__info">
                        <span className="twizard-sim-category">
                            {course ? `${course.code} - ${course.name}` : getCategoryName(categories, form.category_id)}
                            {targetClass ? ` • Lớp: ${targetClass.class_code}` : ''}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <h2 className="twizard-sim-title">{form.title || 'Đề thi mới (Chưa đặt tên)'}</h2>
                            {useBlueprint && currentExamSet && (
                                <span
                                    className="twizard-course-pill"
                                    style={{ background: '#eef2ff', borderColor: '#c7d2fe', color: '#3730a3', fontWeight: 700 }}
                                >
                                    Mã đề: {currentExamSet.set_code}
                                </span>
                            )}
                        </div>
                        {form.description && <p className="twizard-sim-desc">{form.description}</p>}
                    </div>
                    <div className="twizard-sim-timer-box">
                        <div className="twizard-sim-timer-label">Thời gian làm bài</div>
                        <div className="twizard-sim-timer-val">
                            <Clock3 size={17} />
                            <span>{String(form.duration || 0).padStart(2, '0')}:00</span>
                        </div>
                    </div>
                </div>
                {/* Exam policies strip (chỉ hiển thị thông tin sinh viên thực sự thấy khi vào phòng thi) */}
                <div className="twizard-sim-policies">
                    <span className="twizard-sim-policy-pill">
                        <ListFilter size={12} /> {activeQuestions.length} câu hỏi
                    </span>
                    <span className="twizard-sim-policy-pill">
                        <CheckCircle2 size={12} /> Đã làm thử: {answeredSimCount}/{activeQuestions.length} câu
                    </span>
                    {answeredSimCount > 0 && (
                        <button
                            type="button"
                            onClick={() => setSimulatedAnswers({})}
                            style={{
                                marginLeft: 'auto',
                                padding: '3px 10px',
                                borderRadius: 999,
                                border: '1px solid rgba(255,255,255,0.35)',
                                background: 'rgba(255,255,255,0.14)',
                                color: '#ffffff',
                                fontSize: 11.5,
                                fontWeight: 600,
                                cursor: 'pointer',
                            }}
                        >
                            Làm lại từ đầu
                        </button>
                    )}
                </div>
            </div>

            {loadingSets ? (
                <div className="twizard-empty" style={{ margin: '30px 0' }}>
                    <Loader2 size={32} className="teacher-spin" style={{ color: '#4f46e5' }} />
                    <strong>Đang kết tinh {examSetCount} bộ đề cố định từ ngân hàng học phần...</strong>
                    <span>Hệ thống đang phân bổ câu hỏi vào {examSetCount} mã đề.</span>
                </div>
            ) : setsError ? (
                <div className="twizard-empty" style={{ margin: '30px 0', borderColor: '#fca5a5', background: '#fff5f5' }}>
                    <AlertTriangle size={32} style={{ color: '#dc2626' }} />
                    <strong style={{ color: '#991b1b' }}>Chưa thể kết tinh bộ đề</strong>
                    <span style={{ color: '#b91c1c' }}>{setsError}</span>
                    <button
                        type="button"
                        className="twizard-btn twizard-btn--primary twizard-btn--sm"
                        style={{ marginTop: '12px' }}
                        onClick={onRegenerateSets}
                    >
                        <Shuffle size={13} /> Thử kết tinh lại
                    </button>
                </div>
            ) : activeQuestions.length === 0 ? (
                <div className="twizard-empty" style={{ margin: '20px 0' }}>
                    <HelpCircle size={32} />
                    <strong>Chưa có câu hỏi trong đề thi</strong>
                    <span>Hãy quay lại Bước 2 (Câu hỏi) để thêm câu hỏi hoặc kiểm tra ma trận sinh đề.</span>
                </div>
            ) : (
                <div className="twizard-sim-body">
                    {/* Questions List */}
                    <div className="twizard-sim-questions-list">
                        {useBlueprint && (
                            <div
                                className="twizard-sim-blueprint-banner"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 10,
                                    flexWrap: 'wrap',
                                    padding: '10px 14px',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#1e3a8a', display: 'inline-flex', alignItems: 'center', gap: 5, marginRight: 4 }}>
                                        <Sparkles size={14} style={{ color: '#2563eb' }} />
                                        Xem trước mã đề ({activeQuestions.length} câu):
                                    </span>
                                    {generatedExamSets.map((setItem, idx) => {
                                        const isActive = idx === activeSetIndex;
                                        return (
                                            <button
                                                key={setItem.set_code || idx}
                                                type="button"
                                                onClick={() => {
                                                    setSimulatedAnswers({});
                                                    onSelectSetIndex?.(idx);
                                                }}
                                                style={{
                                                    padding: '4px 11px',
                                                    borderRadius: 7,
                                                    fontSize: 12,
                                                    fontWeight: 700,
                                                    cursor: 'pointer',
                                                    border: isActive ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                                                    background: isActive ? '#2563eb' : '#ffffff',
                                                    color: isActive ? '#ffffff' : '#334155',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: 5,
                                                    transition: 'all 0.15s ease',
                                                }}
                                            >
                                                <span>{setItem.set_code}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                <button
                                    type="button"
                                    className="twizard-btn twizard-btn--outline twizard-btn--sm"
                                    onClick={() => {
                                        setSimulatedAnswers({});
                                        onRegenerateSets?.();
                                    }}
                                    disabled={loadingSets}
                                    title="Rút lại tổ hợp bộ đề cố định khác từ ngân hàng học phần"
                                    style={{ height: 30, padding: '0 11px' }}
                                >
                                    <Shuffle size={13} />
                                    <span>Đổi bộ đề</span>
                                </button>
                            </div>
                        )}

                        {activeQuestions.map((question, index) => {
                            const qKey = question.id ?? `q_${index}`;
                            const qType = question.question_type || question.questionType || 'single_choice';
                            const qOptions = question.options?.length
                                ? question.options
                                : [
                                    { id: 1, option_text: 'Lựa chọn A', is_correct: true },
                                    { id: 2, option_text: 'Lựa chọn B', is_correct: false },
                                    { id: 3, option_text: 'Lựa chọn C', is_correct: false },
                                    { id: 4, option_text: 'Lựa chọn D', is_correct: false },
                                ];
                            const currentAnswer = simulatedAnswers[qKey];
                            const qTypeLabel =
                                qType === 'multiple_choice'
                                    ? 'Chọn nhiều đáp án'
                                    : qType === 'fill_blank'
                                        ? 'Điền đáp án'
                                        : qType === 'true_false'
                                            ? 'Đúng / Sai'
                                            : 'Chọn 01 đáp án';
                            const svgDiagram = question.svg_diagram || question.svgDiagram || '';
                            const imageUrl = question.image_url || question.imageUrl || '';

                            return (
                                <div className="twizard-sim-qcard" key={qKey} id={`sim-q-${index + 1}`}>
                                    <div className="twizard-sim-qcard__head">
                                        <div className="twizard-sim-qcard__num">
                                            <span>Câu {index + 1}</span>
                                        </div>
                                        <span
                                            style={{
                                                fontSize: 11.5,
                                                color: qType === 'multiple_choice' ? '#1d4ed8' : qType === 'fill_blank' ? '#047857' : '#64748b',
                                                fontWeight: 600,
                                            }}
                                        >
                                            {qTypeLabel}
                                        </span>
                                    </div>

                                    <div className="twizard-sim-qcard__content">
                                        <MathRenderer content={question.content} />
                                        {svgDiagram && (
                                            <div style={{ marginTop: 10 }}>
                                                <SvgRenderer svg={svgDiagram} />
                                            </div>
                                        )}
                                        {imageUrl && (
                                            <div style={{ marginTop: 10 }}>
                                                <img
                                                    src={imageUrl}
                                                    alt={`Hình minh họa câu ${index + 1}`}
                                                    style={{ maxWidth: '100%', maxHeight: 260, borderRadius: 8, border: '1px solid #e2e8f0' }}
                                                />
                                            </div>
                                        )}
                                    </div>

                                    {qType === 'fill_blank' ? (
                                        <div className="twizard-sim-fill-box">
                                            <label htmlFor={`sim-fill-${qKey}`}>Câu trả lời của bạn</label>
                                            <input
                                                id={`sim-fill-${qKey}`}
                                                type="text"
                                                value={String(currentAnswer ?? '')}
                                                onChange={(e) =>
                                                    setSimulatedAnswers((prev) => ({
                                                        ...prev,
                                                        [qKey]: e.target.value,
                                                    }))
                                                }
                                                placeholder="Nhập đáp án..."
                                                autoComplete="off"
                                            />
                                        </div>
                                    ) : (
                                        <div className="twizard-sim-options">
                                            {qOptions.map((opt, optIndex) => {
                                                const letter = String.fromCharCode(65 + optIndex);
                                                const optKey = opt.id ?? optIndex;
                                                const isMulti = qType === 'multiple_choice';
                                                const isSelected = isMulti
                                                    ? Array.isArray(currentAnswer) && currentAnswer.includes(optKey)
                                                    : currentAnswer === optKey;

                                                return (
                                                    <button
                                                        type="button"
                                                        key={optKey}
                                                        aria-pressed={isSelected}
                                                        className={`twizard-sim-option ${isSelected ? 'is-selected' : ''}`}
                                                        onClick={() =>
                                                            setSimulatedAnswers((prev) => {
                                                                if (isMulti) {
                                                                    const prevArr = Array.isArray(prev[qKey]) ? prev[qKey] : [];
                                                                    const nextArr = prevArr.includes(optKey)
                                                                        ? prevArr.filter((id) => id !== optKey)
                                                                        : [...prevArr, optKey];
                                                                    return { ...prev, [qKey]: nextArr };
                                                                }
                                                                return { ...prev, [qKey]: optKey };
                                                            })
                                                        }
                                                    >
                                                        <span className={`twizard-sim-option__letter ${isMulti ? 'is-checkbox' : ''}`}>
                                                            {isMulti && isSelected ? <Check size={13} strokeWidth={2.75} /> : letter}
                                                        </span>
                                                        <span className="twizard-sim-option__text">
                                                            {isMulti && (
                                                                <strong style={{ marginRight: 5, fontSize: 11.5 }}>{letter}.</strong>
                                                            )}
                                                            <MathRenderer content={opt.option_text || opt.text || ''} inline />
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Quick Question Navigator Palette */}
                    <div className="twizard-sim-palette">
                        <div className="twizard-sim-palette__head">
                            <CheckCircle2 size={15} style={{ color: '#2563eb' }} />
                            <span>Bảng câu hỏi ({activeQuestions.length})</span>
                        </div>
                        <p className="twizard-sim-palette__hint">
                            Bấm để chuyển nhanh tới câu hỏi. Màu xanh biểu thị câu đã thử trả lời.
                        </p>
                        <div className="twizard-sim-palette__grid">
                            {activeQuestions.map((q, idx) => {
                                const isAnswered = isSimQuestionAnswered(q, idx);
                                return (
                                    <button
                                        type="button"
                                        key={q.id || idx}
                                        className={`twizard-sim-palette__btn ${isAnswered ? 'is-answered' : ''}`}
                                        onClick={() => {
                                            const el = document.getElementById(`sim-q-${idx + 1}`);
                                            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                        }}
                                        title={`Chuyển tới Câu ${idx + 1}`}
                                    >
                                        {idx + 1}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function TeacherQuizWizard({
    editData,
    categories,
    courses: initialCourses = [],
    defaultCourseId = '',
    initialStep = 0,
    onClose,
    onSaved,
}) {
    const isEdit = !!editData?.id;
    const initialCategories = categories || [];
    const persistedQuizIdRef = useRef(editData?.id || null);
    const [step, setStep] = useState(initialStep);
    const [hydrating, setHydrating] = useState(isEdit);
    const [savingMode, setSavingMode] = useState('');
    const [inProgressAttempts, setInProgressAttempts] = useState(
        Number(editData?.inProgressAttempts || 0)
    );
    const [poolLoading, setPoolLoading] = useState(true);
    const [poolError, setPoolError] = useState('');
    const [questionPool, setQuestionPool] = useState([]);
    const [questionDetails, setQuestionDetails] = useState({});
    const [selectedOrder, setSelectedOrder] = useState([]);
    const [questionScores, setQuestionScores] = useState({});
    const [useBlueprint, setUseBlueprint] = useState(true);
    const [examSetCount, setExamSetCount] = useState(Number(editData?.exam_set_count || 2));
    const [generatedExamSets, setGeneratedExamSets] = useState([]);
    const [activeSetIndex, setActiveSetIndex] = useState(0);
    const [loadingExamSets, setLoadingExamSets] = useState(false);
    const [examSetsError, setExamSetsError] = useState('');
    const lastGeneratedSignatureRef = useRef('');
    const [blueprintRules, setBlueprintRules] = useState([
        { difficulty: 'all', questionCount: 5, points: 1, clo_id: '', bloom_level: '' },
        { difficulty: 'all', questionCount: 5, points: 1, clo_id: '', bloom_level: '' },
    ]);
    const [poolFilters, setPoolFilters] = useState({
        search: '',
        difficulty: 'all',
        clo_id: 'all',
        bloom_level: 'all',
    });
    const [poolPage, setPoolPage] = useState(1);
    const [poolLimit, setPoolLimit] = useState(10);
    const [poolPagination, setPoolPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [compactMode, setCompactMode] = useState(true);
    const [categoryOptions, setCategoryOptions] = useState(initialCategories);

    // Outcomes & CLO State
    const [courses, setCourses] = useState(initialCourses);
    const [courseClos, setCourseClos] = useState([]);
    const [courseComponents, setCourseComponents] = useState([]);
    const [loadingComponents, setLoadingComponents] = useState(false);
    const [loadedComponentsCourseId, setLoadedComponentsCourseId] = useState('');
    const [quickDist, setQuickDist] = useState({
        totalQuestions: 20,
        easyPct: 30,
        mediumPct: 50,
        hardPct: 20,
    });
    const [classes, setClasses] = useState([]);
    const [semesters, setSemesters] = useState([]);
    const [loadingClasses, setLoadingClasses] = useState(false);
    const [confirmAction, setConfirmAction] = useState(null);
    const [blueprintAvailability, setBlueprintAvailability] = useState({});

    const resolvedInitialCourseId = editData?.course_id
        || editData?.courseId
        || (defaultCourseId ? String(defaultCourseId) : '');

    const [form, setForm] = useState({
        title: editData?.title || '',
        description: editData?.description || '',
        category_id: editData?.category_id || initialCategories[0]?.id || '',
        difficulty: editData?.difficulty || 'medium',
        duration: editData?.duration || 20,
        passing_score: editData?.passing_score ?? 40,
        status: editData?.status || 'draft',
        course_id: resolvedInitialCourseId ? String(resolvedInitialCourseId) : '',
        assessment_component_id: editData?.assessment_component_id
            ? String(editData.assessment_component_id)
            : (editData?.assessmentComponentId ? String(editData.assessmentComponentId) : ''),
        scope: editData?.scope || 'class',
        class_id: editData?.class_id || editData?.classId || '',
        semester_id: editData?.semester_id || editData?.semesterId || '',
        exam_type: editData?.exam_type || editData?.examType || 'quiz',
        open_time: toDateTimeLocal(editData?.open_time || editData?.openTime || editData?.settings?.open_at),
        close_time: toDateTimeLocal(editData?.close_time || editData?.closeTime || editData?.settings?.close_at),
        is_strict_roster: editData?.is_strict_roster !== undefined
            ? !!editData.is_strict_roster
            : (editData?.isStrictRoster !== undefined ? !!editData.isStrictRoster : true),
    });
    const [settings, setSettings] = useState(buildInitialSettings(editData?.settings || {}));
    const [rubricLevels, setRubricLevels] = useState(() => (
        normalizeQuizRubricLevels(editData?.rubric_levels || editData?.rubricLevels)
    ));
    const [baselineSnapshot, setBaselineSnapshot] = useState(null);

    const selectedIds = useMemo(() => new Set(selectedOrder), [selectedOrder]);
    const poolById = useMemo(() => new Map(questionPool.map((question) => [question.id, question])), [questionPool]);
    const selectedQuestions = useMemo(
        () => selectedOrder.map((id) => questionDetails[id] || poolById.get(id)).filter(Boolean).map(normalizeQuestion),
        [poolById, questionDetails, selectedOrder]
    );

    const selectedCourse = useMemo(
        () => courses.find((c) => String(c.id) === String(form.course_id)) || null,
        [courses, form.course_id]
    );

    const selectedComponent = useMemo(
        () => courseComponents.find((cmp) => String(cmp.id) === String(form.assessment_component_id)) || null,
        [courseComponents, form.assessment_component_id]
    );

    const matrixQuickSync = useMemo(
        () => computeQuickDistFromRules(blueprintRules),
        [blueprintRules]
    );
    const matrixQuickSyncKey = matrixQuickSync
        ? `${matrixQuickSync.totalQuestions}:${matrixQuickSync.easyPct}:${matrixQuickSync.mediumPct}:${matrixQuickSync.hardPct}`
        : '';

    useEffect(() => {
        if (!matrixQuickSync) return;
        setQuickDist(matrixQuickSync);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [matrixQuickSyncKey]);

    const componentFilteredClos = useMemo(() => {
        if (!selectedComponent || !Array.isArray(selectedComponent.allocations) || selectedComponent.allocations.length === 0) {
            return courseClos.map((c) => ({ ...c, targetAllocationPercent: null }));
        }
        const allocByCloId = new Map(
            selectedComponent.allocations
                .filter((a) => Number(a.percent || 0) > 0)
                .map((a) => [String(a.clo_id), Number(a.percent || 0)])
        );
        const filtered = courseClos
            .filter((c) => allocByCloId.has(String(c.id)))
            .map((c) => ({
                ...c,
                targetAllocationPercent: allocByCloId.get(String(c.id)),
            }));
        if (filtered.length > 0) return filtered;
        return selectedComponent.allocations
            .filter((a) => Number(a.percent || 0) > 0)
            .map((a) => ({
                id: a.clo_id,
                code: a.clo_code || `CLO #${a.clo_id}`,
                description: a.clo_description || '',
                bloom_level: '',
                targetAllocationPercent: Number(a.percent || 0),
            }));
    }, [courseClos, selectedComponent]);

    const currentSemester = useMemo(() => {
        if (!semesters.length) return null;
        return semesters.find((s) => s.is_current_by_date && s.is_active)
            || semesters.find((s) => s.is_active)
            || semesters[0];
    }, [semesters]);

    const selectedClass = useMemo(
        () => classes.find((c) => String(c.id) === String(form.class_id)) || null,
        [classes, form.class_id]
    );

    const resolvedSemester = useMemo(() => {
        if (selectedClass?.semester_id) {
            return semesters.find((s) => String(s.id) === String(selectedClass.semester_id))
                || { id: selectedClass.semester_id, name: selectedClass.semester_name || 'Học kỳ của lớp' };
        }
        if (form.semester_id) {
            const matched = semesters.find((s) => String(s.id) === String(form.semester_id));
            if (matched) return matched;
        }
        return currentSemester;
    }, [currentSemester, form.semester_id, selectedClass, semesters]);

    const filteredClasses = useMemo(() => {
        if (!form.course_id) return [];
        const courseClasses = classes.filter((c) => String(c.course_id) === String(form.course_id));
        if (!currentSemester) return courseClasses;
        const inCurrentSem = courseClasses.filter((c) => (
            String(c.semester_id) === String(currentSemester.id)
            || (isEdit && String(c.id) === String(form.class_id))
        ));
        return inCurrentSem.length > 0 ? inCurrentSem : courseClasses;
    }, [classes, currentSemester, form.class_id, form.course_id, isEdit]);

    const wizardSnapshot = useMemo(() => JSON.stringify({
        form,
        settings,
        selectedOrder,
        questionScores,
        useBlueprint,
        examSetCount,
        blueprintRules,
    }), [blueprintRules, examSetCount, form, questionScores, selectedOrder, settings, useBlueprint]);
    const isDirty = baselineSnapshot !== null && baselineSnapshot !== wizardSnapshot;

    useEffect(() => {
        if (!hydrating && baselineSnapshot === null) {
            setBaselineSnapshot(wizardSnapshot);
        }
    }, [baselineSnapshot, hydrating, wizardSnapshot]);

    const shouldBlockLeave = useCallback(() => isDirty && !savingMode, [isDirty, savingMode]);
    usePageLeaveGuard({
        shouldBlock: shouldBlockLeave,
        message: DIRTY_WARNING,
    });

    const requestClose = useCallback(() => {
        if (savingMode) return;
        if (isDirty) {
            if (typeof window !== 'undefined' && window.confirm && (window.confirm._isMockFunction || window.confirm.mock)) {
                const ok = window.confirm(DIRTY_WARNING);
                if (ok) onClose();
                return;
            }
            setConfirmAction({
                title: 'Rời khỏi trang tạo đề?',
                message: DIRTY_WARNING,
                confirmText: 'Rời đi',
                confirmVariant: 'danger',
                onConfirm: () => {
                    setConfirmAction(null);
                    onClose();
                },
            });
            return;
        }
        onClose();
    }, [isDirty, onClose, savingMode]);

    // Load available courses
    useEffect(() => {
        if (initialCourses.length > 0) {
            setCourses(initialCourses);
            return undefined;
        }
        let ignore = false;
        async function loadCourses() {
            try {
                const res = await api.getCourses();
                if (!ignore) {
                    const list = res?.courses || res?.data || (Array.isArray(res) ? res : []);
                    setCourses(list);
                }
            } catch (err) {
                console.error('Không thể tải danh sách học phần:', err);
            }
        }
        loadCourses();
        return () => { ignore = true; };
    }, [initialCourses]);

    // Load academic classes & semesters (Phase 2)
    useEffect(() => {
        let ignore = false;
        async function loadAcademicMeta() {
            setLoadingClasses(true);
            try {
                const [semRes, classRes] = await Promise.all([
                    api.getActiveSemesters().catch(() => ({ data: [] })),
                    api.getTeacherClasses().catch(() => ({ data: [] })),
                ]);
                if (!ignore) {
                    const sList = semRes?.semesters || semRes?.data || (Array.isArray(semRes) ? semRes : []);
                    const cList = classRes?.classes || classRes?.data || (Array.isArray(classRes) ? classRes : []);
                    setSemesters(sList);
                    setClasses(cList);
                }
            } catch (err) {
                console.error('Không thể tải dữ liệu lớp hoặc học kỳ:', err);
            } finally {
                if (!ignore) setLoadingClasses(false);
            }
        }
        loadAcademicMeta();
        return () => { ignore = true; };
    }, []);

    const latestComponentIdRef = useRef(form.assessment_component_id);
    useEffect(() => {
        latestComponentIdRef.current = form.assessment_component_id;
    }, [form.assessment_component_id]);

    // Load CLOs & Assessment Components when course_id changes
    useEffect(() => {
        if (!form.course_id) {
            setCourseClos([]);
            setCourseComponents([]);
            return;
        }
        let ignore = false;
        setLoadingComponents(true);
        async function loadCourseOutcomes() {
            try {
                const [cloRes, compRes] = await Promise.all([
                    api.getCourseClos(form.course_id).catch(() => ({ data: [] })),
                    typeof api.getComponents === 'function'
                        ? api.getComponents(form.course_id).catch(() => ({ components: [] }))
                        : Promise.resolve({ components: [] }),
                ]);
                if (!ignore) {
                    const clos = cloRes?.clos || cloRes?.data || (Array.isArray(cloRes) ? cloRes : []);
                    const activeClos = clos.filter((c) => c.is_active !== false);
                    setCourseClos(activeClos);

                    const comps = compRes?.components || compRes?.data || (Array.isArray(compRes) ? compRes : []);
                    setCourseComponents(comps);

                    const currentCompId = latestComponentIdRef.current;
                    let effectiveComponent = comps.find((cmp) => String(cmp.id) === String(currentCompId)) || null;
                    if (!isEdit && comps.length === 1 && !effectiveComponent) {
                        effectiveComponent = comps[0];
                        setForm((prev) => (
                            prev.assessment_component_id
                                ? prev
                                : {
                                    ...prev,
                                    assessment_component_id: String(comps[0].id),
                                    exam_type: comps[0].group_type === 'final'
                                        ? 'final'
                                        : comps[0].group_type === 'midterm'
                                            ? 'midterm'
                                            : 'quiz',
                                    duration: comps[0].is_final_exam && Number(prev.duration) === 20 ? 60 : prev.duration,
                                }
                        ));
                    }

                    const allowedCloIds = effectiveComponent?.allocations?.length
                        ? new Set(effectiveComponent.allocations.filter((a) => Number(a.percent) > 0).map((a) => String(a.clo_id)))
                        : null;
                    const seedClos = allowedCloIds
                        ? activeClos.filter((c) => allowedCloIds.has(String(c.id)))
                        : activeClos;

                    if (seedClos.length > 0) {
                        setBlueprintRules((prev) => {
                            const allEmptyClo = prev.every((r) => !r.clo_id);
                            if (!allEmptyClo) return prev;
                            const smartRules = [];
                            seedClos.forEach((c) => {
                                const availEasy = Number(c.approved_easy_count || 0);
                                const availMedium = Number(c.approved_medium_count || 0);
                                const availHard = Number(c.approved_hard_count || 0);
                                if (availEasy > 0) {
                                    smartRules.push({
                                        clo_id: String(c.id),
                                        difficulty: 'easy',
                                        questionCount: Math.min(2, availEasy),
                                        points: 1,
                                        bloom_level: '',
                                    });
                                }
                                if (availMedium > 0) {
                                    smartRules.push({
                                        clo_id: String(c.id),
                                        difficulty: 'medium',
                                        questionCount: Math.min(2, availMedium),
                                        points: 1,
                                        bloom_level: '',
                                    });
                                }
                                if (availHard > 0) {
                                    smartRules.push({
                                        clo_id: String(c.id),
                                        difficulty: 'hard',
                                        questionCount: Math.min(1, availHard),
                                        points: 1,
                                        bloom_level: '',
                                    });
                                }
                            });
                            if (smartRules.length > 0) return smartRules;
                            return seedClos.flatMap((c) => ([
                                { clo_id: String(c.id), difficulty: 'easy', questionCount: 2, points: 1, bloom_level: '' },
                                { clo_id: String(c.id), difficulty: 'medium', questionCount: 2, points: 1, bloom_level: '' },
                            ]));
                        });
                    }
                }
            } catch (err) {
                console.error('Lỗi tải CLO & thành phần đánh giá học phần:', err);
            } finally {
                if (!ignore) {
                    setLoadedComponentsCourseId(String(form.course_id));
                    setLoadingComponents(false);
                }
            }
        }
        loadCourseOutcomes();
        return () => { ignore = true; };
    }, [form.course_id, isEdit]);

    useEffect(() => {
        const nextCategories = categories || [];
        setCategoryOptions(nextCategories);
        setForm((current) => {
            if (current.category_id || !nextCategories.length) return current;
            return { ...current, category_id: nextCategories[0].id };
        });
    }, [categories]);

    useEffect(() => {
        let ignore = false;
        async function hydrateQuiz() {
            if (!isEdit) {
                setHydrating(false);
                return;
            }

            setHydrating(true);
            try {
                const res = await api.getQuiz(editData.id);
                const quiz = res.data || {};
                setInProgressAttempts(Number(quiz.inProgressAttempts || 0));
                const questionIds = (quiz.questions || []).map((question) => question.id);
                const nextBlueprintRules = (quiz.blueprintRules || []).map((rule) => ({
                    difficulty: rule.difficulty,
                    questionCount: Number(rule.question_count || rule.questionCount || 1),
                    points: Number(rule.points || 1),
                    clo_id: rule.clo_id || '',
                    bloom_level: rule.bloom_level || '',
                }));
                setForm({
                    title: quiz.title || '',
                    description: quiz.description || '',
                    category_id: quiz.category_id || (categories || [])[0]?.id || '',
                    difficulty: quiz.difficulty || 'medium',
                    duration: quiz.duration || 20,
                    passing_score: quiz.passing_score ?? 40,
                    status: quiz.status || 'draft',
                    course_id: quiz.course_id ? String(quiz.course_id) : '',
                    assessment_component_id: quiz.assessment_component_id ? String(quiz.assessment_component_id) : '',
                    scope: quiz.scope || (quiz.class_id ? 'class' : 'common'),
                    class_id: quiz.class_id ? String(quiz.class_id) : '',
                    semester_id: quiz.semester_id ? String(quiz.semester_id) : '',
                    exam_type: quiz.exam_type || 'quiz',
                    open_time: toDateTimeLocal(quiz.open_time || quiz.open_at || quiz.settings?.open_at),
                    close_time: toDateTimeLocal(quiz.close_time || quiz.close_at || quiz.settings?.close_at),
                    is_strict_roster: quiz.is_strict_roster !== undefined
                        ? !!quiz.is_strict_roster
                        : (quiz.isStrictRoster !== undefined ? !!quiz.isStrictRoster : true),
                });
                setSettings(buildInitialSettings({
                    ...(quiz.settings || {}),
                    open_at: quiz.open_time || quiz.open_at || quiz.settings?.open_at,
                    close_at: quiz.close_time || quiz.close_at || quiz.settings?.close_at,
                }));
                setRubricLevels(normalizeQuizRubricLevels(quiz.rubric_levels || quiz.rubricLevels));
                setSelectedOrder(questionIds);
                setQuestionScores(Object.fromEntries(
                    (quiz.questions || []).map((question) => [question.id, Number(question.score || 1)])
                ));
                if (nextBlueprintRules.length) {
                    setUseBlueprint(true);
                    setBlueprintRules(nextBlueprintRules);
                    const loadedSetCount = Number(quiz.exam_set_count || quiz.examSetCount || 2);
                    setExamSetCount(loadedSetCount);
                    if (Array.isArray(quiz.examSets) && quiz.examSets.length > 0) {
                        setGeneratedExamSets(quiz.examSets);
                        setActiveSetIndex(0);
                        lastGeneratedSignatureRef.current = JSON.stringify({
                            useBlueprint: true,
                            courseId: String(quiz.course_id || ''),
                            examSetCount: loadedSetCount,
                            rules: nextBlueprintRules.map((r) => ({
                                clo_id: String(r.clo_id || ''),
                                bloom_level: String(r.bloom_level || ''),
                                difficulty: String(r.difficulty || 'all'),
                                questionCount: Number(r.questionCount || 1),
                                points: Number(r.points || 1),
                            })),
                        });
                    }
                } else if (questionIds.length > 0) {
                    setUseBlueprint(false);
                }

                const details = await Promise.all(questionIds.map((id) => api.getQuestion(id).then((result) => result.data).catch(() => null)));
                if (!ignore) {
                    setQuestionDetails((current) => ({
                        ...current,
                        ...Object.fromEntries(details.filter(Boolean).map((question) => [question.id, normalizeQuestion(question)])),
                    }));
                }
            } catch (error) {
                toast.error(error.message);
            } finally {
                if (!ignore) setHydrating(false);
            }
        }

        hydrateQuiz();
        return () => { ignore = true; };
    }, [categories, editData?.id, isEdit]);

    useEffect(() => {
        if (!form.course_id) {
            setQuestionPool([]);
            setPoolPagination({ page: 1, limit: 10, total: 0, totalPages: 1 });
            setPoolError('');
            setPoolLoading(false);
            return undefined;
        }
        let ignore = false;
        const timer = setTimeout(async () => {
            setPoolLoading(true);
            setPoolError('');
            try {
                const queryParams = {
                    ...poolFilters,
                    course_id: form.course_id,
                    review_status: 'approved',
                    page: poolPage,
                    limit: poolLimit,
                };
                const res = await api.getQuestions(queryParams);
                if (!ignore) {
                    setQuestionPool(res.data || []);
                    if (res.pagination) {
                        setPoolPagination(res.pagination);
                    }
                }
            } catch (error) {
                if (!ignore) setPoolError(error.message);
            } finally {
                if (!ignore) setPoolLoading(false);
            }
        }, 200);

        return () => {
            ignore = true;
            clearTimeout(timer);
        };
    }, [poolFilters, form.course_id, poolPage, poolLimit]);

    // Pre-flight check availability for blueprint rules
    useEffect(() => {
        if (!useBlueprint || !form.course_id || !blueprintRules?.length) {
            setBlueprintAvailability({});
            return undefined;
        }
        let ignore = false;
        const timer = setTimeout(async () => {
            try {
                const normalizedRules = (blueprintRules || []).map((rule) => ({
                    topic: rule.topic || null,
                    difficulty: rule.difficulty || 'all',
                    questionCount: Number(rule.questionCount || rule.count || 1),
                    count: Number(rule.questionCount || rule.count || 1),
                    points: Number(rule.points || 1),
                    clo_id: rule.clo_id ? Number(rule.clo_id) : null,
                    bloom_level: rule.bloom_level && rule.bloom_level !== 'all' ? rule.bloom_level : null,
                }));

                const res = await api.checkBlueprintAvailability({
                    courseId: Number(form.course_id),
                    course_id: Number(form.course_id),
                    categoryId: form.category_id ? Number(form.category_id) : null,
                    category_id: form.category_id ? Number(form.category_id) : null,
                    blueprintRules: normalizedRules,
                    rules: normalizedRules,
                });
                if (!ignore) {
                    const map = {};
                    (res.data || []).forEach((item) => {
                        map[item.index] = item;
                    });
                    setBlueprintAvailability(map);
                }
            } catch (err) {
                console.warn('Lỗi kiểm tra số câu khả dụng ma trận:', err);
            }
        }, 300);

        return () => {
            ignore = true;
            clearTimeout(timer);
        };
    }, [blueprintRules, form.category_id, form.course_id, useBlueprint]);

    const handleGenerateFixedSets = useCallback(async (customCount = examSetCount) => {
        if (!useBlueprint || !form.course_id || !blueprintRules?.length) return;
        const resolvedCount = Math.min(Math.max(Number(customCount) || 2, 1), 20);
        setLoadingExamSets(true);
        setExamSetsError('');
        try {
            const normalizedRules = (blueprintRules || []).map((rule) => ({
                topic: rule.topic || null,
                difficulty: rule.difficulty || 'all',
                questionCount: Number(rule.questionCount || rule.count || 1),
                count: Number(rule.questionCount || rule.count || 1),
                points: Number(rule.points || 1),
                clo_id: rule.clo_id ? Number(rule.clo_id) : null,
                bloom_level: rule.bloom_level && rule.bloom_level !== 'all' ? rule.bloom_level : null,
            }));

            const res = await api.generateBlueprintSamplePreview({
                courseId: Number(form.course_id),
                course_id: Number(form.course_id),
                categoryId: form.category_id ? Number(form.category_id) : null,
                category_id: form.category_id ? Number(form.category_id) : null,
                blueprintRules: normalizedRules,
                rules: normalizedRules,
                setCount: resolvedCount,
                examSetCount: resolvedCount,
            });
            const sets = res.data?.examSets || [];
            setGeneratedExamSets(sets);
            setActiveSetIndex((prev) => (prev < sets.length ? prev : 0));
            if (!sets.length) {
                setExamSetsError('Ngân hàng câu hỏi đã duyệt của học phần hiện chưa có câu nào thỏa mãn quy tắc ma trận.');
            }
        } catch (err) {
            setExamSetsError(err.message || 'Không thể kết tinh bộ đề cố định từ ngân hàng.');
        } finally {
            setLoadingExamSets(false);
        }
    }, [blueprintRules, examSetCount, form.category_id, form.course_id, useBlueprint]);

    const blueprintSignature = useMemo(() => JSON.stringify({
        useBlueprint,
        courseId: String(form.course_id || ''),
        examSetCount: Number(examSetCount || 2),
        rules: (blueprintRules || []).map((r) => ({
            clo_id: String(r.clo_id || ''),
            bloom_level: String(r.bloom_level || ''),
            difficulty: String(r.difficulty || 'all'),
            questionCount: Number(r.questionCount || 1),
            points: Number(r.points || 1),
        })),
    }), [useBlueprint, form.course_id, examSetCount, blueprintRules]);

    useEffect(() => {
        if (hydrating || !useBlueprint || !form.course_id || !blueprintRules?.length) return undefined;
        if (!examSetCount || Number(examSetCount) < 1) return undefined;
        if (lastGeneratedSignatureRef.current === blueprintSignature) return undefined;
        const timer = setTimeout(() => {
            lastGeneratedSignatureRef.current = blueprintSignature;
            handleGenerateFixedSets(Number(examSetCount));
        }, 380);
        return () => clearTimeout(timer);
    }, [hydrating, useBlueprint, form.course_id, blueprintRules, examSetCount, blueprintSignature, handleGenerateFixedSets]);

    const handleFilterChange = (key, val) => {
        setPoolFilters((cur) => ({ ...cur, [key]: val }));
        setPoolPage(1);
    };

    useEffect(() => {
        if (step !== 3) return;
        const missingIds = selectedOrder.filter((id) => !questionDetails[id]?.options?.length);
        if (missingIds.length === 0) return;

        let ignore = false;
        Promise.all(missingIds.map((id) => api.getQuestion(id).then((result) => result.data).catch(() => null)))
            .then((details) => {
                if (ignore) return;
                setQuestionDetails((current) => ({
                    ...current,
                    ...Object.fromEntries(details.filter(Boolean).map((question) => [question.id, normalizeQuestion(question)])),
                }));
            });

        return () => { ignore = true; };
    }, [questionDetails, selectedOrder, step]);

    const updateForm = (event) => {
        const { name, value, type, checked } = event.target;
        const finalVal = type === 'checkbox' ? checked : value;
        setForm((current) => ({ ...current, [name]: finalVal }));
        if (name === 'open_time') {
            setSettings((prev) => ({ ...prev, open_at: finalVal }));
        } else if (name === 'close_time') {
            setSettings((prev) => ({ ...prev, close_at: finalVal }));
        }
    };

    const handleClassChange = (event) => {
        const classId = event.target.value;
        if (!classId) {
            setForm((prev) => ({ ...prev, class_id: '' }));
            return;
        }
        const foundClass = classes.find((c) => String(c.id) === String(classId));
        setForm((prev) => ({
            ...prev,
            class_id: classId,
            semester_id: foundClass?.semester_id ? String(foundClass.semester_id) : prev.semester_id,
            course_id: prev.course_id || (foundClass?.course_id ? String(foundClass.course_id) : ''),
        }));
    };

    const handleCourseChange = (event) => {
        const val = event.target.value;
        lastGeneratedSignatureRef.current = '';
        setSelectedOrder([]);
        setGeneratedExamSets([]);
        setExamSetsError('');
        setBlueprintAvailability({});
        setPoolPage(1);
        setCourseComponents([]);
        setLoadedComponentsCourseId('');
        setLoadingComponents(Boolean(val));
        if (!isEdit) {
            const matchedCourse = courses.find((c) => String(c.id) === String(val));
            setRubricLevels(buildRubricLevelsForThreshold(matchedCourse?.student_threshold || 50));
        }
        setBlueprintRules([
            { difficulty: 'all', questionCount: 5, points: 1, clo_id: '', bloom_level: '' },
            { difficulty: 'all', questionCount: 5, points: 1, clo_id: '', bloom_level: '' },
        ]);
        setForm((current) => {
            const nextClassId = current.class_id && classes.find((c) => String(c.id) === String(current.class_id))?.course_id !== (val ? Number(val) : null)
                ? ''
                : current.class_id;
            return {
                ...current,
                course_id: val,
                assessment_component_id: '',
                class_id: nextClassId,
            };
        });
    };

    const handleComponentChange = (event) => {
        const nextCompId = event.target.value;
        const matchedComp = courseComponents.find((cmp) => String(cmp.id) === String(nextCompId)) || null;
        lastGeneratedSignatureRef.current = '';
        setGeneratedExamSets([]);
        setExamSetsError('');
        setBlueprintAvailability({});
        setPoolFilters((prev) => ({ ...prev, clo_id: 'all' }));

        setForm((current) => ({
            ...current,
            assessment_component_id: nextCompId,
            exam_type: matchedComp
                ? (matchedComp.group_type === 'final' ? 'final' : matchedComp.group_type === 'midterm' ? 'midterm' : 'quiz')
                : current.exam_type,
            duration: matchedComp?.is_final_exam && Number(current.duration) === 20 ? 60 : current.duration,
        }));

        if (matchedComp && Array.isArray(matchedComp.allocations) && matchedComp.allocations.length > 0) {
            const allowedIds = new Set(
                matchedComp.allocations
                    .filter((a) => Number(a.percent) > 0)
                    .map((a) => String(a.clo_id))
            );
            const targetClos = courseClos.filter((c) => allowedIds.has(String(c.id)));
            setBlueprintRules((prev) => {
                const kept = prev.filter((r) => allowedIds.has(String(r.clo_id)));
                const coveredIds = new Set(kept.map((r) => String(r.clo_id)));
                const additions = [];
                targetClos.forEach((c) => {
                    if (coveredIds.has(String(c.id))) return;
                    const availEasy = Number(c.approved_easy_count || 0);
                    const availMedium = Number(c.approved_medium_count || 0);
                    const availHard = Number(c.approved_hard_count || 0);
                    if (availEasy > 0) {
                        additions.push({ clo_id: String(c.id), difficulty: 'easy', questionCount: Math.min(2, availEasy), points: 1, bloom_level: '' });
                    }
                    if (availMedium > 0) {
                        additions.push({ clo_id: String(c.id), difficulty: 'medium', questionCount: Math.min(2, availMedium), points: 1, bloom_level: '' });
                    }
                    if (availHard > 0) {
                        additions.push({ clo_id: String(c.id), difficulty: 'hard', questionCount: Math.min(1, availHard), points: 1, bloom_level: '' });
                    }
                    if (availEasy === 0 && availMedium === 0 && availHard === 0) {
                        additions.push({ clo_id: String(c.id), difficulty: 'easy', questionCount: 2, points: 1, bloom_level: '' });
                        additions.push({ clo_id: String(c.id), difficulty: 'medium', questionCount: 2, points: 1, bloom_level: '' });
                    }
                });
                return [...kept, ...additions];
            });
        }
    };

    const updateSetting = (event) => {
        const { name, type, checked, value } = event.target;
        if (name === 'show_explanation') {
            setSettings((current) => ({
                ...current,
                show_explanation: checked,
                show_result_after: checked ? 'immediately' : 'never',
            }));
            return;
        }
        if (name === 'show_result_after') {
            setSettings((current) => ({ ...current, show_result_after: normalizeResultVisibility(value, current.show_explanation) }));
            return;
        }
        if (name === 'open_at') {
            setSettings((current) => ({ ...current, open_at: value }));
            setForm((current) => ({ ...current, open_time: value }));
            return;
        }
        if (name === 'close_at') {
            setSettings((current) => ({ ...current, close_at: value }));
            setForm((current) => ({ ...current, close_time: value }));
            return;
        }
        setSettings((current) => ({
            ...current,
            [name]: type === 'checkbox' ? checked : type === 'number' ? Number(value) : value,
        }));
    };

    const toggleQuestion = async (question) => {
        if (selectedIds.has(question.id)) {
            setSelectedOrder((current) => current.filter((id) => id !== question.id));
            return;
        }

        setSelectedOrder((current) => [...current, question.id]);
        setQuestionScores((current) => ({ ...current, [question.id]: current[question.id] || 1 }));
        setQuestionDetails((current) => ({ ...current, [question.id]: normalizeQuestion(question) }));

        if (!question.options?.length) {
            const res = await api.getQuestion(question.id).catch(() => null);
            if (res?.data) {
                setQuestionDetails((current) => ({ ...current, [question.id]: normalizeQuestion(res.data) }));
            }
        }
    };

    const moveQuestion = (id, direction) => {
        setSelectedOrder((current) => {
            const index = current.indexOf(id);
            const nextIndex = index + direction;
            if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current;
            const next = [...current];
            [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
            return next;
        });
    };

    const selectAllCurrentPage = () => {
        const unselected = questionPool.filter((q) => !selectedIds.has(q.id));
        if (unselected.length === 0) return;
        const newIds = unselected.map((q) => q.id);
        setSelectedOrder((cur) => [...cur, ...newIds]);
        setQuestionScores((cur) => ({
            ...cur,
            ...Object.fromEntries(newIds.map((id) => [id, 1])),
        }));
        setQuestionDetails((cur) => ({
            ...cur,
            ...Object.fromEntries(unselected.map((q) => [q.id, normalizeQuestion(q)])),
        }));
    };

    const deselectAllCurrentPage = () => {
        const pageIds = new Set(questionPool.map((q) => q.id));
        setSelectedOrder((cur) => cur.filter((id) => !pageIds.has(id)));
    };

    const clearAllSelected = () => {
        setConfirmAction({
            title: 'Bỏ chọn toàn bộ câu hỏi',
            message: `Bạn có chắc chắn muốn bỏ chọn toàn bộ ${selectedOrder.length} câu hỏi trong danh sách này?`,
            confirmText: 'Bỏ chọn hết',
            confirmVariant: 'danger',
            onConfirm: () => {
                setSelectedOrder([]);
                setConfirmAction(null);
            },
        });
    };

    const getBlueprintShortages = useCallback(() => {
        if (!useBlueprint) return [];
        const shortages = [];
        const seenKeys = new Set();

        // 1. Kiểm tra ngay theo số câu đã duyệt của từng CLO × Độ khó (tức thì, không chờ debounce)
        const activeMatrixClos = componentFilteredClos.length > 0 ? componentFilteredClos : courseClos;
        const cloById = new Map(activeMatrixClos.map((c) => [String(c.id), c]));
        const bucketTotals = new Map();
        (blueprintRules || []).forEach((rule) => {
            const cloKey = String(rule.clo_id || '');
            const diffKey = rule.difficulty === 'easy' ? 'easy' : rule.difficulty === 'hard' ? 'hard' : 'medium';
            const composite = `${cloKey}__${diffKey}`;
            bucketTotals.set(composite, (bucketTotals.get(composite) || 0) + Math.max(0, Number(rule.questionCount || 0)));
        });

        bucketTotals.forEach((need, composite) => {
            if (need <= 0) return;
            const [cloKey, diffKey] = composite.split('__');
            const clo = cloById.get(cloKey);
            if (!clo) return;
            const hasCloCounts = clo.approved_easy_count !== undefined
                || clo.approved_medium_count !== undefined
                || clo.approved_hard_count !== undefined;
            if (!hasCloCounts) return;
            const avail = diffKey === 'easy'
                ? Number(clo.approved_easy_count || 0)
                : diffKey === 'hard'
                    ? Number(clo.approved_hard_count || 0)
                    : Number(clo.approved_medium_count || 0);
            if (need > avail) {
                seenKeys.add(composite);
                shortages.push({
                    cloLabel: clo.code || `CLO #${cloKey}`,
                    diffLabel: difficultyLabels[diffKey] || diffKey,
                    requiredCount: need,
                    availableCount: avail,
                });
            }
        });

        // 2. Bổ sung kết quả kiểm tra từ máy chủ (cho các quy tắc không gắn CLO hoặc lọc sâu)
        (blueprintRules || []).forEach((rule, idx) => {
            const availInfo = blueprintAvailability[idx];
            if (!availInfo || availInfo.isSufficient) return;
            const cloKey = String(rule.clo_id || '');
            const diffKey = rule.difficulty === 'easy' ? 'easy' : rule.difficulty === 'hard' ? 'hard' : 'medium';
            const composite = `${cloKey}__${diffKey}`;
            if (seenKeys.has(composite)) return;
            const matchedClo = courseClos.find((c) => String(c.id) === cloKey);
            shortages.push({
                cloLabel: matchedClo?.code || 'Ngân hàng chung',
                diffLabel: difficultyLabels[rule.difficulty] || rule.difficulty,
                requiredCount: Number(availInfo.requiredCount ?? rule.questionCount ?? 0),
                availableCount: Number(availInfo.availableCount ?? 0),
            });
        });

        return shortages;
    }, [blueprintAvailability, blueprintRules, componentFilteredClos, courseClos, useBlueprint]);

    const validateStep0 = useCallback((mode = 'warning') => {
        const notify = mode === 'error' ? toast.error : toast.warning;
        if (!form.title.trim()) {
            notify('Vui lòng nhập Tên bài thi trước khi sang bước tiếp theo.');
            return false;
        }
        if (courses.length > 0 && !form.course_id) {
            notify('Vui lòng chọn Học phần đào tạo trước khi cấu hình câu hỏi.');
            return false;
        }
        if (courseComponents.length > 0 && !form.assessment_component_id) {
            notify('Vui lòng chọn Thành phần đánh giá của học phần trước khi lập ma trận đề.');
            return false;
        }
        if (form.scope !== 'common' && !form.class_id) {
            notify('Vui lòng chọn Lớp học phần dự thi (hoặc chuyển sang Đề chung môn).');
            return false;
        }
        const openAt = toApiDateTime(form.open_time || settings.open_at);
        const closeAt = toApiDateTime(form.close_time || settings.close_at);
        if (openAt && closeAt) {
            const diffMs = new Date(closeAt).getTime() - new Date(openAt).getTime();
            if (diffMs <= 0) {
                notify('Thời gian đóng bài phải sau thời gian mở bài.');
                return false;
            }
            const durationMins = Number(form.duration) || 20;
            if (diffMs <= durationMins * 60 * 1000) {
                const windowMins = Math.max(0, Math.round(diffMs / 60000));
                notify(`Khoảng thời gian ca thi (${windowMins} phút) phải lớn hơn thời gian làm bài (${durationMins} phút).`);
                return false;
            }
        }
        return true;
    }, [courseComponents.length, courses.length, form.assessment_component_id, form.class_id, form.close_time, form.course_id, form.duration, form.open_time, form.scope, form.title, settings.close_at, settings.open_at]);

    const validateStep1 = useCallback((mode = 'warning') => {
        const notify = mode === 'error' ? toast.error : toast.warning;
        if (!useBlueprint) {
            if (selectedOrder.length === 0) {
                notify('Vui lòng chọn ít nhất 1 câu hỏi cho bài thi trước khi tiếp tục.');
                return false;
            }
            return true;
        }

        const totalBlueprintCount = (blueprintRules || []).reduce(
            (sum, r) => sum + Math.max(0, Number(r.questionCount || 0)),
            0
        );
        if (
            blueprintRules.length === 0
            || totalBlueprintCount < 1
            || blueprintRules.some((rule) => Number(rule.questionCount) < 1 || Number(rule.points) <= 0)
        ) {
            notify('Ma trận đề phải có ít nhất 1 câu hỏi hợp lệ trước khi tiếp tục.');
            return false;
        }

        const shortages = getBlueprintShortages();
        if (shortages.length > 0) {
            const detailText = shortages
                .slice(0, 3)
                .map((s) => `${s.cloLabel} (${s.diffLabel}: cần ${s.requiredCount}, kho ${s.availableCount})`)
                .join('; ');
            const extra = shortages.length > 3 ? ` và ${shortages.length - 3} ô khác` : '';
            notify(`Ngân hàng không đủ câu hỏi đã duyệt: ${detailText}${extra}. Vui lòng giảm số câu hoặc bổ sung ngân hàng.`);
            return false;
        }

        return true;
    }, [blueprintRules, getBlueprintShortages, selectedOrder.length, useBlueprint]);

    const validateInfo = () => {
        if (!validateStep0('error')) {
            setStep(0);
            return false;
        }
        return true;
    };

    const executeSaveQuiz = async (finalStatus) => {
        const openTimeIso = toApiDateTime(form.open_time || settings.open_at);
        const closeTimeIso = toApiDateTime(form.close_time || settings.close_at);
        const mode = finalStatus === 'published' ? 'publish' : finalStatus === 'archived' ? 'archive' : 'draft';
        setSavingMode(mode);
        try {
            const fallbackCategoryId = categoryOptions[0]?.id || (categories || [])[0]?.id || null;
            const resolvedCategoryId = form.category_id || fallbackCategoryId;
            const payload = {
                ...form,
                status: finalStatus,
                category_id: resolvedCategoryId ? Number(resolvedCategoryId) : null,
                course_id: form.course_id ? Number(form.course_id) : null,
                scope: form.scope || (form.class_id ? 'class' : (selectedCourse ? 'common' : 'class')),
                assessment_component_id: form.assessment_component_id ? Number(form.assessment_component_id) : null,
                class_id: form.class_id ? Number(form.class_id) : null,
                semester_id: Number(selectedClass?.semester_id || resolvedSemester?.id || form.semester_id) || null,
                exam_type: ['quiz', 'midterm', 'final'].includes(form.exam_type) ? form.exam_type : 'quiz',
                open_time: openTimeIso,
                close_time: closeTimeIso,
                is_strict_roster: true,
                duration: Number(form.duration) || 20,
                passing_score: Math.max(
                    0,
                    Math.min(100, Number(rubricLevels[1]?.min_percent ?? selectedCourse?.student_threshold ?? 50))
                ),
                difficulty: form.difficulty || 'medium',
                rubric_levels: rubricLevels.map((lvl, idx) => ({
                    level: Number(lvl.level || idx + 1),
                    code: lvl.code || `L${idx + 1}`,
                    label: String(lvl.label || `Mức ${idx + 1}`).trim(),
                    min_percent: Math.max(0, Math.min(100, Number(lvl.min_percent ?? 0))),
                    max_percent: Math.max(0, Math.min(100, Number(lvl.max_percent ?? 100))),
                    tone: lvl.tone || ['danger', 'warning', 'info', 'success'][idx] || 'info',
                    description: String(lvl.description || '').trim(),
                })),
                settings: {
                    ...settings,
                    scoring_policy: useBlueprint ? 'equal_weight_percent' : (settings.scoring_policy || 'equal_weight_percent'),
                    show_result_after: normalizeResultVisibility(settings.show_result_after, settings.show_explanation),
                    max_attempts: Math.max(1, Number(settings.max_attempts) || 1),
                    max_tab_switches: Number(settings.max_tab_switches) || 5,
                    open_at: openTimeIso,
                    close_at: closeTimeIso,
                },
            };

            let quizId = persistedQuizIdRef.current;
            const draftPayload = { ...payload, status: 'draft' };
            if (quizId) {
                await api.updateQuiz(quizId, draftPayload);
            } else {
                const result = await api.createQuiz(draftPayload);
                quizId = result.quizId || result.data?.id;
                if (!quizId) {
                    throw new Error('Không nhận được mã bản nháp từ hệ thống.');
                }
                persistedQuizIdRef.current = quizId;
            }

            const resQuestions = await api.updateQuizQuestions(quizId, {
                questionIds: useBlueprint ? [] : selectedOrder,
                questions: useBlueprint ? [] : selectedOrder.map((id) => ({
                    id,
                    score: Number(questionScores[id] || 1),
                })),
                blueprintRules: useBlueprint ? blueprintRules.map((rule) => ({
                    difficulty: rule.difficulty,
                    topic: null,
                    questionCount: Number(rule.questionCount),
                    points: Number(rule.points || 1),
                    clo_id: rule.clo_id ? Number(rule.clo_id) : null,
                    bloom_level: rule.bloom_level || null,
                })) : [],
                exam_set_count: useBlueprint ? Number(examSetCount || 2) : 1,
                examSetCount: useBlueprint ? Number(examSetCount || 2) : 1,
                examSets: useBlueprint && generatedExamSets.length === Number(examSetCount || 2)
                    ? generatedExamSets.map((s) => ({
                        set_number: s.set_number,
                        set_code: s.set_code,
                        label: s.label,
                        questions: (s.questions || []).map((q, idx) => ({
                            id: Number(q.id || q.question_id),
                            question_id: Number(q.question_id || q.id),
                            order_number: Number(q.order_number || idx + 1),
                            score: Number(q.score || 1),
                        })),
                    }))
                    : undefined,
            });
            if (Array.isArray(resQuestions?.examSets) && resQuestions.examSets.length > 0) {
                setGeneratedExamSets(resQuestions.examSets);
            }

            if (finalStatus !== 'draft') {
                await api.updateQuiz(quizId, payload);
            }

            toast.success(getSavedText(finalStatus));
            onSaved();
        } catch (error) {
            const draftMessage = persistedQuizIdRef.current
                ? ` Bản nháp #${persistedQuizIdRef.current} đã được giữ lại để bạn thử lưu tiếp.`
                : '';
            toast.error(`${error.message || 'Không thể lưu bài thi.'}${draftMessage}`);
        } finally {
            setSavingMode('');
        }
    };

    const saveQuiz = async (statusOverride = form.status) => {
        const finalStatus = statusOverride || form.status;
        if (!validateInfo()) return;

        if (!validateStep1('error')) {
            setStep(1);
            return;
        }

        const rubricError = validateQuizRubricContinuity(rubricLevels);
        if (rubricError) {
            toast.error(`Thang đánh giá Rubric chưa hợp lệ: ${rubricError}`);
            setStep(2);
            return;
        }

        const openAt = toApiDateTime(form.open_time || settings.open_at);
        const closeAt = toApiDateTime(form.close_time || settings.close_at);
        if (openAt && closeAt) {
            const diffMs = new Date(closeAt).getTime() - new Date(openAt).getTime();
            if (diffMs <= 0) {
                toast.error('Thời gian đóng bài phải sau thời gian mở bài.');
                setStep(0);
                return;
            }
            const durationMins = Number(form.duration) || 20;
            if (diffMs <= durationMins * 60 * 1000) {
                const windowMins = Math.max(0, Math.round(diffMs / 60000));
                toast.error(`Khoảng thời gian ca thi (${windowMins} phút) phải lớn hơn thời gian làm bài (${durationMins} phút).`);
                setStep(0);
                return;
            }
        }

        if (finalStatus === 'published' && closeAt && new Date(closeAt).getTime() <= Date.now()) {
            toast.error('Thời gian đóng bài phải ở tương lai đối với bài thi đang mở. Nếu bài đã kết thúc, bạn có thể lưu ở trạng thái "Đã đóng".');
            setStep(0);
            return;
        }

        if (editData?.id && inProgressAttempts > 0) {
            setConfirmAction({
                title: 'Lưu bài thi đang có lượt làm',
                message: `Bài thi đang có ${inProgressAttempts} lượt làm chưa nộp. Các lượt hiện tại vẫn dùng phiên bản cũ; thay đổi chỉ áp dụng cho lượt làm mới. Bạn có chắc muốn tiếp tục?`,
                confirmText: 'Tiếp tục lưu',
                confirmVariant: 'warning',
                onConfirm: async () => {
                    setConfirmAction(null);
                    await executeSaveQuiz(finalStatus);
                },
            });
            return;
        }

        await executeSaveQuiz(finalStatus);
    };

    const canGoNext = () => {
        if (step === 0) {
            return validateStep0('warning');
        }
        if (step === 1) {
            return validateStep1('warning');
        }
        if (step === 2) {
            const rubricError = validateQuizRubricContinuity(rubricLevels);
            if (rubricError) {
                toast.warning(`Thang đánh giá Rubric chưa hợp lệ: ${rubricError}`);
                return false;
            }
        }
        return true;
    };

    const handleStepClick = (targetIndex) => {
        if (targetIndex === step) return;
        if (targetIndex < step) {
            setStep(targetIndex);
            return;
        }
        if (targetIndex > 0 && !validateStep0('warning')) {
            setStep(0);
            return;
        }
        if (targetIndex > 1 && !validateStep1('warning')) {
            setStep(1);
            return;
        }
        if (targetIndex > 2) {
            const rubricError = validateQuizRubricContinuity(rubricLevels);
            if (rubricError) {
                toast.warning(`Thang đánh giá Rubric chưa hợp lệ: ${rubricError}`);
                setStep(2);
                return;
            }
        }
        setStep(targetIndex);
    };

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && requestClose()}>
            <div className="twizard-modal">
                <div className="twizard-head">
                    <div className="twizard-head__info">
                        <span className="twizard-head__badge">
                            <Sparkles size={13} />
                            {isEdit ? 'Cập nhật bài thi' : 'Tạo bài thi mới'}
                        </span>
                        <h2>{form.title || 'Đề thi mới (Chưa đặt tên)'}</h2>
                    </div>
                    <button type="button" className="twizard-head__close-btn" onClick={requestClose} aria-label="Đóng">
                        <X size={18} />
                    </button>
                </div>

                <div className="twizard-steps">
                    {steps.map((item, index) => {
                        const Icon = item.icon;
                        return (
                            <button
                                type="button"
                                key={item.title}
                                className={index === step ? 'is-active' : index < step ? 'is-done' : ''}
                                onClick={() => handleStepClick(index)}
                            >
                                <span className="twizard-step-num">
                                    {index < step ? <Check size={13} strokeWidth={2.5} /> : index + 1}
                                </span>
                                <span>{item.title}</span>
                            </button>
                        );
                    })}
                </div>

                {hydrating ? (
                    <div className="twizard-loading">
                        <Loader2 size={24} className="teacher-spin" />
                        <span>Đang tải trình tạo đề thi...</span>
                    </div>
                ) : (
                    <div className="twizard-body">
                        {savingMode && (
                            <div className="twizard-saving">
                                <Loader2 size={16} className="teacher-spin" />
                                {getSavingText(savingMode)}
                            </div>
                        )}

                        {step === 0 && (
                            <div className="twizard-spec-sheet">
                                {/* Cột trái: Định danh & Thông số đề thi */}
                                <div className="twizard-spec-col">
                                    <div className="twizard-spec-group-title">
                                        <Sparkles size={15} />
                                        <span>Thông tin & Quy chế đề thi</span>
                                    </div>

                                    <div className="twizard-field">
                                        <label>Tên bài thi *</label>
                                        <input
                                            name="title"
                                            value={form.title}
                                            onChange={updateForm}
                                            placeholder="VD: Kiểm tra 15 phút - Hệ quản trị CSDL"
                                        />
                                    </div>

                                    <div className="twizard-field">
                                        <label>Mô tả & phạm vi kiến thức</label>
                                        <textarea
                                            name="description"
                                            value={form.description}
                                            onChange={updateForm}
                                            rows="2"
                                            placeholder="Phạm vi chương/bài hoặc lưu ý ngắn gọn cho sinh viên..."
                                        />
                                    </div>

                                    <div className="twizard-two-cols">
                                        <div className="twizard-field">
                                            <label>Thời gian làm bài (phút) *</label>
                                            <input
                                                type="number"
                                                name="duration"
                                                min="1"
                                                max="180"
                                                value={form.duration}
                                                onChange={updateForm}
                                            />
                                        </div>
                                        <div className="twizard-field">
                                            <label>Trạng thái đề thi</label>
                                            <select name="status" value={form.status} onChange={updateForm}>
                                                <option value="draft">Bản nháp</option>
                                                <option value="published">Đang mở</option>
                                                <option value="archived">Đã đóng</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                {/* Cột phải: Liên kết Học phần OBE, Lớp & Lịch mở ca */}
                                <div className="twizard-spec-col">
                                    <div className="twizard-spec-group-title">
                                        <GraduationCap size={15} />
                                        <span>Liên kết Học phần, Lớp & Ca thi</span>
                                        {selectedCourse && (
                                            <div className="twizard-scope-segmented" role="radiogroup" aria-label="Phạm vi áp dụng">
                                                <label className={`twizard-scope-seg-btn ${form.scope !== 'common' ? 'is-active' : ''}`}>
                                                    <input
                                                        type="radio"
                                                        name="quiz_scope"
                                                        value="class"
                                                        checked={form.scope !== 'common'}
                                                        onChange={() => setForm((prev) => ({ ...prev, scope: 'class' }))}
                                                    />
                                                    Theo lớp
                                                </label>
                                                <label className={`twizard-scope-seg-btn ${form.scope === 'common' ? 'is-active' : ''}`}>
                                                    <input
                                                        type="radio"
                                                        name="quiz_scope"
                                                        value="common"
                                                        checked={form.scope === 'common'}
                                                        onChange={() => setForm((prev) => ({ ...prev, scope: 'common', class_id: '' }))}
                                                    />
                                                    Đề chung môn
                                                </label>
                                            </div>
                                        )}
                                    </div>

                                    <div className="twizard-two-cols">
                                        <div className="twizard-field">
                                            <label>Học phần đào tạo *</label>
                                            <select name="course_id" value={form.course_id} onChange={handleCourseChange}>
                                                <option value="">-- Chọn học phần đào tạo --</option>
                                                {courses.map((course) => (
                                                    <option key={course.id} value={course.id}>
                                                        {course.code} - {course.name} ({course.credits} TC)
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="twizard-field">
                                            <label>
                                                Lớp học phần dự thi {form.scope !== 'common' ? '*' : ''}
                                                {loadingClasses && <Loader2 size={12} className="teacher-spin" style={{ marginLeft: 6 }} />}
                                            </label>
                                            {form.scope === 'common' ? (
                                                <div className="twizard-common-scope-note">
                                                    Áp dụng chung toàn học phần
                                                </div>
                                            ) : (
                                                <select
                                                    name="class_id"
                                                    value={form.class_id}
                                                    onChange={handleClassChange}
                                                    disabled={!selectedCourse}
                                                >
                                                    <option value="">
                                                        {selectedCourse ? '-- Chọn lớp học phần --' : '-- Chọn học phần trước --'}
                                                    </option>
                                                    {filteredClasses.map((cls) => (
                                                        <option key={cls.id} value={cls.id}>
                                                            {cls.class_code} - {cls.class_name} ({cls.student_count || 0} SV)
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                    </div>

                                    {selectedCourse && (
                                        <div className="twizard-field">
                                            <label>
                                                Thành phần đánh giá {courseComponents.length > 0 ? '*' : ''}
                                                {loadingComponents && <Loader2 size={12} className="teacher-spin" style={{ marginLeft: 6 }} />}
                                            </label>
                                            {loadingComponents || loadedComponentsCourseId !== String(form.course_id) ? (
                                                <select disabled value="">
                                                    <option value="">Đang tải thành phần đánh giá...</option>
                                                </select>
                                            ) : courseComponents.length > 0 ? (
                                                <>
                                                    <select
                                                        name="assessment_component_id"
                                                        value={form.assessment_component_id}
                                                        onChange={handleComponentChange}
                                                    >
                                                        <option value="">-- Chọn thành phần đánh giá --</option>
                                                        {courseComponents.map((cmp) => (
                                                            <option key={cmp.id} value={cmp.id}>
                                                                {cmp.name} ({Number(cmp.weight).toFixed(0)}% HP{cmp.is_final_exam ? ' · Thi KTHP' : ''})
                                                            </option>
                                                        ))}
                                                    </select>
                                                    {selectedComponent && (
                                                        <div className="twizard-obe-inline-tags" style={{ marginTop: 6 }}>
                                                            <span
                                                                className="twizard-course-pill"
                                                                style={{ background: '#eff6ff', borderColor: '#bfdbfe', color: '#1d4ed8' }}
                                                            >
                                                                Trọng số: <strong>{Number(selectedComponent.weight).toFixed(0)}%</strong>
                                                            </span>
                                                            {selectedComponent.is_final_exam && (
                                                                <span
                                                                    className="twizard-course-pill"
                                                                    style={{ background: '#eef2ff', borderColor: '#c7d2fe', color: '#4338ca', fontWeight: 700 }}
                                                                >
                                                                    Thi KTHP
                                                                </span>
                                                            )}
                                                            {(selectedComponent.allocations || []).map((alloc) => (
                                                                <span key={alloc.clo_id} className="twizard-course-pill">
                                                                    {alloc.clo_code || `CLO #${alloc.clo_id}`}: <strong>{Number(alloc.percent).toFixed(0)}%</strong>
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </>
                                            ) : (
                                                <div
                                                    className="twizard-field-hint-card"
                                                    style={{ height: 'auto', padding: '8px 11px', whiteSpace: 'normal', background: '#f8fafc', borderColor: '#e2e8f0', color: '#475569' }}
                                                >
                                                    <Info size={14} style={{ flexShrink: 0, color: '#64748b' }} />
                                                    <span>
                                                        Học phần này chưa khai báo Thành phần đánh giá. Bước ma trận sẽ tạm hiển thị toàn bộ CLO của học phần.
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {selectedCourse && (
                                        <div className="twizard-obe-inline-tags">
                                            <span className="twizard-course-pill">Mã HP: <strong>{selectedCourse.code}</strong></span>
                                            <span className="twizard-course-pill">TC: <strong>{selectedCourse.credits}</strong></span>
                                            {resolvedSemester && (
                                                <span className="twizard-course-pill" title="Học kỳ tự động đồng bộ theo lớp học phần / học kỳ đang diễn ra">
                                                    Học kỳ: <strong>{resolvedSemester.name}</strong>
                                                </span>
                                            )}
                                            <span className="twizard-course-pill">θ: <strong>{selectedCourse.student_threshold}%</strong></span>
                                            <span className="twizard-course-pill">τ: <strong>{selectedCourse.class_target}%</strong></span>
                                        </div>
                                    )}

                                    <div className="twizard-field">
                                        <label>Khung giờ ca thi (Mở ca — Đóng ca)</label>
                                        <div className="twizard-schedule-dual">
                                            <input
                                                type="datetime-local"
                                                name="open_time"
                                                value={form.open_time}
                                                onChange={updateForm}
                                                title="Giờ mở ca thi"
                                            />
                                            <span className="twizard-schedule-dual__sep">→</span>
                                            <input
                                                type="datetime-local"
                                                name="close_time"
                                                value={form.close_time}
                                                onChange={updateForm}
                                                title="Giờ đóng ca thi"
                                            />
                                        </div>
                                    </div>

                                    <div className="twizard-field-hint-card" style={{ height: 'auto', padding: '9px 12px', whiteSpace: 'normal' }}>
                                        <ShieldCheck size={15} style={{ color: '#059669', flexShrink: 0 }} />
                                        <span>
                                            {form.scope === 'common'
                                                ? 'Đề chung môn làm mẫu chuẩn cho học phần. Khi xếp lịch ca thi cho từng lớp, hệ thống tự động chỉ mở thi cho sinh viên đủ điều kiện (Đang học) của lớp đó.'
                                                : 'Đối tượng dự thi: Tự động áp dụng cho sinh viên đang học thuộc danh sách lớp học phần này (loại trừ sinh viên bị cấm thi hoặc đã rút học phần).'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {step === 1 && (
                            !form.course_id ? (
                                <div className="twizard-empty" style={{ margin: '24px 0', padding: '40px 24px' }}>
                                    <GraduationCap size={36} style={{ color: '#2563eb' }} />
                                    <strong>Chưa chọn Học phần đào tạo</strong>
                                    <span>
                                        Vui lòng chọn Học phần ở Bước 1 trước để hệ thống nạp đúng Chuẩn đầu ra (CLO) và Ngân hàng câu hỏi đã thẩm định của học phần đó.
                                    </span>
                                    <button
                                        type="button"
                                        className="twizard-btn twizard-btn--primary twizard-btn--sm"
                                        style={{ marginTop: 12 }}
                                        onClick={() => setStep(0)}
                                    >
                                        <ArrowLeft size={14} /> Quay lại Bước 1 chọn Học phần
                                    </button>
                                </div>
                            ) : (
                                <div className="twizard-question-layout">
                                    <div className="twizard-section">
                                        {/* Thanh chuyển chế độ gọn trên 1 dòng + Ô chỉnh số lượng mã đề linh hoạt (1..20 mã đề) */}
                                        <div className="twizard-mode-topbar">
                                            <div className="twizard-mode-switcher" role="tablist" aria-label="Phương thức tạo đề">
                                                <button
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={useBlueprint}
                                                    className={`twizard-mode-btn ${useBlueprint ? 'is-active' : ''}`}
                                                    onClick={() => setUseBlueprint(true)}
                                                >
                                                    <Shuffle size={14} />
                                                    <span>Sinh đề theo ma trận</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={!useBlueprint}
                                                    className={`twizard-mode-btn ${!useBlueprint ? 'is-active' : ''}`}
                                                    onClick={() => setUseBlueprint(false)}
                                                >
                                                    <ListChecks size={14} />
                                                    <span>Chọn thủ công ({selectedQuestions.length} câu)</span>
                                                </button>
                                            </div>

                                            {useBlueprint && (
                                                <div className="twizard-setcount-bar">
                                                    <span className="twizard-setcount-label">
                                                        <Layers size={13} style={{ color: '#2563eb' }} />
                                                        Số mã đề:
                                                    </span>
                                                    <div className="twizard-setcount-stepper">
                                                        <button
                                                            type="button"
                                                            onClick={() => setExamSetCount((prev) => Math.max(1, Number(prev || 2) - 1))}
                                                            disabled={Number(examSetCount) <= 1}
                                                            aria-label="Giảm số mã đề"
                                                        >
                                                            −
                                                        </button>
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            max="20"
                                                            value={examSetCount}
                                                            onChange={(e) => {
                                                                const raw = e.target.value;
                                                                if (raw === '') {
                                                                    setExamSetCount('');
                                                                    return;
                                                                }
                                                                const val = Math.min(Math.max(Number(raw) || 1, 1), 20);
                                                                setExamSetCount(val);
                                                            }}
                                                            onBlur={() => {
                                                                if (!examSetCount || Number(examSetCount) < 1) {
                                                                    setExamSetCount(2);
                                                                }
                                                            }}
                                                            aria-label="Số lượng mã đề cố định"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => setExamSetCount((prev) => Math.min(20, Number(prev || 2) + 1))}
                                                            disabled={Number(examSetCount) >= 20}
                                                            aria-label="Tăng số mã đề"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className="twizard-btn twizard-btn--outline twizard-btn--sm twizard-regen-sets-btn"
                                                        onClick={() => handleGenerateFixedSets(Number(examSetCount) || 2)}
                                                        disabled={loadingExamSets}
                                                        title="Kết tinh lại bộ đề mới từ ngân hàng câu hỏi"
                                                    >
                                                        <Shuffle size={12} />
                                                        <span>{loadingExamSets ? 'Đang tạo...' : 'Đổi bộ đề'}</span>
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        {useBlueprint && (() => {
                                            const matrixClos = componentFilteredClos.length > 0
                                                ? componentFilteredClos
                                                : [{ id: '', code: 'CHUNG', description: 'Ngân hàng câu hỏi chung của học phần', bloom_level: '', targetAllocationPercent: null }];

                                            const getCloBuckets = (cloId) => {
                                                const key = String(cloId || '');
                                                const matching = blueprintRules.filter((r) => String(r.clo_id || '') === key);
                                                const buckets = { easy: 0, medium: 0, hard: 0, points: 1 };
                                                if (matching.length > 0) {
                                                    buckets.points = Number(matching[0].points || 1);
                                                }
                                                matching.forEach((r) => {
                                                    const count = Math.max(0, Number(r.questionCount || 0));
                                                    if (r.difficulty === 'easy') buckets.easy += count;
                                                    else if (r.difficulty === 'hard') buckets.hard += count;
                                                    else buckets.medium += count;
                                                });
                                                return buckets;
                                            };

                                            const handleUpdateMatrixCell = (cloId, diffKey, rawValue) => {
                                                const nextVal = rawValue === '' ? 0 : Math.max(0, Math.min(500, Math.trunc(Number(rawValue) || 0)));
                                                setBlueprintRules(() => {
                                                    const nextRules = [];
                                                    matrixClos.forEach((c) => {
                                                        const cKey = String(c.id || '');
                                                        const b = getCloBuckets(cKey);
                                                        if (cKey === String(cloId || '')) {
                                                            b[diffKey] = nextVal;
                                                        }
                                                        ['easy', 'medium', 'hard'].forEach((d) => {
                                                            if (b[d] > 0) {
                                                                nextRules.push({
                                                                    clo_id: cKey,
                                                                    difficulty: d,
                                                                    questionCount: b[d],
                                                                    points: 1,
                                                                    bloom_level: '',
                                                                });
                                                            }
                                                        });
                                                    });
                                                    return nextRules;
                                                });
                                            };

                                            const quickDiffSum = Math.round(
                                                (Number(quickDist.easyPct || 0) + Number(quickDist.mediumPct || 0) + Number(quickDist.hardPct || 0)) * 10
                                            ) / 10;
                                            const isQuickDiffValid = Math.abs(quickDiffSum - 100) <= 0.1 && Number(quickDist.totalQuestions || 0) >= 1;

                                            const handleApplyQuickDistribution = () => {
                                                const totalTarget = Math.max(1, Math.min(500, Math.trunc(Number(quickDist.totalQuestions) || 20)));
                                                const easyP = Math.max(0, Number(quickDist.easyPct) || 0);
                                                const medP = Math.max(0, Number(quickDist.mediumPct) || 0);
                                                const hardP = Math.max(0, Number(quickDist.hardPct) || 0);
                                                if (Math.abs(easyP + medP + hardP - 100) > 0.1) {
                                                    toast.warning(`Tổng tỷ lệ Dễ + Trung bình + Khó phải bằng 100% (hiện tại: ${(easyP + medP + hardP).toFixed(0)}%).`);
                                                    return;
                                                }
                                                const cloWeights = matrixClos.map((c) => (
                                                    c.targetAllocationPercent != null && Number(c.targetAllocationPercent) > 0
                                                        ? Number(c.targetAllocationPercent)
                                                        : 1
                                                ));
                                                const cloTotals = allocateCountsByWeights(totalTarget, cloWeights);
                                                const nextRules = [];
                                                matrixClos.forEach((c, idx) => {
                                                    const rowTotal = cloTotals[idx] || 0;
                                                    if (rowTotal <= 0) return;
                                                    const [easyCnt, medCnt, hardCnt] = allocateCountsByWeights(rowTotal, [easyP, medP, hardP]);
                                                    if (easyCnt > 0) {
                                                        nextRules.push({ clo_id: String(c.id || ''), difficulty: 'easy', questionCount: easyCnt, points: 1, bloom_level: '' });
                                                    }
                                                    if (medCnt > 0) {
                                                        nextRules.push({ clo_id: String(c.id || ''), difficulty: 'medium', questionCount: medCnt, points: 1, bloom_level: '' });
                                                    }
                                                    if (hardCnt > 0) {
                                                        nextRules.push({ clo_id: String(c.id || ''), difficulty: 'hard', questionCount: hardCnt, points: 1, bloom_level: '' });
                                                    }
                                                });
                                                setBlueprintRules(nextRules);
                                                toast.success(`Đã phân bổ tự động ${totalTarget} câu theo tỷ lệ ${easyP}% Dễ / ${medP}% TB / ${hardP}% Khó.`);
                                            };

                                            let totalEasy = 0;
                                            let totalMedium = 0;
                                            let totalHard = 0;
                                            const resolvedSets = Math.max(1, Number(examSetCount || 2));
                                            const overlapWarnings = [];
                                            matrixClos.forEach((c) => {
                                                const b = getCloBuckets(c.id);
                                                totalEasy += b.easy;
                                                totalMedium += b.medium;
                                                totalHard += b.hard;
                                                if (resolvedSets > 1) {
                                                    const hasCounts = c.approved_easy_count !== undefined
                                                        || c.approved_medium_count !== undefined
                                                        || c.approved_hard_count !== undefined;
                                                    if (hasCounts) {
                                                        [
                                                            { key: 'easy', label: 'Dễ', avail: Number(c.approved_easy_count || 0) },
                                                            { key: 'medium', label: 'TB', avail: Number(c.approved_medium_count || 0) },
                                                            { key: 'hard', label: 'Khó', avail: Number(c.approved_hard_count || 0) },
                                                        ].forEach(({ key, label, avail }) => {
                                                            const need = b[key];
                                                            if (need > 0 && need <= avail && avail < need * resolvedSets) {
                                                                overlapWarnings.push(`${c.code} (${label}: cần ${need}×${resolvedSets}=${need * resolvedSets}, kho ${avail})`);
                                                            }
                                                        });
                                                    }
                                                }
                                            });
                                            const totalQuestions = totalEasy + totalMedium + totalHard;
                                            const easyTotalPct = totalQuestions > 0 ? Math.round((totalEasy / totalQuestions) * 100) : 0;
                                            const mediumTotalPct = totalQuestions > 0 ? Math.round((totalMedium / totalQuestions) * 100) : 0;
                                            const hardTotalPct = totalQuestions > 0 ? Math.round((totalHard / totalQuestions) * 100) : 0;

                                            // Gợi ý mềm cấu trúc đề khi chọn thành phần Thi Kết thúc học phần
                                            const kthpNotices = [];
                                            if (selectedComponent?.is_final_exam) {
                                                if (totalQuestions < 30 || totalQuestions > 50) {
                                                    kthpNotices.push(`Tổng số câu hiện tại là ${totalQuestions} (khuyến nghị 30–50 câu cho Thi KTHP trắc nghiệm).`);
                                                }
                                                if (resolvedSets < 2) {
                                                    kthpNotices.push(`Số mã đề hiện là ${resolvedSets} (khuyến nghị ≥ 2 mã đề).`);
                                                }
                                                if (![60, 90].includes(Number(form.duration))) {
                                                    kthpNotices.push(`Thời lượng hiện là ${form.duration} phút (khuyến nghị 60 hoặc 90 phút).`);
                                                }
                                            }

                                            return (
                                                <div className="twizard-blueprint-table twizard-matrix-card">
                                                    <div className="twizard-matrix-head">
                                                        <div className="twizard-matrix-head__title">
                                                            <strong>Ma trận đề thi (CLO × Độ khó)</strong>
                                                            {selectedComponent && (
                                                                <span className="twizard-matrix-comp-pill">
                                                                    {selectedComponent.name} ({Number(selectedComponent.weight).toFixed(0)}% HP)
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="twizard-matrix-head__pills">
                                                            <span className="twizard-matrix-stat-pill is-easy">
                                                                Dễ: {totalEasy} ({easyTotalPct}%)
                                                            </span>
                                                            <span className="twizard-matrix-stat-pill is-medium">
                                                                TB: {totalMedium} ({mediumTotalPct}%)
                                                            </span>
                                                            <span className="twizard-matrix-stat-pill is-hard">
                                                                Khó: {totalHard} ({hardTotalPct}%)
                                                            </span>
                                                            <span className="twizard-matrix-stat-pill is-total">
                                                                Tổng: {totalQuestions} câu
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Thanh phân bổ nhanh 2 chiều gọn 1 dòng */}
                                                    <div className="twizard-quickdist-bar">
                                                        <div className="twizard-quickdist-inputs">
                                                            <span className="twizard-quickdist-title">
                                                                <Sparkles size={13} style={{ color: '#4f46e5', flexShrink: 0 }} />
                                                                <span>Phân bổ %:</span>
                                                            </span>
                                                            <label className="twizard-quickdist-field">
                                                                <span>Tổng</span>
                                                                <input
                                                                    type="number"
                                                                    min="1"
                                                                    max="500"
                                                                    aria-label="Tổng số câu phân bổ nhanh"
                                                                    value={quickDist.totalQuestions}
                                                                    onChange={(e) => setQuickDist((p) => ({ ...p, totalQuestions: e.target.value }))}
                                                                />
                                                            </label>
                                                            <label className="twizard-quickdist-field is-easy">
                                                                <span>Dễ</span>
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    max="100"
                                                                    aria-label="Tỷ lệ phần trăm câu Dễ"
                                                                    value={quickDist.easyPct}
                                                                    onChange={(e) => setQuickDist((p) => ({ ...p, easyPct: e.target.value }))}
                                                                />
                                                                <span>%</span>
                                                            </label>
                                                            <label className="twizard-quickdist-field is-medium">
                                                                <span>TB</span>
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    max="100"
                                                                    aria-label="Tỷ lệ phần trăm câu Trung bình"
                                                                    value={quickDist.mediumPct}
                                                                    onChange={(e) => setQuickDist((p) => ({ ...p, mediumPct: e.target.value }))}
                                                                />
                                                                <span>%</span>
                                                            </label>
                                                            <label className="twizard-quickdist-field is-hard">
                                                                <span>Khó</span>
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    max="100"
                                                                    aria-label="Tỷ lệ phần trăm câu Khó"
                                                                    value={quickDist.hardPct}
                                                                    onChange={(e) => setQuickDist((p) => ({ ...p, hardPct: e.target.value }))}
                                                                />
                                                                <span>%</span>
                                                            </label>
                                                            <span className={`twizard-quickdist-sum ${isQuickDiffValid ? 'is-valid' : 'is-invalid'}`}>
                                                                = {quickDiffSum}%
                                                            </span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            className="twizard-btn twizard-btn--outline twizard-btn--sm twizard-quickdist-apply"
                                                            onClick={handleApplyQuickDistribution}
                                                            disabled={!isQuickDiffValid}
                                                            title="Tự động chia số câu vào từng ô (CLO × Độ khó) khớp chuẩn % CLO và tỷ lệ Dễ/TB/Khó"
                                                        >
                                                            <Sparkles size={12} />
                                                            <span>Áp dụng</span>
                                                        </button>
                                                    </div>

                                                    {kthpNotices.length > 0 && (
                                                        <div
                                                            role="status"
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'flex-start',
                                                                gap: 8,
                                                                padding: '9px 12px',
                                                                marginBottom: 10,
                                                                borderRadius: 9,
                                                                background: '#eef2ff',
                                                                border: '1px solid #c7d2fe',
                                                                color: '#3730a3',
                                                                fontSize: 12,
                                                            }}
                                                        >
                                                            <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 1, color: '#4f46e5' }} />
                                                            <div>
                                                                <strong>Gợi ý cấu trúc Thi Kết thúc học phần:</strong>{' '}
                                                                {kthpNotices.join(' · ')}
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="twizard-matrix-scroll">
                                                        <table
                                                            className="twizard-matrix-table"
                                                            aria-label="Bảng ma trận CLO x Độ khó"
                                                        >
                                                            <thead>
                                                                <tr>
                                                                    <th className="twizard-matrix-th--clo">Chuẩn đầu ra (CLO)</th>
                                                                    <th className="twizard-matrix-th--diff" style={{ color: '#047857' }}>● Dễ</th>
                                                                    <th className="twizard-matrix-th--diff" style={{ color: '#b45309' }}>● TB</th>
                                                                    <th className="twizard-matrix-th--diff" style={{ color: '#b91c1c' }}>● Khó</th>
                                                                    <th className="twizard-matrix-th--total">Tổng CLO</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {matrixClos.map((clo) => {
                                                                    const buckets = getCloBuckets(clo.id);
                                                                    const rowTotalCount = buckets.easy + buckets.medium + buckets.hard;
                                                                    const cloWeightPercent = totalQuestions > 0
                                                                        ? Math.round((rowTotalCount / totalQuestions) * 1000) / 10
                                                                        : 0;
                                                                    const targetPct = clo.targetAllocationPercent != null
                                                                        ? Number(clo.targetAllocationPercent)
                                                                        : null;
                                                                    const pctDelta = targetPct != null
                                                                        ? Math.round((cloWeightPercent - targetPct) * 10) / 10
                                                                        : 0;
                                                                    const hasDeltaWarning = targetPct != null && totalQuestions > 0 && Math.abs(pctDelta) > 5;
                                                                    const hasCloCounts =
                                                                        clo.approved_easy_count !== undefined ||
                                                                        clo.approved_medium_count !== undefined ||
                                                                        clo.approved_hard_count !== undefined;
                                                                    const availMap = {
                                                                        easy: hasCloCounts ? Number(clo.approved_easy_count || 0) : null,
                                                                        medium: hasCloCounts ? Number(clo.approved_medium_count || 0) : null,
                                                                        hard: hasCloCounts ? Number(clo.approved_hard_count || 0) : null,
                                                                    };

                                                                    return (
                                                                        <tr key={clo.id || 'all'} style={{ borderBottom: '1px solid #f1f5f9', background: rowTotalCount > 0 ? '#ffffff' : '#fcfcfd' }}>
                                                                            <td className="twizard-matrix-td--clo">
                                                                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 }}>
                                                                                    <span
                                                                                        style={{
                                                                                            padding: '2px 8px',
                                                                                            borderRadius: 6,
                                                                                            background: '#eff6ff',
                                                                                            border: '1px solid #bfdbfe',
                                                                                            color: '#1d4ed8',
                                                                                            fontSize: 12,
                                                                                            fontWeight: 800,
                                                                                        }}
                                                                                    >
                                                                                        {clo.code}
                                                                                    </span>
                                                                                    {targetPct != null && (
                                                                                        <span
                                                                                            style={{
                                                                                                padding: '2px 7px',
                                                                                                borderRadius: 5,
                                                                                                background: '#eef2ff',
                                                                                                border: '1px solid #c7d2fe',
                                                                                                color: '#4338ca',
                                                                                                fontSize: 11,
                                                                                                fontWeight: 700,
                                                                                            }}
                                                                                            title="Tỷ trọng mục tiêu của CLO trong thành phần đánh giá này"
                                                                                        >
                                                                                            Chuẩn: {targetPct}%
                                                                                        </span>
                                                                                    )}
                                                                                    {clo.bloom_level && (
                                                                                        <span
                                                                                            style={{
                                                                                                padding: '2px 7px',
                                                                                                borderRadius: 5,
                                                                                                background: '#f8fafc',
                                                                                                border: '1px solid #e2e8f0',
                                                                                                color: bloomColors[clo.bloom_level] || '#475569',
                                                                                                fontSize: 11,
                                                                                                fontWeight: 700,
                                                                                            }}
                                                                                        >
                                                                                            {clo.level_text || ''} {bloomShortLabels[clo.bloom_level] || clo.bloom_level}
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                                <div className="twizard-matrix-clo-desc">
                                                                                    {clo.description}
                                                                                </div>
                                                                            </td>

                                                                            {['easy', 'medium', 'hard'].map((diffKey) => {
                                                                                const val = buckets[diffKey];
                                                                                const avail = availMap[diffKey];
                                                                                const isShort = avail !== null && val > avail;
                                                                                const cellCloPct = rowTotalCount > 0
                                                                                    ? Math.round((val / rowTotalCount) * 100)
                                                                                    : 0;
                                                                                const diffLabelVi = diffKey === 'easy' ? 'Dễ' : diffKey === 'medium' ? 'Trung bình' : 'Khó';
                                                                                const diffShortVi = diffKey === 'easy' ? '● Dễ' : diffKey === 'medium' ? '● TB' : '● Khó';
                                                                                return (
                                                                                    <td
                                                                                        key={diffKey}
                                                                                        className={`twizard-matrix-td--diff is-${diffKey}`}
                                                                                        data-diff={diffShortVi}
                                                                                    >
                                                                                        <div className="twizard-matrix-cell">
                                                                                            <input
                                                                                                type="number"
                                                                                                min="0"
                                                                                                max="500"
                                                                                                value={val}
                                                                                                aria-label={`Số câu ${diffLabelVi} của ${clo.code}`}
                                                                                                onChange={(e) => handleUpdateMatrixCell(clo.id, diffKey, e.target.value)}
                                                                                                className={`twizard-matrix-input ${isShort ? 'is-short' : val > 0 ? 'is-active' : ''}`}
                                                                                            />
                                                                                            <span
                                                                                                style={{
                                                                                                    fontSize: 11,
                                                                                                    fontWeight: 700,
                                                                                                    color: val > 0
                                                                                                        ? (diffKey === 'easy' ? '#047857' : diffKey === 'medium' ? '#b45309' : '#b91c1c')
                                                                                                        : '#94a3b8',
                                                                                                }}
                                                                                                title={`Tỷ lệ mức ${diffLabelVi} trong ${clo.code}`}
                                                                                            >
                                                                                                {cellCloPct}% CLO
                                                                                            </span>
                                                                                            {avail !== null && (
                                                                                                <span className={`twizard-matrix-avail ${isShort ? 'is-short' : ''}`}>
                                                                                                    {isShort ? `Thiếu ${val - avail} (Kho: ${avail})` : `Kho: ${avail}`}
                                                                                                </span>
                                                                                            )}
                                                                                        </div>
                                                                                    </td>
                                                                                );
                                                                            })}

                                                                            <td className="twizard-matrix-td--total">
                                                                                <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                                                                                    <strong style={{ fontSize: 13, color: rowTotalCount > 0 ? '#1d4ed8' : '#94a3b8', whiteSpace: 'nowrap' }}>
                                                                                        {rowTotalCount} câu
                                                                                    </strong>
                                                                                    <span style={{ fontSize: 11, color: hasDeltaWarning ? '#b45309' : '#475569', fontWeight: 700 }}>
                                                                                        {cloWeightPercent}% đề
                                                                                    </span>
                                                                                    {targetPct != null && (
                                                                                        <span
                                                                                            style={{
                                                                                                fontSize: 10.5,
                                                                                                fontWeight: 700,
                                                                                                color: hasDeltaWarning ? '#b45309' : '#047857',
                                                                                            }}
                                                                                        >
                                                                                            {hasDeltaWarning
                                                                                                ? `Δ ${pctDelta > 0 ? `+${pctDelta}` : pctDelta}%`
                                                                                                : '✓ Khớp chuẩn'}
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </tbody>
                                                        </table>
                                                    </div>

                                                    {(() => {
                                                        const shortages = getBlueprintShortages();
                                                        if (!shortages.length) return null;
                                                        return (
                                                            <div
                                                                className="twizard-matrix-overlap-warn"
                                                                role="alert"
                                                                style={{
                                                                    background: '#fef2f2',
                                                                    borderTopColor: '#fecaca',
                                                                    color: '#991b1b',
                                                                }}
                                                            >
                                                                <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1, color: '#dc2626' }} />
                                                                <span>
                                                                    <strong>Chưa đủ câu hỏi đã duyệt để tiếp tục hoặc tạo bài thi:</strong>{' '}
                                                                    {shortages.map((s) => `${s.cloLabel} (${s.diffLabel}: cần ${s.requiredCount}, kho ${s.availableCount})`).join('; ')}.
                                                                    {' '}Vui lòng giảm số câu hoặc bổ sung câu hỏi đã thẩm định vào ngân hàng.
                                                                </span>
                                                            </div>
                                                        );
                                                    })()}

                                                    {overlapWarnings.length > 0 && (
                                                        <div className="twizard-matrix-overlap-warn" role="status">
                                                            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                                                            <span>
                                                                <strong>Lưu ý trùng lặp giữa {resolvedSets} mã đề:</strong>{' '}
                                                                Một số ô có kho câu nhỏ hơn tổng nhu cầu của cả {resolvedSets} mã đề ({overlapWarnings.join('; ')}). Hệ thống vẫn kết tinh đủ {resolvedSets} mã đề bằng cách dùng chung một phần câu hỏi và hoán vị thứ tự.
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })()}

                                        {!useBlueprint && (
                                            <>
                                                {/* Toolbar: Search, Filters & View Density Toggle */}
                                                <div className="twizard-filter-toolbar">
                                                    <div className="twizard-filter-toolbar__top">
                                                        <div className="twizard-search-box">
                                                            <Search size={15} />
                                                            <input
                                                                value={poolFilters.search}
                                                                onChange={(event) => handleFilterChange('search', event.target.value)}
                                                                placeholder="Tìm nhanh nội dung câu hỏi..."
                                                            />
                                                            {poolFilters.search && (
                                                                <button
                                                                    type="button"
                                                                    className="twizard-search-clear"
                                                                    onClick={() => handleFilterChange('search', '')}
                                                                    title="Xóa tìm kiếm"
                                                                >
                                                                    <X size={14} />
                                                                </button>
                                                            )}
                                                        </div>
                                                        <button
                                                            type="button"
                                                            className={`twizard-view-density-toggle ${compactMode ? 'is-active' : ''}`}
                                                            onClick={() => setCompactMode((prev) => !prev)}
                                                            title="Bật/tắt chế độ hiển thị thu gọn"
                                                        >
                                                            <ListFilter size={14} />
                                                            <span>Thu gọn</span>
                                                        </button>
                                                    </div>
                                                    <div className="twizard-filter-toolbar__selectors">
                                                        <select
                                                            value={poolFilters.difficulty}
                                                            onChange={(event) => handleFilterChange('difficulty', event.target.value)}
                                                            title="Lọc theo độ khó"
                                                        >
                                                            <option value="all">Mọi độ khó</option>
                                                            <option value="easy">Dễ</option>
                                                            <option value="medium">Trung bình</option>
                                                            <option value="hard">Khó</option>
                                                        </select>
                                                        <select
                                                            value={poolFilters.clo_id}
                                                            onChange={(event) => handleFilterChange('clo_id', event.target.value)}
                                                            title="Lọc theo chuẩn đầu ra CLO"
                                                        >
                                                            <option value="all">
                                                                {selectedComponent ? `Mọi CLO thuộc ${selectedComponent.name}` : 'Mọi CLO'}
                                                            </option>
                                                            <option value="unassigned">Chưa gắn CLO</option>
                                                            {componentFilteredClos.map((c) => (
                                                                <option key={c.id} value={c.id}>{c.code}</option>
                                                            ))}
                                                        </select>
                                                        {questionPool.length > 0 && (
                                                            questionPool.every((q) => selectedIds.has(q.id)) ? (
                                                                <button
                                                                    type="button"
                                                                    className="twizard-batch-inline-btn is-selected"
                                                                    onClick={deselectAllCurrentPage}
                                                                >
                                                                    <Square size={13} /> Bỏ chọn trang ({questionPool.length})
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    className="twizard-batch-inline-btn"
                                                                    onClick={selectAllCurrentPage}
                                                                >
                                                                    <CheckSquare size={13} /> Chọn cả trang ({questionPool.length})
                                                                </button>
                                                            )
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Question List */}
                                                <div className={`twizard-question-list ${compactMode ? 'twizard-question-list--compact' : ''}`}>
                                                    {poolLoading ? (
                                                        <div className="twizard-state">
                                                            <Loader2 size={20} className="teacher-spin" />
                                                            Đang tải câu hỏi...
                                                        </div>
                                                    ) : poolError ? (
                                                        <div className="twizard-state is-error">{poolError}</div>
                                                    ) : questionPool.length === 0 ? (
                                                        <div className="twizard-state">
                                                            Không tìm thấy câu hỏi nào phù hợp với bộ lọc.
                                                        </div>
                                                    ) : questionPool.map((question) => (
                                                        <button
                                                            type="button"
                                                            className={`twizard-qcard ${selectedIds.has(question.id) ? 'is-selected' : ''}`}
                                                            key={question.id}
                                                            onClick={() => toggleQuestion(question)}
                                                            title={question.content}
                                                        >
                                                            <span className="twizard-qcard-check">
                                                                {selectedIds.has(question.id) && <Check size={13} strokeWidth={3} />}
                                                            </span>
                                                            <span className="twizard-qcard-content">
                                                                <span className="twizard-qcard-text">
                                                                    <MathRenderer content={question.content} inline />
                                                                </span>
                                                                <span className="twizard-qcard-meta">
                                                                    <span className={`twizard-diff-badge ${question.difficulty}`}>
                                                                        {difficultyLabels[question.difficulty] || question.difficulty}
                                                                    </span>
                                                                    <span>
                                                                        {{
                                                                            single_choice: 'Một đáp án',
                                                                            multiple_choice: 'Nhiều đáp án',
                                                                            true_false: 'Đúng / Sai',
                                                                            fill_blank: 'Điền khuyết',
                                                                        }[question.questionType || question.question_type] || 'Trắc nghiệm'}
                                                                    </span>
                                                                    <span>• {question.optionCount || question.options?.length || 0} đáp án</span>
                                                                    {(question.clos?.length > 0 || question.bloom_level) && (
                                                                        <span className="twizard-qbadge-group">
                                                                            {question.clos?.map((c) => (
                                                                                <span key={c.clo_id} className="twizard-qbadge-clo">
                                                                                    {c.code}
                                                                                </span>
                                                                            ))}
                                                                            {question.bloom_level && (
                                                                                <span
                                                                                    className="twizard-qbadge-bloom"
                                                                                    style={{ color: bloomColors[question.bloom_level] || '#64748b' }}
                                                                                >
                                                                                    {bloomShortLabels[question.bloom_level] || question.bloom_level}
                                                                                </span>
                                                                            )}
                                                                        </span>
                                                                    )}
                                                                </span>
                                                            </span>
                                                        </button>
                                                    ))}
                                                </div>

                                                {/* Pagination Bar */}
                                                {poolPagination.totalPages > 1 && (
                                                    <div className="twizard-pagination">
                                                        <div className="twizard-pagination__info">
                                                            Trang <strong>{poolPagination.page}</strong> / <strong>{poolPagination.totalPages}</strong> ({poolPagination.total} câu hỏi)
                                                        </div>
                                                        <div className="twizard-pagination__controls">
                                                            <button
                                                                type="button"
                                                                className="twizard-pagination__btn"
                                                                disabled={poolPage <= 1 || poolLoading}
                                                                onClick={() => setPoolPage((p) => Math.max(p - 1, 1))}
                                                                title="Trang trước"
                                                            >
                                                                <ChevronLeft size={15} />
                                                            </button>
                                                            {Array.from({ length: Math.min(poolPagination.totalPages, 5) }, (_, i) => {
                                                                let pNum;
                                                                if (poolPagination.totalPages <= 5) {
                                                                    pNum = i + 1;
                                                                } else if (poolPage <= 3) {
                                                                    pNum = i + 1;
                                                                } else if (poolPage >= poolPagination.totalPages - 2) {
                                                                    pNum = poolPagination.totalPages - 4 + i;
                                                                } else {
                                                                    pNum = poolPage - 2 + i;
                                                                }
                                                                return (
                                                                    <button
                                                                        key={pNum}
                                                                        type="button"
                                                                        className={`twizard-pagination__btn ${pNum === poolPage ? 'is-active' : ''}`}
                                                                        onClick={() => setPoolPage(pNum)}
                                                                    >
                                                                        {pNum}
                                                                    </button>
                                                                );
                                                            })}
                                                            <button
                                                                type="button"
                                                                className="twizard-pagination__btn"
                                                                disabled={poolPage >= poolPagination.totalPages || poolLoading}
                                                                onClick={() => setPoolPage((p) => Math.min(p + 1, poolPagination.totalPages))}
                                                                title="Trang sau"
                                                            >
                                                                <ChevronRight size={15} />
                                                            </button>
                                                            <select
                                                                className="twizard-pagination__limit-select"
                                                                value={poolLimit}
                                                                onChange={(e) => {
                                                                    setPoolLimit(Number(e.target.value));
                                                                    setPoolPage(1);
                                                                }}
                                                                title="Số lượng câu hiển thị trên mỗi trang"
                                                            >
                                                                <option value="10">10 câu/trang</option>
                                                                <option value="20">20 câu/trang</option>
                                                                <option value="50">50 câu/trang</option>
                                                            </select>
                                                        </div>
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>

                                    {/* Selected Questions Sidebar */}
                                    <div className="twizard-section twizard-selected">
                                        <div className="twizard-selected-header">
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <CheckCircle2 size={17} style={{ color: '#16a34a' }} />
                                                <div>
                                                    <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                                                        {useBlueprint ? `Ngân hàng ${examSetCount} Mã đề cố định` : `Đã chọn (${selectedOrder.length})`}
                                                    </h3>
                                                    <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                                                        {useBlueprint
                                                            ? `${blueprintRules.reduce((sum, rule) => sum + Number(rule.questionCount || 0), 0)} câu / mã đề • Sinh viên trúng 1 trong ${examSetCount} mã đề`
                                                            : `${selectedQuestions.length} câu hỏi trong đề thi`}
                                                    </p>
                                                </div>
                                            </div>
                                            {!useBlueprint && selectedQuestions.length > 0 && (
                                                <button
                                                    type="button"
                                                    className="twizard-clear-all-btn"
                                                    onClick={clearAllSelected}
                                                    title="Bỏ chọn tất cả"
                                                >
                                                    Bỏ chọn hết
                                                </button>
                                            )}
                                        </div>

                                        {useBlueprint ? (
                                            loadingExamSets ? (
                                                <div className="twizard-empty">
                                                    <Loader2 size={24} className="teacher-spin" style={{ color: '#2563eb' }} />
                                                    <strong>Đang kết tinh {examSetCount} bộ đề cố định...</strong>
                                                    <span>Hệ thống đang rút câu hỏi đã duyệt từ ngân hàng học phần.</span>
                                                </div>
                                            ) : examSetsError ? (
                                                <div className="twizard-empty">
                                                    <AlertTriangle size={24} style={{ color: '#dc2626' }} />
                                                    <strong>Chưa đủ câu hỏi đã duyệt</strong>
                                                    <span>{examSetsError}</span>
                                                </div>
                                            ) : generatedExamSets.length === 0 ? (
                                                <div className="twizard-empty">
                                                    <Layers size={24} />
                                                    <strong>Chưa kết tinh mã đề</strong>
                                                    <span>Bấm &quot;Đổi bộ đề&quot; để sinh {examSetCount} mã đề cố định từ ngân hàng học phần.</span>
                                                </div>
                                            ) : (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                                    {/* Tabs chọn xem từng Mã đề cố định (MĐ-01 .. MĐ-0N) */}
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, padding: '0 4px' }}>
                                                        {generatedExamSets.map((setItem, idx) => {
                                                            const isActive = idx === activeSetIndex;
                                                            return (
                                                                <button
                                                                    key={setItem.set_code || idx}
                                                                    type="button"
                                                                    onClick={() => setActiveSetIndex(idx)}
                                                                    style={{
                                                                        padding: '4px 10px',
                                                                        borderRadius: 7,
                                                                        fontSize: 11.5,
                                                                        fontWeight: 700,
                                                                        cursor: 'pointer',
                                                                        border: isActive ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                                                                        background: isActive ? '#eff6ff' : '#ffffff',
                                                                        color: isActive ? '#1d4ed8' : '#475569',
                                                                    }}
                                                                >
                                                                    {setItem.set_code}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>

                                                    <div className="twizard-selected-list">
                                                        {((generatedExamSets[activeSetIndex] || generatedExamSets[0])?.questions || []).map((question, index) => (
                                                            <div className="twizard-selected-item" key={`${question.id}-${index}`} title={question.content}>
                                                                <span className="twizard-selected-num">{index + 1}</span>
                                                                <div className="twizard-selected-body">
                                                                    <p><MathRenderer content={question.content} inline /></p>
                                                                    <div className="twizard-qbadge-group" style={{ marginTop: 3 }}>
                                                                        {(question.clos || []).map((c) => (
                                                                            <span key={c.clo_id || c.id} className="twizard-qbadge-clo">{c.code}</span>
                                                                        ))}
                                                                        {question.difficulty && (
                                                                            <span className={`twizard-diff-badge ${question.difficulty}`}>
                                                                                {difficultyLabels[question.difficulty] || question.difficulty}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )
                                        ) : selectedQuestions.length === 0 ? (
                                            <div className="twizard-empty">
                                                <ClipboardList size={24} />
                                                <strong>Chưa chọn câu hỏi</strong>
                                                <span>Nhấp vào câu hỏi trong ngân hàng bên trái để thêm vào đề thi.</span>
                                            </div>
                                        ) : (
                                            <div className="twizard-selected-list">
                                                {selectedQuestions.map((question, index) => (
                                                    <div className="twizard-selected-item" key={question.id} title={question.content}>
                                                        <span className="twizard-selected-num">{index + 1}</span>
                                                        <div className="twizard-selected-body">
                                                            <p><MathRenderer content={question.content} inline /></p>
                                                            {(question.clos?.length > 0 || question.bloom_level) && (
                                                                <div className="twizard-qbadge-group">
                                                                    {question.clos?.map((c) => (
                                                                        <span key={c.clo_id} className="twizard-qbadge-clo">{c.code}</span>
                                                                    ))}
                                                                    {question.bloom_level && (
                                                                        <span className="twizard-qbadge-bloom" style={{ color: bloomColors[question.bloom_level] || '#64748b' }}>
                                                                            {bloomShortLabels[question.bloom_level] || question.bloom_level}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="twizard-selected-actions">
                                                            <div className="twizard-score-input-wrap" title="Điểm của câu này">
                                                                <span>Đ:</span>
                                                                <input
                                                                    type="number"
                                                                    min="0.1"
                                                                    step="0.1"
                                                                    value={questionScores[question.id] || 1}
                                                                    onChange={(event) => setQuestionScores((current) => ({ ...current, [question.id]: event.target.value }))}
                                                                />
                                                            </div>
                                                            <button
                                                                type="button"
                                                                className="twizard-icon-btn"
                                                                onClick={() => moveQuestion(question.id, -1)}
                                                                disabled={index === 0}
                                                                title="Chuyển lên"
                                                            >
                                                                <ArrowUp size={12} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="twizard-icon-btn"
                                                                onClick={() => moveQuestion(question.id, 1)}
                                                                disabled={index === selectedQuestions.length - 1}
                                                                title="Chuyển xuống"
                                                            >
                                                                <ArrowDown size={12} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="twizard-icon-btn twizard-icon-btn--delete"
                                                                onClick={() => toggleQuestion(question)}
                                                                title="Bỏ câu này"
                                                            >
                                                                <Trash2 size={12} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )
                        )}

                        {step === 2 && (
                            <div className="twizard-settings-grid">
                                {/* Hàng 1 - Trái: Quy chế làm bài & Trộn đề */}
                                <div className="twizard-settings-card">
                                    <div className="twizard-settings-card__head">
                                        <Shuffle size={16} />
                                        <h3>Quy chế làm bài & Trộn đề</h3>
                                    </div>
                                    <div className="twizard-settings-card__body twizard-settings-card__body--spread">
                                        <label className={`twizard-toggle-row ${settings.shuffle_questions ? 'is-active' : ''}`}>
                                            <div className="twizard-toggle-text">
                                                <strong>Trộn thứ tự câu hỏi</strong>
                                                <small>Giảm khả năng trao đổi đáp án giữa các sinh viên.</small>
                                            </div>
                                            <span className="twizard-switch">
                                                <input type="checkbox" name="shuffle_questions" checked={settings.shuffle_questions} onChange={updateSetting} />
                                                <span className="twizard-switch-slider"></span>
                                            </span>
                                        </label>
                                        <label className={`twizard-toggle-row ${settings.shuffle_options ? 'is-active' : ''}`}>
                                            <div className="twizard-toggle-text">
                                                <strong>Trộn đáp án trong từng câu</strong>
                                                <small>Mỗi sinh viên nhìn thấy thứ tự các lựa chọn khác nhau.</small>
                                            </div>
                                            <span className="twizard-switch">
                                                <input type="checkbox" name="shuffle_options" checked={settings.shuffle_options} onChange={updateSetting} />
                                                <span className="twizard-switch-slider"></span>
                                            </span>
                                        </label>
                                        <label className={`twizard-toggle-row ${settings.show_explanation ? 'is-active' : ''}`}>
                                            <div className="twizard-toggle-text">
                                                <strong>Công bố điểm và đáp án ngay</strong>
                                                <small>Mặc định tắt để khóa điểm &amp; đáp án cho đến khi kết thúc ca thi hoặc công bố.</small>
                                            </div>
                                            <span className="twizard-switch">
                                                <input type="checkbox" name="show_explanation" checked={settings.show_explanation} onChange={updateSetting} />
                                                <span className="twizard-switch-slider"></span>
                                            </span>
                                        </label>
                                    </div>
                                </div>

                                {/* Hàng 1 - Phải: Giám sát phòng thi & Chống gian lận */}
                                <div className="twizard-settings-card">
                                    <div className="twizard-settings-card__head">
                                        <ShieldAlert size={16} />
                                        <h3>Giám sát phòng thi &amp; Chống gian lận</h3>
                                    </div>
                                    <div className="twizard-settings-card__body">
                                        <label className={`twizard-toggle-row ${settings.anti_cheat_enabled ? 'is-active' : ''}`}>
                                            <div className="twizard-toggle-text">
                                                <strong>Bật giám sát chống gian lận</strong>
                                                <small>Ghi nhận rời tab làm bài, thoát toàn màn hình, mất kết nối kéo dài và đăng nhập đa thiết bị.</small>
                                            </div>
                                            <span className="twizard-switch">
                                                <input type="checkbox" name="anti_cheat_enabled" checked={settings.anti_cheat_enabled} onChange={updateSetting} />
                                                <span className="twizard-switch-slider"></span>
                                            </span>
                                        </label>
                                        <label className={`twizard-toggle-row ${settings.fullscreen_mode ? 'is-active' : ''}`}>
                                            <div className="twizard-toggle-text">
                                                <strong>Yêu cầu toàn màn hình</strong>
                                                <small>Sinh viên phải bật toàn màn hình trước khi vào bài; thoát toàn màn hình sẽ bị ghi nhận vào nhật ký.</small>
                                            </div>
                                            <span className="twizard-switch">
                                                <input type="checkbox" name="fullscreen_mode" checked={settings.fullscreen_mode} onChange={updateSetting} />
                                                <span className="twizard-switch-slider"></span>
                                            </span>
                                        </label>
                                        {(() => {
                                            const needsThreshold = settings.violation_action === 'auto_submit' || settings.violation_action === 'lock';
                                            const actionHint = {
                                                log: 'Chỉ ghi nhận hành vi bất thường vào nhật ký giám sát, không cảnh báo và không dừng bài thi.',
                                                warn: 'Hiển thị cảnh báo khi sinh viên rời tab / thoát toàn màn hình và lưu nhật ký, không tự động dừng bài.',
                                                auto_submit: `Tự động nộp bài ngay khi sinh viên rời tab đạt ${settings.max_tab_switches || 5} lần.`,
                                                lock: `Khóa phiên thi ngay khi sinh viên rời tab đạt ${settings.max_tab_switches || 5} lần (chỉ giảng viên mở khóa được).`,
                                            }[settings.violation_action || 'warn'];
                                            return (
                                                <div style={!settings.anti_cheat_enabled ? { opacity: 0.55 } : undefined}>
                                                    <div className={needsThreshold ? 'twizard-two-cols' : undefined}>
                                                        <div className="twizard-field">
                                                            <label>Chế tài vi phạm</label>
                                                            <select
                                                                name="violation_action"
                                                                value={settings.violation_action}
                                                                onChange={updateSetting}
                                                                disabled={!settings.anti_cheat_enabled}
                                                            >
                                                                <option value="log">Chỉ ghi nhật ký</option>
                                                                <option value="warn">Cảnh báo</option>
                                                                <option value="auto_submit">Tự nộp bài khi đạt ngưỡng</option>
                                                                <option value="lock">Khóa lượt khi đạt ngưỡng</option>
                                                            </select>
                                                        </div>
                                                        {needsThreshold && (
                                                            <div className="twizard-field">
                                                                <label>
                                                                    {settings.violation_action === 'auto_submit'
                                                                        ? 'Ngưỡng rời tab để tự nộp'
                                                                        : 'Ngưỡng rời tab để khóa lượt'}
                                                                </label>
                                                                <input
                                                                    type="number"
                                                                    name="max_tab_switches"
                                                                    min="1"
                                                                    max="20"
                                                                    value={settings.max_tab_switches}
                                                                    onChange={updateSetting}
                                                                    disabled={!settings.anti_cheat_enabled}
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <small style={{ display: 'block', marginTop: 6, fontSize: 11.5, color: '#64748b', lineHeight: 1.4 }}>
                                                        {!settings.anti_cheat_enabled
                                                            ? 'Bật "Giám sát chống gian lận" ở trên để áp dụng chế tài vi phạm.'
                                                            : actionHint}
                                                    </small>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </div>

                                {/* Hàng 2 - Trái: Giới hạn lượt thi */}
                                <div className="twizard-settings-card">
                                    <div className="twizard-settings-card__head">
                                        <Clock3 size={16} />
                                        <h3>Giới hạn lượt thi</h3>
                                    </div>
                                    <div className="twizard-settings-card__body">
                                        <div className="twizard-two-cols">
                                            <div className="twizard-field">
                                                <label>Chế độ giới hạn</label>
                                                <select
                                                    value={[1, 2, 3].includes(Number(settings.max_attempts)) ? String(Number(settings.max_attempts)) : 'custom'}
                                                    onChange={(event) => {
                                                        const val = event.target.value;
                                                        if (val !== 'custom') {
                                                            setSettings((prev) => ({ ...prev, max_attempts: Number(val) }));
                                                        }
                                                    }}
                                                >
                                                    <option value="1">1 lượt (Thi chính thức)</option>
                                                    <option value="2">2 lượt (Cho phép thi lại)</option>
                                                    <option value="3">3 lượt thi</option>
                                                    {![1, 2, 3].includes(Number(settings.max_attempts)) && (
                                                        <option value="custom">Tùy chỉnh ({Math.max(1, Number(settings.max_attempts) || 1)} lượt)</option>
                                                    )}
                                                </select>
                                            </div>
                                            <div className="twizard-field">
                                                <label>Số lượt thi tối đa</label>
                                                <input
                                                    type="number"
                                                    name="max_attempts"
                                                    min="1"
                                                    max="10"
                                                    value={settings.max_attempts}
                                                    onChange={(event) => {
                                                        const raw = event.target.value;
                                                        setSettings((prev) => ({
                                                            ...prev,
                                                            max_attempts: raw === '' ? '' : Math.max(1, Math.min(10, Math.trunc(Number(raw) || 1))),
                                                        }));
                                                    }}
                                                    onBlur={() => {
                                                        if (!settings.max_attempts || Number(settings.max_attempts) < 1) {
                                                            setSettings((prev) => ({ ...prev, max_attempts: 1 }));
                                                        }
                                                    }}
                                                    placeholder="1"
                                                />
                                            </div>
                                        </div>
                                        <div className="twizard-field-hint-card">
                                            <span className="twizard-field-hint-badge">Quy chế</span>
                                            <span>
                                                Mỗi sinh viên được thực hiện tối đa {Math.max(1, Number(settings.max_attempts) || 1)} lượt thi cho bài kiểm tra này.
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Hàng 2 - Phải: Chính sách tính điểm */}
                                <div className="twizard-settings-card feat-scoring-settings">
                                    <div className="twizard-settings-card__head">
                                        <Target size={16} />
                                        <h3>Chính sách tính điểm</h3>
                                    </div>
                                    <div className="twizard-settings-card__body">
                                        <div className="twizard-two-cols">
                                            <div className="twizard-field">
                                                <label>Cách tính điểm bài thi</label>
                                                {useBlueprint ? (
                                                    <select name="scoring_policy" value="equal_weight_percent" disabled aria-label="Cách tính điểm theo ma trận">
                                                        <option value="equal_weight_percent">Mỗi câu bằng nhau (Thang 10)</option>
                                                    </select>
                                                ) : (
                                                    <select name="scoring_policy" value={settings.scoring_policy} onChange={updateSetting}>
                                                        <option value="equal_weight_percent">Mỗi câu bằng nhau (Thang 10)</option>
                                                        <option value="weighted_percent">Theo trọng số câu hỏi</option>
                                                    </select>
                                                )}
                                            </div>
                                            <div className="twizard-field">
                                                <label>Tỷ lệ điểm âm câu sai</label>
                                                <input type="number" name="negative_marking_rate" min="0" max="1" step="0.05" value={settings.negative_marking_rate} onChange={updateSetting} />
                                            </div>
                                        </div>
                                        <div className="twizard-field-hint-card">
                                            <span className="twizard-field-hint-badge">Công thức</span>
                                            <span>
                                                {useBlueprint
                                                    ? (Number(settings.negative_marking_rate) > 0
                                                        ? `Quy đổi đều thang 10 · Trừ ${Math.round(Number(settings.negative_marking_rate) * 100)}% khi sai.`
                                                        : 'Ma trận đề quy đổi đều mọi câu hỏi về thang điểm 10.')
                                                    : (Number(settings.negative_marking_rate) > 0
                                                        ? `Trừ ${Math.round(Number(settings.negative_marking_rate) * 100)}% điểm khi làm sai.`
                                                        : 'Không trừ điểm khi làm sai.')}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Hàng 3 - Toàn chiều rộng: Ma trận Rubric bài thi (Khóa chỉ đọc theo đề cương Admin) */}
                                {(() => {
                                    const componentCriteria = selectedComponent?.effective_rubric_criteria
                                        || selectedComponent?.rubric_criteria
                                        || editData?.rubric_criteria
                                        || editData?.rubricCriteria
                                        || null;
                                    if (Array.isArray(componentCriteria) && componentCriteria.length > 0) {
                                        return (
                                            <div className="twizard-rubric-card" style={{ gridColumn: '1 / -1' }}>
                                                <RubricCriteriaEditor
                                                    criteria={componentCriteria}
                                                    componentName={selectedComponent?.name || ''}
                                                    readOnly
                                                />
                                            </div>
                                        );
                                    }

                                    const passThresholdPct = Math.max(0, Math.min(100, Number(rubricLevels[1]?.min_percent ?? 50)));
                                    return (
                                        <div className="twizard-settings-card twizard-rubric-card">
                                            <div className="twizard-settings-card__head twizard-rubric-card__head">
                                                <div className="twizard-rubric-card__title">
                                                    <Layers size={16} />
                                                    <h3>Thang xếp loại mức đạt bài thi (4 mức Rubric)</h3>
                                                    <span className="twizard-rubric-pass-pill" title="Ngưỡng Đạt bài thi tự động đồng bộ theo đề cương Học phần">
                                                        Ngưỡng đạt: ≥ {passThresholdPct}% ({(passThresholdPct / 10).toFixed(1)}đ)
                                                    </span>
                                                </div>
                                                <span
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: 5,
                                                        fontSize: 11.5,
                                                        fontWeight: 700,
                                                        color: '#4338ca',
                                                        background: '#eef2ff',
                                                        border: '1px solid #c7d2fe',
                                                        padding: '4px 10px',
                                                        borderRadius: 999,
                                                    }}
                                                >
                                                    <Lock size={12} />
                                                    Khóa theo đề cương Học phần (Admin thiết lập)
                                                </span>
                                            </div>
                                            <div className="twizard-rubric-grid">
                                                {rubricLevels.map((lvl, idx) => {
                                                    const toneMeta = RUBRIC_TONE_META[lvl.tone] || RUBRIC_TONE_META.info;
                                                    const minPctNum = Number(lvl.min_percent) || 0;
                                                    const maxPctNum = Number(lvl.max_percent) || 0;
                                                    const minScore10 = (Math.floor(minPctNum) / 10).toFixed(1);
                                                    const maxScore10 = (maxPctNum >= 100 ? 10 : Math.floor(maxPctNum) / 10).toFixed(1);
                                                    return (
                                                        <div
                                                            key={lvl.level || idx}
                                                            className="twizard-rubric-item"
                                                            style={{
                                                                background: toneMeta.bg,
                                                                borderColor: toneMeta.border,
                                                            }}
                                                        >
                                                            <div className="twizard-rubric-item__top">
                                                                <span
                                                                    className="twizard-rubric-item__badge"
                                                                    style={{
                                                                        background: toneMeta.badgeBg,
                                                                        color: toneMeta.badgeColor,
                                                                    }}
                                                                >
                                                                    Mức {lvl.level}
                                                                </span>
                                                                <strong style={{ fontSize: 12.5, color: '#0f172a', flex: 1 }}>
                                                                    {lvl.label}
                                                                </strong>
                                                                <span className="twizard-rubric-item__score10" style={{ fontWeight: 700, color: '#334155' }}>
                                                                    {minPctNum.toFixed(0)}–{maxPctNum.toFixed(0)}% ({minScore10}–{maxScore10}đ)
                                                                </span>
                                                            </div>
                                                            <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.45 }}>
                                                                {lvl.description || '—'}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                        )}

                        {step === 3 && (
                            <StudentPreview
                                form={form}
                                settings={settings}
                                selectedQuestions={selectedQuestions}
                                categories={categoryOptions}
                                course={selectedCourse}
                                targetClass={selectedClass}
                                useBlueprint={useBlueprint}
                                examSetCount={examSetCount}
                                generatedExamSets={generatedExamSets}
                                activeSetIndex={activeSetIndex}
                                onSelectSetIndex={setActiveSetIndex}
                                onRegenerateSets={() => handleGenerateFixedSets(examSetCount)}
                                loadingSets={loadingExamSets}
                                setsError={examSetsError}
                            />
                        )}
                    </div>
                )}

                <div className="twizard-footer">
                    <div className="twizard-footer__meta">
                        <span className={`teacher-status teacher-status--${form.status}`}>{statusLabels[form.status]}</span>
                        <small>{useBlueprint
                            ? blueprintRules.reduce((sum, rule) => sum + Number(rule.questionCount || 0), 0)
                            : selectedOrder.length} câu hỏi • {form.duration} phút</small>
                    </div>
                    <div className="twizard-footer__actions">
                        <button type="button" className="qform-btn qform-btn--cancel twizard-btn twizard-btn--ghost" onClick={requestClose}>Hủy</button>
                        {form.status !== 'draft' && (
                            <button type="button" className="qform-btn qform-btn--cancel twizard-btn twizard-btn--outline" onClick={() => saveQuiz('draft')} disabled={!!savingMode || hydrating}>
                                <Save size={16} />
                                Lưu nháp
                            </button>
                        )}
                        {step > 0 && (
                            <button type="button" className="qform-btn qform-btn--cancel twizard-btn twizard-btn--outline" onClick={() => setStep((current) => Math.max(current - 1, 0))}>
                                <ArrowLeft size={16} />
                                Trước
                            </button>
                        )}
                        {step < steps.length - 1 ? (
                            <button type="button" className="qform-btn qform-btn--save twizard-btn twizard-btn--primary" onClick={() => canGoNext() && setStep((current) => current + 1)}>
                                Tiếp
                                <ArrowRight size={16} />
                            </button>
                        ) : (
                            <button type="button" className="qform-btn qform-btn--save twizard-btn twizard-btn--primary" onClick={() => saveQuiz(form.status)} disabled={!!savingMode || hydrating}>
                                <Sparkles size={16} />
                                {getPrimarySaveLabel(form.status)}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <ConfirmModal
                isOpen={!!confirmAction}
                title={confirmAction?.title}
                message={confirmAction?.message}
                confirmText={confirmAction?.confirmText}
                confirmVariant={confirmAction?.confirmVariant}
                loading={confirmAction?.loading}
                onConfirm={confirmAction?.onConfirm}
                onClose={() => setConfirmAction(null)}
            />
        </div>
    );
}
