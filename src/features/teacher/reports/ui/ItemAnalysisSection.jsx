import { Fragment, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
    Activity,
    AlertTriangle,
    BarChart3,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleHelp,
    Clock,
    Edit3,
    Info,
    Loader2,
    ShieldCheck,
    SlidersHorizontal,
    Target,
} from 'lucide-react';
import {
    CartesianGrid,
    Cell,
    ReferenceLine,
    ResponsiveContainer,
    Scatter,
    ScatterChart,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { getQuizItemAnalysis } from '../api/reportsApi';
import { getQuestion } from '@/features/teacher/question-bank/api/questionsApi';
import { getCategories } from '@/features/teacher/shared/api/categoriesApi';
import QuestionFormModal from '@/features/teacher/question-bank/ui/QuestionFormModal';
import MathRenderer from '@/shared/ui/MathRenderer';
import ExamQualitySummary from './ExamQualitySummary';

const ITEMS_PAGE_SIZE = 15;

const DIFFICULTY_LABELS = {
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
};

function evaluateItemVerdict(item, hideDiscrimination) {
    const answeredCount = Number(item?.answered_count || 0);
    const alertsCount = Number(item?.distractorAlertsCount || 0);
    const hasMismatch = Boolean(item?.difficultyMismatch);
    const discValue = Number(item?.discriminationIndex || 0);

    if (hideDiscrimination) {
        if (alertsCount > 0 || hasMismatch) {
            return {
                label: alertsCount > 0 ? 'Lỗi nhiễu' : 'Lệch độ khó',
                hint: alertsCount > 0 ? 'Có phương án nhiễu không hiệu quả hoặc hút nhóm giỏi' : 'Độ khó thực tế lệch so với độ khó thiết kế',
                tone: 'warning',
                needsAttention: true,
            };
        }
        return { label: 'Chưa đủ mẫu', hint: 'Cần tối thiểu 10 bài nộp để kết luận đầy đủ', tone: 'neutral', needsAttention: false };
    }

    if (answeredCount < 5) {
        return {
            label: alertsCount > 0 ? 'Lỗi nhiễu' : 'Ít lượt làm',
            hint: alertsCount > 0 ? 'Có phương án nhiễu cần rà soát' : 'Số sinh viên gặp câu hỏi này còn ít (< 5)',
            tone: alertsCount > 0 ? 'warning' : 'neutral',
            needsAttention: alertsCount > 0 || hasMismatch,
        };
    }

    if (discValue < 0) return { label: 'Bất thường', hint: 'Độ phân biệt âm (nhóm yếu làm đúng nhiều hơn nhóm giỏi)', tone: 'danger', needsAttention: true };
    if (discValue < 0.2) return { label: 'Cần xem lại', hint: 'Độ phân biệt thấp (D < 0.20)', tone: 'warning', needsAttention: true };
    if (alertsCount > 0 && hasMismatch) return { label: 'Cần chỉnh sửa', hint: 'Vừa có lỗi phương án nhiễu vừa lệch độ khó thiết kế', tone: 'danger', needsAttention: true };
    if (alertsCount > 0) return { label: 'Lỗi nhiễu', hint: 'Có phương án nhiễu không hiệu quả hoặc hút nhóm giỏi', tone: 'warning', needsAttention: true };
    if (hasMismatch) return { label: 'Lệch độ khó', hint: 'Độ khó thực tế lệch so với độ khó thiết kế', tone: 'warning', needsAttention: true };
    if (discValue >= 0.4) return { label: 'Tốt', hint: 'Độ phân biệt tốt, không lỗi nhiễu và đúng độ khó thiết kế', tone: 'good', needsAttention: false };
    return { label: 'Chấp nhận', hint: 'Câu hỏi ở mức chấp nhận được', tone: 'info', needsAttention: false };
}

function mismatchLabel(code) {
    if (code === 'harder_than_designed') return 'Khó hơn thiết kế';
    if (code === 'easier_than_designed') return 'Dễ hơn thiết kế';
    return null;
}

function distractorFlagMeta(flag) {
    if (flag === 'attracts_upper') return { label: 'Hút nhóm giỏi', tone: 'danger' };
    if (flag === 'non_functioning') return { label: 'Nhiễu chết (<5%)', tone: 'warning' };
    return null;
}

export default function ItemAnalysisSection({
    quizId,
    isAdminView = false,
    initialAnalysis = null,
    onAnalysisChange,
}) {
    const [analysis, setAnalysis] = useState(initialAnalysis);
    const [error, setError] = useState('');
    const [expandedIds, setExpandedIds] = useState({});
    const [issueFilter, setIssueFilter] = useState('all'); // 'all' | 'attention'
    const [itemPage, setItemPage] = useState(1);
    const [editingQuestion, setEditingQuestion] = useState(null);
    const [loadingEditId, setLoadingEditId] = useState(null);
    const [categories, setCategories] = useState([]);
    const [updatedQuestionIds, setUpdatedQuestionIds] = useState({});

    useEffect(() => {
        if (initialAnalysis) {
            setAnalysis(initialAnalysis);
            setError('');
        }
    }, [initialAnalysis]);

    useEffect(() => {
        let active = true;
        setExpandedIds({});
        setIssueFilter('all');
        setItemPage(1);
        setEditingQuestion(null);
        setUpdatedQuestionIds({});
        if (initialAnalysis) {
            setAnalysis(initialAnalysis);
            setError('');
            return undefined;
        }
        setAnalysis(null);
        getQuizItemAnalysis(quizId)
            .then((response) => {
                if (active) {
                    setAnalysis(response);
                    setError('');
                    onAnalysisChange?.(response);
                }
            })
            .catch((requestError) => {
                if (active) setError(requestError.message);
            });
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [quizId]);

    const items = useMemo(() => (Array.isArray(analysis?.data) ? analysis.data : []), [analysis]);
    const sampleInfo = analysis?.sampleInfo || {
        status: Number(analysis?.attemptsCount || 0) < 10 ? 'too_small' : (Number(analysis?.attemptsCount || 0) < 30 ? 'small' : 'adequate'),
        hideDiscrimination: Number(analysis?.attemptsCount || 0) < 10,
        warning: null,
    };
    const hideDiscrimination = Boolean(sampleInfo.hideDiscrimination);
    const examStats = analysis?.examStats || null;

    const attentionCount = useMemo(
        () => items.filter((item) => evaluateItemVerdict(item, hideDiscrimination).needsAttention).length,
        [items, hideDiscrimination]
    );

    const visibleItems = useMemo(() => {
        if (issueFilter !== 'attention') return items;
        return items.filter((item) => evaluateItemVerdict(item, hideDiscrimination).needsAttention);
    }, [items, issueFilter, hideDiscrimination]);

    const itemTotalPages = Math.max(1, Math.ceil(visibleItems.length / ITEMS_PAGE_SIZE));
    const safeItemPage = Math.min(itemPage, itemTotalPages);
    const pagedItems = useMemo(() => {
        const start = (safeItemPage - 1) * ITEMS_PAGE_SIZE;
        return visibleItems.slice(start, start + ITEMS_PAGE_SIZE);
    }, [visibleItems, safeItemPage]);

    const timeCorrelation = analysis?.timeScoreCorrelation || null;
    const correlationPoints = Array.isArray(timeCorrelation?.points) ? timeCorrelation.points : [];
    const contentHidden = Boolean(analysis?.contentHidden);
    const canEditQuestions = Boolean(analysis?.canEditQuestions ?? isAdminView) && !contentHidden;
    const tableColSpan = canEditQuestions ? 6 : 5;

    const toggleExpand = (id) => {
        setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const handleOpenEditQuestion = async (event, questionId) => {
        event.stopPropagation();
        if (!questionId || loadingEditId) return;
        setLoadingEditId(questionId);
        try {
            const [qRes, catRes] = await Promise.all([
                getQuestion(questionId),
                categories.length === 0 ? getCategories().catch(() => ({ data: [] })) : Promise.resolve(null),
            ]);
            if (catRes?.data) {
                setCategories(catRes.data);
            }
            const questionData = qRes?.data || qRes;
            if (!questionData?.id) {
                toast.error('Không tìm thấy câu hỏi gốc trong ngân hàng đề (có thể câu hỏi đã bị xóa).');
                return;
            }
            setEditingQuestion(questionData);
        } catch (err) {
            toast.error(err.message || 'Không thể tải dữ liệu câu hỏi để chỉnh sửa.');
        } finally {
            setLoadingEditId(null);
        }
    };

    const handleQuestionSaved = async () => {
        const savedId = editingQuestion?.id;
        setEditingQuestion(null);
        if (!savedId) return;
        setUpdatedQuestionIds((prev) => ({ ...prev, [savedId]: true }));
        try {
            const freshRes = await getQuestion(savedId);
            const fresh = freshRes?.data || freshRes;
            if (fresh?.id) {
                setAnalysis((prev) => {
                    if (!prev || !Array.isArray(prev.data)) return prev;
                    const next = {
                        ...prev,
                        data: prev.data.map((row) => (
                            Number(row.id) === Number(savedId)
                                ? {
                                    ...row,
                                    content: fresh.content || row.content,
                                    difficulty: fresh.difficulty || row.difficulty,
                                }
                                : row
                        )),
                    };
                    onAnalysisChange?.(next);
                    return next;
                });
            }
        } catch {
            // Đã lưu thành công trong QuestionFormModal; giữ nguyên bảng hiện tại nếu refetch nhẹ lỗi.
        }
    };

    if (error) {
        return (
            <div className="teacher-analysis-state is-error">
                <AlertTriangle size={21} />
                <span>Không thể tải phân tích câu hỏi: {error}</span>
            </div>
        );
    }
    if (!analysis) {
        return (
            <section className="teacher-item-analysis" aria-busy="true" aria-label="Đang tải phân tích câu hỏi">
                <div className="teacher-overview-skeleton-row" style={{ marginBottom: 14 }}>
                    <div className="teacher-overview-skeleton" style={{ minHeight: 74 }} />
                    <div className="teacher-overview-skeleton" style={{ minHeight: 74 }} />
                    <div className="teacher-overview-skeleton" style={{ minHeight: 74 }} />
                    <div className="teacher-overview-skeleton" style={{ minHeight: 74 }} />
                </div>
                <div className="teacher-overview-skeleton" style={{ minHeight: 280, borderRadius: 12 }} />
            </section>
        );
    }

    const kr20Value = examStats?.kr20;
    const kr20Display = kr20Value !== null && kr20Value !== undefined ? Number(kr20Value).toFixed(2) : '—';

    return (
        <section className="teacher-item-analysis">
            {/* Cảnh báo cỡ mẫu nhỏ theo chuẩn khảo thí 2.6.7 */}
            {sampleInfo.warning && (
                <div
                    className={`teacher-analysis-sample-banner is-${sampleInfo.status === 'too_small' ? 'warn' : 'info'}`}
                    role="status"
                >
                    {sampleInfo.status === 'too_small' ? (
                        <AlertTriangle size={16} aria-hidden="true" />
                    ) : (
                        <Info size={16} aria-hidden="true" />
                    )}
                    <span>{sampleInfo.warning}</span>
                </div>
            )}

            {/* Thanh Thống kê mô tả đề thi & Độ tin cậy KR-20 */}
            <div className="teacher-item-analysis__summary teacher-item-analysis__summary--quad">
                <div>
                    <BarChart3 size={19} />
                    <span>Lượt nộp phân tích</span>
                    <strong>{analysis.attemptsCount}</strong>
                    <small>Nhóm trên/dưới 27%: {analysis.cohortSize} SV</small>
                </div>

                <div>
                    <Target size={19} />
                    <span>Điểm TB / Trung vị (/10)</span>
                    <strong>
                        {examStats ? `${Number(examStats.mean10).toFixed(2)}` : '—'}
                    </strong>
                    <small>
                        {examStats ? `Trung vị: ${Number(examStats.median10).toFixed(2)}đ` : 'Hệ điểm 10'}
                    </small>
                </div>

                <div>
                    <Activity size={19} />
                    <span>Độ lệch chuẩn (SD)</span>
                    <strong>{examStats ? Number(examStats.sd10).toFixed(2) : '—'}</strong>
                    <small>
                        {examStats
                            ? `Thấp – Cao: ${Number(examStats.min10).toFixed(1)} – ${Number(examStats.max10).toFixed(1)}đ${examStats.q1_10 != null && examStats.q3_10 != null ? ` · Q1–Q3: ${Number(examStats.q1_10).toFixed(1)}–${Number(examStats.q3_10).toFixed(1)}` : ''}`
                            : 'Độ phân tán điểm'}
                    </small>
                </div>

                <div className={`teacher-analysis-kr20-card is-${examStats?.kr20Tone || 'neutral'}`}>
                    <ShieldCheck size={19} />
                    <span>Độ tin cậy (KR-20)</span>
                    <strong>{kr20Display}</strong>
                    <small>{examStats?.kr20Label || 'Cần ≥ 10 bài'}</small>
                </div>
            </div>

            {/* Biểu đồ Tương quan Thời gian làm bài vs. Điểm số */}
            {correlationPoints.length >= 2 && (
                <div className="teacher-score-distribution teacher-time-correlation-card" aria-label="Biểu đồ tương quan thời gian làm bài và điểm số">
                    <div className="teacher-time-correlation-head">
                        <div>
                            <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                <Clock size={16} style={{ color: '#2563eb' }} />
                                Tương quan Thời gian làm bài &amp; Điểm số
                            </h3>
                            <p>
                                Thời gian làm TB: <strong>{timeCorrelation.avgMinutes} phút</strong>
                                {timeCorrelation.durationMinutes > 0 ? ` / ${timeCorrelation.durationMinutes} phút quy định` : ''} · Mỗi điểm biểu diễn 1 bài nộp.
                            </p>
                        </div>
                        <div className="teacher-time-correlation-badges">
                            <span className="teacher-corr-legend is-normal"><i /> Bình thường</span>
                            <span className="teacher-corr-legend is-fast">
                                <i /> Làm siêu nhanh điểm cao ({timeCorrelation.fastHighCount || 0})
                            </span>
                            <span className="teacher-corr-legend is-pressure">
                                <i /> Sát giờ &amp; bỏ trống ({timeCorrelation.timePressureCount || 0})
                            </span>
                        </div>
                    </div>
                    <div style={{ width: '100%', height: 210 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <ScatterChart margin={{ top: 14, right: 18, left: -14, bottom: 8 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#e8edf3" />
                                <XAxis
                                    type="number"
                                    dataKey="minutes"
                                    name="Thời gian"
                                    unit="p"
                                    tick={{ fill: '#64748b', fontSize: 11 }}
                                />
                                <YAxis
                                    type="number"
                                    dataKey="score10"
                                    name="Điểm"
                                    domain={[0, 10]}
                                    tick={{ fill: '#64748b', fontSize: 11 }}
                                />
                                <Tooltip
                                    cursor={{ strokeDasharray: '3 3' }}
                                    formatter={(val, name) => (name === 'Điểm' ? [`${Number(val).toFixed(2)}/10`, 'Điểm'] : [`${val} phút`, 'Thời gian làm'])}
                                    contentStyle={{ borderRadius: 10, border: '1px solid #dbe3ee', fontSize: 12 }}
                                />
                                {timeCorrelation.durationMinutes > 0 && (
                                    <ReferenceLine
                                        x={timeCorrelation.durationMinutes}
                                        stroke="#94a3b8"
                                        strokeDasharray="4 4"
                                        label={{ value: `Giới hạn ${timeCorrelation.durationMinutes}p`, position: 'insideTopRight', fill: '#64748b', fontSize: 10 }}
                                    />
                                )}
                                <Scatter data={correlationPoints} isAnimationActive={false}>
                                    {correlationPoints.map((pt, idx) => (
                                        <Cell
                                            key={`corr-${pt.attemptId || idx}`}
                                            fill={
                                                pt.anomaly === 'fast_high'
                                                    ? '#ef4444'
                                                    : pt.anomaly === 'time_pressure'
                                                        ? '#f59e0b'
                                                        : '#2563eb'
                                            }
                                            fillOpacity={0.85}
                                        />
                                    ))}
                                </Scatter>
                            </ScatterChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {contentHidden ? (
                <ExamQualitySummary
                    items={items}
                    hideDiscrimination={hideDiscrimination}
                    attentionCount={attentionCount}
                />
            ) : (
            /* Bảng Phân tích từng câu hỏi + mở rộng Phương án nhiễu A/B/C/D */
            <div className="qbank-table-container teacher-analysis-table-wrap">
                <div className="teacher-analysis-table-headbar">
                    <div>
                        <h4>Phân tích chất lượng từng câu hỏi ({visibleItems.length}/{items.length} câu)</h4>
                        <p>Bấm vào từng câu hỏi để xem phân tích phương án nhiễu (A/B/C/D) và tỷ lệ chọn giữa nhóm cao – thấp.</p>
                    </div>
                    <div className="teacher-analysis-filter-pills" role="tablist" aria-label="Lọc câu hỏi phân tích">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={issueFilter === 'all'}
                            className={`teacher-analysis-filter-pill ${issueFilter === 'all' ? 'is-active' : ''}`}
                            onClick={() => {
                                setIssueFilter('all');
                                setItemPage(1);
                            }}
                        >
                            <span>Tất cả</span>
                            <b>{items.length}</b>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={issueFilter === 'attention'}
                            className={`teacher-analysis-filter-pill is-warn ${issueFilter === 'attention' ? 'is-active' : ''}`}
                            onClick={() => {
                                setIssueFilter('attention');
                                setItemPage(1);
                            }}
                        >
                            <SlidersHorizontal size={12} aria-hidden="true" />
                            <span>Cần rà soát</span>
                            <b>{attentionCount}</b>
                        </button>
                    </div>
                </div>

                <table className="qbank-table teacher-analysis-table">
                    <thead>
                        <tr>
                            <th>Câu hỏi &amp; CLO</th>
                            <th className="is-center">Đã làm</th>
                            <th className="is-center">
                                <span className="teacher-analysis-help">
                                    Độ khó (p)
                                    <button type="button" aria-label="Giải thích chỉ số độ khó p">
                                        <CircleHelp size={14} aria-hidden="true" />
                                        <span role="tooltip">
                                            p là tỷ lệ sinh viên trả lời đúng (p càng cao = câu càng dễ). Trên 75%: Dễ; 35%–75%: Trung bình; dưới 35%: Khó.
                                        </span>
                                    </button>
                                </span>
                            </th>
                            <th className="is-center">
                                <span className="teacher-analysis-help">
                                    Độ phân biệt (D)
                                    <button type="button" aria-label="Giải thích chỉ số độ phân biệt">
                                        <CircleHelp size={14} aria-hidden="true" />
                                        <span role="tooltip">
                                            Chỉ số cho biết câu hỏi phân tách nhóm sinh viên có kết quả cao và thấp tốt đến đâu. Từ 0,40 thường được xem là tốt.
                                        </span>
                                    </button>
                                </span>
                            </th>
                            <th className="is-center">Nhận định</th>
                            {canEditQuestions && <th className="is-center">Thao tác</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {pagedItems.map((item, index) => {
                            const questionNumber = (safeItemPage - 1) * ITEMS_PAGE_SIZE + index + 1;
                            const distractors = Array.isArray(item.distractors) ? item.distractors : [];
                            const hasDistractors = distractors.length > 0;
                            const isExpanded = Boolean(expandedIds[item.id]);
                            const pPercent = Math.round(Number(item.difficultyIndex || 0) * 100);
                            const designedLabel = DIFFICULTY_LABELS[item.difficulty] || 'Trung bình';
                            const mismatch = mismatchLabel(item.difficultyMismatch);
                            const discValue = Number(item.discriminationIndex || 0);
                            const verdict = evaluateItemVerdict(item, hideDiscrimination);
                            const cloCodes = Array.isArray(item.cloCodes) ? item.cloCodes : [];
                            const alertsCount = Number(item.distractorAlertsCount || 0);

                            return (
                                <Fragment key={item.id}>
                                    <tr
                                        className={`teacher-analysis-row ${hasDistractors ? 'is-expandable' : ''} ${isExpanded ? 'is-expanded' : ''}`}
                                        onClick={() => hasDistractors && toggleExpand(item.id)}
                                    >
                                        <td data-label="Câu hỏi & CLO">
                                            <div className="teacher-analysis-qcell">
                                                <div className="teacher-analysis-qcell__meta">
                                                    <span className="teacher-analysis-qnum">Câu {questionNumber}</span>
                                                    {cloCodes.map((code) => (
                                                        <span key={code} className="teacher-analysis-clo-pill">{code}</span>
                                                    ))}
                                                    {alertsCount > 0 && (
                                                        <span className="teacher-analysis-alert-pill">
                                                            {alertsCount} lỗi nhiễu
                                                        </span>
                                                    )}
                                                    {updatedQuestionIds[item.id] && (
                                                        <span className="teacher-analysis-updated-pill">
                                                            Đã sửa kho đề
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="teacher-analysis-qtext">
                                                    <MathRenderer content={item.content} inline />
                                                </div>
                                                {hasDistractors && (
                                                    <button
                                                        type="button"
                                                        className="teacher-analysis-expand-btn"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            toggleExpand(item.id);
                                                        }}
                                                        aria-expanded={isExpanded}
                                                    >
                                                        {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                                                        <span>
                                                            {isExpanded ? 'Ẩn phân tích phương án' : `Xem ${distractors.length} phương án A–${distractors[distractors.length - 1]?.letter || 'D'}`}
                                                        </span>
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                        <td data-label="Đã làm" className="is-center">
                                            <span className="teacher-analysis-num">{item.answered_count}</span>
                                        </td>
                                        <td data-label="Độ khó (Thiết kế / Thực tế)" className="is-center">
                                            <div className="teacher-analysis-diff-cell">
                                                <strong>{pPercent}%</strong>
                                                <span className="teacher-analysis-designed-tag">
                                                    Gán: {designedLabel}
                                                </span>
                                                {mismatch && (
                                                    <span className="teacher-analysis-mismatch-tag">{mismatch}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td data-label="Độ phân biệt (D)" className="is-center">
                                            {hideDiscrimination ? (
                                                <span className="teacher-analysis-muted-val" title="Cần tối thiểu 10 lượt nộp bài để tính độ phân biệt tin cậy">
                                                    — <small>(N&lt;10)</small>
                                                </span>
                                            ) : (
                                                <span className="teacher-analysis-num">{discValue.toFixed(2)}</span>
                                            )}
                                        </td>
                                        <td data-label="Nhận định" className="is-center">
                                            <span
                                                className={`teacher-analysis-badge is-${verdict.tone}`}
                                                title={verdict.hint || verdict.label}
                                            >
                                                {verdict.label}
                                            </span>
                                        </td>
                                        {canEditQuestions && (
                                            <td data-label="Thao tác" className="is-center">
                                                <button
                                                    type="button"
                                                    className={`teacher-analysis-edit-btn ${verdict.needsAttention ? 'is-priority' : ''}`}
                                                    onClick={(e) => handleOpenEditQuestion(e, item.id)}
                                                    disabled={loadingEditId === item.id}
                                                    title="Chỉnh sửa trực tiếp câu hỏi này trong ngân hàng đề"
                                                >
                                                    {loadingEditId === item.id ? (
                                                        <Loader2 size={13} className="teacher-spin" />
                                                    ) : (
                                                        <Edit3 size={13} />
                                                    )}
                                                    <span>Sửa</span>
                                                </button>
                                            </td>
                                        )}
                                    </tr>

                                    {isExpanded && hasDistractors && (
                                        <tr className="teacher-analysis-distractor-row">
                                            <td colSpan={tableColSpan}>
                                                <div className="teacher-analysis-distractor-panel">
                                                    <div className="teacher-analysis-distractor-panel__head">
                                                        <strong>Phân tích phương án nhiễu</strong>
                                                        <span>
                                                            {item.answered_count} lượt trả lời
                                                            {!hideDiscrimination ? ' · So sánh Nhóm cao (27%) vs Nhóm thấp (27%)' : ''}
                                                        </span>
                                                    </div>
                                                    <div className="teacher-analysis-distractor-list">
                                                        {distractors.map((opt) => (
                                                            <div
                                                                key={opt.optionId || opt.letter}
                                                                className={`teacher-analysis-distractor-item ${opt.isCorrect ? 'is-correct' : ''} ${opt.flags?.length ? 'has-flag' : ''}`}
                                                            >
                                                                <div className="teacher-analysis-distractor-item__top">
                                                                    <div className="teacher-analysis-distractor-item__label">
                                                                        <span className={`teacher-analysis-opt-letter ${opt.isCorrect ? 'is-correct' : ''}`}>
                                                                            {opt.letter}
                                                                        </span>
                                                                        <span className="teacher-analysis-opt-text">
                                                                            <MathRenderer content={opt.text} inline />
                                                                        </span>
                                                                    </div>
                                                                    <div className="teacher-analysis-distractor-item__badges">
                                                                        {opt.isCorrect && (
                                                                            <span className="teacher-analysis-opt-badge is-correct">
                                                                                <CheckCircle2 size={11} /> Đáp án đúng
                                                                            </span>
                                                                        )}
                                                                        {(opt.flags || []).map((flag) => {
                                                                            const fm = distractorFlagMeta(flag);
                                                                            if (!fm) return null;
                                                                            return (
                                                                                <span key={flag} className={`teacher-analysis-opt-badge is-${fm.tone}`}>
                                                                                    {fm.label}
                                                                                </span>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                </div>

                                                                <div className="teacher-analysis-distractor-item__bar-row">
                                                                    <div className="teacher-analysis-distractor-track" aria-hidden="true">
                                                                        <div
                                                                            className={`teacher-analysis-distractor-fill ${opt.isCorrect ? 'is-correct' : ''}`}
                                                                            style={{ width: `${Math.min(100, Math.max(0, opt.selectRate))}%` }}
                                                                        />
                                                                    </div>
                                                                    <strong className="teacher-analysis-distractor-pct">
                                                                        {opt.selectRate}% ({opt.selectedCount} SV)
                                                                    </strong>
                                                                    {!hideDiscrimination && (
                                                                        <small className="teacher-analysis-distractor-cohort">
                                                                            Cao: {opt.upperRate}% · Thấp: {opt.lowerRate}%
                                                                        </small>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            );
                        })}
                        {visibleItems.length === 0 && (
                            <tr>
                                <td colSpan={tableColSpan} className="teacher-live-empty">
                                    {issueFilter === 'attention'
                                        ? 'Không có câu hỏi nào bị gắn cờ cần rà soát.'
                                        : 'Chưa có dữ liệu câu trả lời để phân tích.'}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>

                {visibleItems.length > ITEMS_PAGE_SIZE && (
                    <div className="teacher-report-pagination">
                        <span className="teacher-report-pagination__info">
                            Hiển thị {(safeItemPage - 1) * ITEMS_PAGE_SIZE + 1}–{Math.min(safeItemPage * ITEMS_PAGE_SIZE, visibleItems.length)} / {visibleItems.length} câu hỏi
                        </span>
                        <button
                            type="button"
                            disabled={safeItemPage <= 1}
                            onClick={() => setItemPage((p) => Math.max(1, p - 1))}
                            aria-label="Trang câu hỏi trước"
                        >
                            <ChevronLeft size={14} />
                        </button>
                        <span className="is-active">{safeItemPage} / {itemTotalPages}</span>
                        <button
                            type="button"
                            disabled={safeItemPage >= itemTotalPages}
                            onClick={() => setItemPage((p) => Math.min(itemTotalPages, p + 1))}
                            aria-label="Trang câu hỏi sau"
                        >
                            <ChevronRight size={14} />
                        </button>
                    </div>
                )}
            </div>
            )}

            {editingQuestion && (
                <QuestionFormModal
                    editData={editingQuestion}
                    categories={categories}
                    onClose={() => setEditingQuestion(null)}
                    onSaved={handleQuestionSaved}
                />
            )}
        </section>
    );
}
