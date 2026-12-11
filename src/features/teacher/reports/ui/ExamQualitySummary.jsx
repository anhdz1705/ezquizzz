import { AlertTriangle, CheckCircle2, ClipboardCheck, Info } from 'lucide-react';

const DIFFICULTY_ROWS = [
    { key: 'easy', label: 'Dễ (p > 0.75)', tone: 'info' },
    { key: 'medium', label: 'Trung bình (0.35 – 0.75)', tone: 'good' },
    { key: 'hard', label: 'Khó (p < 0.35)', tone: 'warning' },
];

const DISCRIMINATION_ROWS = [
    { key: 'good', label: 'Tốt (D ≥ 0.40)', tone: 'good' },
    { key: 'fair', label: 'Chấp nhận (0.20 – 0.39)', tone: 'info' },
    { key: 'poor', label: 'Kém (0 – 0.19)', tone: 'warning' },
    { key: 'negative', label: 'Âm (D < 0)', tone: 'danger' },
];

function classifyDiscrimination(d) {
    if (d < 0) return 'negative';
    if (d < 0.2) return 'poor';
    if (d < 0.4) return 'fair';
    return 'good';
}

function DistributionBlock({ title, rows, counts, total, note }) {
    return (
        <div className="teacher-exam-quality__block">
            <div className="teacher-exam-quality__block-head">
                <strong>{title}</strong>
                {note && <span>{note}</span>}
            </div>
            <div className="teacher-exam-quality__bar" aria-hidden="true">
                {rows.map((row) => (counts[row.key] > 0 ? (
                    <i key={row.key} className={`is-${row.tone}`} style={{ width: `${(counts[row.key] / total) * 100}%` }} />
                ) : null))}
            </div>
            <ul className="teacher-exam-quality__legend">
                {rows.map((row) => (
                    <li key={row.key}>
                        <span className={`teacher-exam-quality__dot is-${row.tone}`} aria-hidden="true" />
                        <span>{row.label}</span>
                        <b>{counts[row.key]} câu</b>
                        <small>{total > 0 ? Math.round((counts[row.key] / total) * 100) : 0}%</small>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/**
 * Giảng viên phụ trách lớp: đánh giá chất lượng đề ở cấp tổng hợp bài thi & CLO,
 * ẩn nguyên văn nội dung câu hỏi/đáp án để bảo mật ngân hàng đề; việc chỉnh sửa câu hỏi thuộc Phòng Khảo thí (Admin).
 */
export default function ExamQualitySummary({ items, hideDiscrimination, attentionCount }) {
    const total = items.length;
    const actual = { easy: 0, medium: 0, hard: 0 };
    const designed = { easy: 0, medium: 0, hard: 0 };
    const discrimination = { good: 0, fair: 0, poor: 0, negative: 0 };
    let mismatchCount = 0;
    let distractorIssueCount = 0;
    const cloMap = new Map();

    items.forEach((item) => {
        if (actual[item.actualDifficulty] !== undefined) actual[item.actualDifficulty] += 1;
        if (designed[item.difficulty] !== undefined) designed[item.difficulty] += 1;
        discrimination[classifyDiscrimination(Number(item.discriminationIndex || 0))] += 1;
        if (item.difficultyMismatch) mismatchCount += 1;
        if (Number(item.distractorAlertsCount || 0) > 0) distractorIssueCount += 1;
        (Array.isArray(item.cloCodes) ? item.cloCodes : []).forEach((code) => {
            if (!cloMap.has(code)) cloMap.set(code, { code, count: 0, pSum: 0 });
            const rec = cloMap.get(code);
            rec.count += 1;
            rec.pSum += Number(item.difficultyIndex || 0);
        });
    });

    const cloRows = Array.from(cloMap.values()).sort((a, b) => a.code.localeCompare(b.code, 'vi'));
    const attentionRate = total > 0 ? Math.round((attentionCount / total) * 100) : 0;

    return (
        <section className="teacher-exam-quality" aria-label="Tổng hợp chất lượng đề thi">
            <header className="teacher-exam-quality__head">
                <div>
                    <h4>Tổng hợp chất lượng đề thi ({total} câu)</h4>
                    <p>Góc nhìn giảng viên phụ trách lớp — ẩn nguyên văn câu hỏi và đáp án để bảo mật ngân hàng đề. Việc rà soát, chỉnh sửa câu hỏi cần chú ý thuộc Phòng Khảo thí (Quản trị viên).</p>
                </div>
            </header>

            {attentionCount > 0 ? (
                <div className={`teacher-analysis-sample-banner is-${attentionRate > 30 ? 'warn' : 'info'}`} role="status">
                    {attentionRate > 30 ? <AlertTriangle size={16} aria-hidden="true" /> : <Info size={16} aria-hidden="true" />}
                    <span>
                        <strong>{attentionCount}/{total} câu cần Phòng Khảo thí rà soát</strong>
                        {mismatchCount > 0 ? ` · ${mismatchCount} câu lệch độ khó thiết kế` : ''}
                        {distractorIssueCount > 0 ? ` · ${distractorIssueCount} câu có lỗi phương án nhiễu` : ''}.
                    </span>
                </div>
            ) : (
                <div className="teacher-analysis-sample-banner is-info" role="status">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>Chất lượng câu hỏi ổn định — chưa ghi nhận câu hỏi nào cần rà soát.</span>
                </div>
            )}

            <div className="teacher-exam-quality__grid">
                <DistributionBlock
                    title="Độ khó thực tế (p)"
                    rows={DIFFICULTY_ROWS}
                    counts={actual}
                    total={total}
                    note={`Thiết kế: ${designed.easy} dễ · ${designed.medium} TB · ${designed.hard} khó`}
                />
                {hideDiscrimination ? (
                    <div className="teacher-exam-quality__block is-muted">
                        <div className="teacher-exam-quality__block-head">
                            <strong>Độ phân biệt (D)</strong>
                        </div>
                        <p>Cần tối thiểu 10 bài nộp để tính độ phân biệt tin cậy.</p>
                    </div>
                ) : (
                    <DistributionBlock
                        title="Độ phân biệt (D)"
                        rows={DISCRIMINATION_ROWS}
                        counts={discrimination}
                        total={total}
                        note="Nhóm trên/dưới 27%"
                    />
                )}
            </div>

            {cloRows.length > 0 && (
                <div className="teacher-exam-quality__clo">
                    <div className="teacher-exam-quality__block-head">
                        <strong><ClipboardCheck size={14} aria-hidden="true" /> Độ bao phủ CLO trong đề</strong>
                        <span>Số câu và tỷ lệ làm đúng trung bình (p) theo từng CLO</span>
                    </div>
                    <table className="teacher-exam-quality__clo-table">
                        <thead>
                            <tr>
                                <th>CLO</th>
                                <th>Số câu</th>
                                <th>Tỷ trọng</th>
                                <th>Tỷ lệ đúng TB (p)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {cloRows.map((row) => (
                                <tr key={row.code}>
                                    <td><span className="teacher-analysis-clo-pill">{row.code}</span></td>
                                    <td>{row.count}</td>
                                    <td>{total > 0 ? Math.round((row.count / total) * 100) : 0}%</td>
                                    <td>{Math.round((row.pSum / row.count) * 100)}% ({(row.pSum / row.count).toFixed(2)})</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
