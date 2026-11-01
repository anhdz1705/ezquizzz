import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, CircleHelp, Loader2, Target } from 'lucide-react';
import { getQuizItemAnalysis } from '../api/reportsApi';

function discriminationLabel(value) {
    if (value >= 0.4) return 'Tốt';
    if (value >= 0.2) return 'Chấp nhận';
    if (value >= 0) return 'Cần xem lại';
    return 'Bất thường';
}

export default function ItemAnalysisSection({ quizId }) {
    const [analysis, setAnalysis] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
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
                <span>Đang phân tích độ khó và độ phân biệt...</span>
            </div>
        );
    }

    return (
        <section className="teacher-item-analysis">
            <div className="teacher-item-analysis__summary">
                <div>
                    <BarChart3 size={20} />
                    <span>Lượt nộp được phân tích</span>
                    <strong>{analysis.attemptsCount}</strong>
                </div>
                <div>
                    <Target size={20} />
                    <span>Cỡ nhóm trên/dưới 27%</span>
                    <strong>{analysis.cohortSize}</strong>
                </div>
            </div>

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

            <div className="qbank-table-container">
                <table className="qbank-table teacher-analysis-table">
                    <thead>
                        <tr>
                            <th>Câu hỏi</th>
                            <th>Đã trả lời</th>
                            <th>Tỷ lệ đúng</th>
                            <th>
                                <span className="teacher-analysis-help">
                                    Độ phân biệt
                                    <button type="button" aria-label="Giải thích chỉ số độ phân biệt">
                                        <CircleHelp size={14} aria-hidden="true" />
                                        <span role="tooltip">
                                            Chỉ số cho biết câu hỏi phân tách nhóm sinh viên có kết quả cao và thấp tốt đến đâu. Từ 0,40 thường được xem là tốt.
                                        </span>
                                    </button>
                                </span>
                            </th>
                            <th>Nhận định</th>
                        </tr>
                    </thead>
                    <tbody>
                        {(analysis.data || []).map((item, index) => (
                            <tr key={item.id}>
                                <td>
                                    <span>Câu {index + 1}</span>
                                    <strong>{item.content}</strong>
                                </td>
                                <td>{item.answered_count}</td>
                                <td>{Math.round(Number(item.difficultyIndex || 0) * 100)}%</td>
                                <td>{Number(item.discriminationIndex || 0).toFixed(2)}</td>
                                <td>
                                    <span className={`teacher-analysis-badge is-${Number(item.discriminationIndex) < 0.2 ? 'warning' : 'good'}`}>
                                        {discriminationLabel(Number(item.discriminationIndex || 0))}
                                    </span>
                                </td>
                            </tr>
                        ))}
                        {analysis.data?.length === 0 && (
                            <tr>
                                <td colSpan="5" className="teacher-live-empty">
                                    Chưa có dữ liệu câu trả lời để phân tích.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
