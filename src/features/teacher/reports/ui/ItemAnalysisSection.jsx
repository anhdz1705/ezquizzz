import { Fragment, useEffect, useMemo, useState } from 'react';
import {
    Activity,
    AlertTriangle,
    BarChart3,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    CircleHelp,
    Info,
    Loader2,
    ShieldCheck,
    SlidersHorizontal,
    Target,
} from 'lucide-react';
import { getQuizItemAnalysis } from '../api/reportsApi';

const DIFFICULTY_LABELS = {
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
};

function discriminationMeta(value) {
    if (value >= 0.4) return { label: 'Tốt', tone: 'good' };
    if (value >= 0.2) return { label: 'Chấp nhận', tone: 'info' };
    if (value >= 0) return { label: 'Cần xem lại', tone: 'warning' };
    return { label: 'Bất thường', tone: 'danger' };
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

export default function ItemAnalysisSection({ quizId }) {
    const [analysis, setAnalysis] = useState(null);
    const [error, setError] = useState('');
    const [expandedIds, setExpandedIds] = useState({});
    const [issueFilter, setIssueFilter] = useState('all'); // 'all' | 'attention'

    useEffect(() => {
        let active = true;
        setExpandedIds({});
        setIssueFilter('all');
        getQuizItemAnalysis(quizId)
            .then((response) => {
                if (active) {
                    setAnalysis(response);
                    setError('');
                }
            })
            .catch((requestError) => {
                if (active) setError(requestError.message);
            });
        return () => { active = false; };
    }, [quizId]);

    const maximumBucket = useMemo(() => Math.max(
        1,
        ...(analysis?.scoreDistribution || []).map((bucket) => Number(bucket.count || 0))
    ), [analysis]);

    const items = useMemo(() => (Array.isArray(analysis?.data) ? analysis.data : []), [analysis]);
    const sampleInfo = analysis?.sampleInfo || {
        status: Number(analysis?.attemptsCount || 0) < 10 ? 'too_small' : (Number(analysis?.attemptsCount || 0) < 30 ? 'small' : 'adequate'),
        hideDiscrimination: Number(analysis?.attemptsCount || 0) < 10,
        warning: null,
    };
    const hideDiscrimination = Boolean(sampleInfo.hideDiscrimination);
    const examStats = analysis?.examStats || null;

    const attentionCount = useMemo(() => items.filter((item) => (
        Boolean(item.difficultyMismatch)
        || Number(item.distractorAlertsCount || 0) > 0
        || (!hideDiscrimination && Number(item.discriminationIndex || 0) < 0.2)
    )).length, [items, hideDiscrimination]);

    const visibleItems = useMemo(() => {
        if (issueFilter !== 'attention') return items;
        return items.filter((item) => (
            Boolean(item.difficultyMismatch)
            || Number(item.distractorAlertsCount || 0) > 0
            || (!hideDiscrimination && Number(item.discriminationIndex || 0) < 0.2)
        ));
    }, [items, issueFilter, hideDiscrimination]);

    const toggleExpand = (id) => {
        setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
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
            <div className="teacher-analysis-state">
                <Loader2 size={22} className="teacher-spin" />
                <span>Đang phân tích độ khó, độ phân biệt và phương án nhiễu...</span>
            </div>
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
                        {examStats ? `Thấp – Cao: ${Number(examStats.min10).toFixed(1)} – ${Number(examStats.max10).toFixed(1)}đ` : 'Độ phân tán điểm'}
                    </small>
                </div>

                <div className={`teacher-analysis-kr20-card is-${examStats?.kr20Tone || 'neutral'}`}>
                    <ShieldCheck size={19} />
                    <span>Độ tin cậy (KR-20)</span>
                    <strong>{kr20Display}</strong>
                    <small>{examStats?.kr20Label || 'Cần ≥ 10 bài'}</small>
                </div>
            </div>

            {/* Biểu đồ phân bố điểm thang 10 */}
            <div className="teacher-score-distribution">
                <div>
                    <h3>Phân bố điểm (Hệ 10)</h3>
                    <p>Số lượt nộp bài trong từng khoảng điểm thang 10.</p>
                </div>
                <div className="teacher-score-distribution__chart">
                    {(analysis.scoreDistribution || []).map((bucket) => (
                        <div key={bucket.label}>
                            <strong>{bucket.count}</strong>
                            <i style={{ height: `${Math.max((bucket.count / maximumBucket) * 100, 3)}%` }} />
                            <span>{bucket.label}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Bảng Phân tích từng câu hỏi + mở rộng Phương án nhiễu A/B/C/D */}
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
                            onClick={() => setIssueFilter('all')}
                        >
                            <span>Tất cả</span>
                            <b>{items.length}</b>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={issueFilter === 'attention'}
                            className={`teacher-analysis-filter-pill is-warn ${issueFilter === 'attention' ? 'is-active' : ''}`}
                            onClick={() => setIssueFilter('attention')}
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
                            <th className="is-center">Độ khó (Thiết kế / Thực tế p)</th>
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
                        </tr>
                    </thead>
                    <tbody>
                        {visibleItems.map((item, index) => {
                            const distractors = Array.isArray(item.distractors) ? item.distractors : [];
                            const hasDistractors = distractors.length > 0;
                            const isExpanded = Boolean(expandedIds[item.id]);
                            const pPercent = Math.round(Number(item.difficultyIndex || 0) * 100);
                            const designedLabel = DIFFICULTY_LABELS[item.difficulty] || 'Trung bình';
                            const mismatch = mismatchLabel(item.difficultyMismatch);
                            const discValue = Number(item.discriminationIndex || 0);
                            const discMeta = discriminationMeta(discValue);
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
                                                    <span className="teacher-analysis-qnum">Câu {index + 1}</span>
                                                    {cloCodes.map((code) => (
                                                        <span key={code} className="teacher-analysis-clo-pill">{code}</span>
                                                    ))}
                                                    {alertsCount > 0 && (
                                                        <span className="teacher-analysis-alert-pill">
                                                            {alertsCount} lỗi nhiễu
                                                        </span>
                                                    )}
                                                </div>
                                                <strong className="teacher-analysis-qtext">{item.content}</strong>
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
                                            {hideDiscrimination ? (
                                                <span className="teacher-analysis-badge is-neutral">
                                                    Chưa đủ mẫu
                                                </span>
                                            ) : (
                                                <span className={`teacher-analysis-badge is-${discMeta.tone}`}>
                                                    {discMeta.label}
                                                </span>
                                            )}
                                        </td>
                                    </tr>

                                    {isExpanded && hasDistractors && (
                                        <tr className="teacher-analysis-distractor-row">
                                            <td colSpan="5">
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
                                                                        <span className="teacher-analysis-opt-text">{opt.text}</span>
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
                                <td colSpan="5" className="teacher-live-empty">
                                    {issueFilter === 'attention'
                                        ? 'Không có câu hỏi nào bị gắn cờ cần rà soát.'
                                        : 'Chưa có dữ liệu câu trả lời để phân tích.'}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
