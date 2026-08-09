import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { Activity, AlertTriangle, BarChart3, FlaskConical, Loader2, ShieldAlert, Sparkles, Target, TrendingUp, Users } from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { formatDateTime } from '@/features/teacher/shared/lib/format';
import ViolationBadge from './ViolationBadge';
import SecurityReportSection from './SecurityReportSection';
import SecurityEventsModal from './SecurityEventsModal';
import ExamRoomMonitor from './ExamRoomMonitor';
import ItemAnalysisSection from './ItemAnalysisSection';

export default function ReportPanel({ initialQuizId = '', onInitialQuizHandled }) {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedQuiz, setSelectedQuiz] = useState(null);
    const [attempts, setAttempts] = useState([]);
    const [attemptVersions, setAttemptVersions] = useState([]);
    const [attemptPagination, setAttemptPagination] = useState({
        page: 1, limit: 50, total: 0, totalPages: 1,
    });
    const [loadingAttempts, setLoadingAttempts] = useState(false);
    const [questionStats, setQuestionStats] = useState([]);
    const [loadingQuestionStats, setLoadingQuestionStats] = useState(false);
    const [reportView, setReportView] = useState('results');
    const [securityReport, setSecurityReport] = useState(null);
    const [loadingSecurity, setLoadingSecurity] = useState(false);
    const [securityFilter, setSecurityFilter] = useState('all');
    const [securityKeyword, setSecurityKeyword] = useState('');
    const [securityDetail, setSecurityDetail] = useState(null);
    const [loadingSecurityDetail, setLoadingSecurityDetail] = useState(false);
    const [releasingResults, setReleasingResults] = useState(false);
    const handledInitialQuizRef = useRef('');

    const reportSummary = useMemo(() => {
        const attemptsCount = reports.reduce((sum, item) => sum + Number(item.total_attempts || 0), 0);
        const studentsCount = reports.reduce((sum, item) => sum + Number(item.unique_students || 0), 0);
        const weightedScore = reports.reduce((sum, item) => sum + (Number(item.average_score || 0) * Number(item.total_attempts || 0)), 0);
        const passed = reports.reduce((sum, item) => sum + Number(item.passed_attempts || 0), 0);
        return {
            attemptsCount,
            studentsCount,
            averageScore: attemptsCount ? Math.round((weightedScore / attemptsCount) * 10) / 10 : 0,
            passRate: attemptsCount ? Math.round((passed / attemptsCount) * 100) : 0,
        };
    }, [reports]);

    useEffect(() => {
        api.getReports()
            .then(res => setReports(res.data))
            .catch(e => toast.error('Lỗi tải báo cáo: ' + e.message))
            .finally(() => setLoading(false));
    }, []);

    const loadSecurityReport = (quizId) => {
        setLoadingSecurity(true);
        api.getQuizSecurityReport(quizId)
            .then(res => setSecurityReport(res))
            .catch(e => {
                setSecurityReport(null);
                toast.error('Lỗi tải báo cáo chống gian lận: ' + e.message);
            })
            .finally(() => setLoadingSecurity(false));
    };

    const loadAttempts = (quizId, page = 1, loadRelated = true) => {
        setLoadingAttempts(true);
        if (loadRelated) {
            setLoadingQuestionStats(true);
            setReportView('results');
            setSecurityFilter('all');
            setSecurityKeyword('');
            setSecurityDetail(null);
        }
        api.getQuizAttempts(quizId, { page, limit: attemptPagination.limit })
            .then(res => {
                setAttempts(res.data || []);
                setAttemptVersions(res.versions || []);
                setAttemptPagination(res.pagination || {
                    page: 1, limit: 50, total: 0, totalPages: 1,
                });
            })
            .catch(e => toast.error(e.message))
            .finally(() => setLoadingAttempts(false));
        if (!loadRelated) return;
        api.getQuizQuestionStats(quizId)
            .then(res => setQuestionStats(res.data || []))
            .catch(() => setQuestionStats([]))
            .finally(() => setLoadingQuestionStats(false));
        loadSecurityReport(quizId);
    };

    useEffect(() => {
        if (loading || !initialQuizId || handledInitialQuizRef.current === String(initialQuizId)) return;
        handledInitialQuizRef.current = String(initialQuizId);
        const targetQuiz = reports.find((quiz) => String(quiz.id) === String(initialQuizId));
        if (targetQuiz) {
            setSelectedQuiz(targetQuiz);
            loadAttempts(targetQuiz.id);
        } else {
            toast.info('Bài thi này chưa có trong dữ liệu báo cáo.');
        }
        onInitialQuizHandled?.();
        // loadAttempts intentionally follows the existing report loading contract.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialQuizId, loading, onInitialQuizHandled, reports]);

    const openSecurityEvents = (attempt) => {
        if (!selectedQuiz?.id || !attempt?.attemptId) return;
        setSecurityDetail({ attempt, events: [] });
        setLoadingSecurityDetail(true);
        api.getQuizSecurityEvents(selectedQuiz.id, attempt.attemptId)
            .then(res => setSecurityDetail(res))
            .catch(e => toast.error(e.message))
            .finally(() => setLoadingSecurityDetail(false));
    };

    const releaseSelectedResults = async () => {
        if (!selectedQuiz?.id) return;
        setReleasingResults(true);
        try {
            const res = await api.releaseQuizResults(selectedQuiz.id);
            toast.success(res.message || 'Đã trả điểm và mở đáp án cho học viên.');
            const releasedPatch = {
                results_released: 1,
                show_explanation: 1,
                show_result_after: 'immediately',
            };
            setSelectedQuiz((current) => current ? { ...current, ...releasedPatch } : current);
            setReports((current) => current.map((item) => (
                String(item.id) === String(selectedQuiz.id) ? { ...item, ...releasedPatch } : item
            )));
        } catch (error) {
            toast.error(error.message);
        } finally {
            setReleasingResults(false);
        }
    };

    if (loading) return <TeacherState icon={Loader2} title="Đang tải báo cáo..." spinning />;

    if (selectedQuiz) {
        const totalAttemptsForQuiz = Number(selectedQuiz.total_attempts || attempts.length || 0);
        const studentCount = Number(
            selectedQuiz.unique_students
            ?? new Set(attempts.map((attempt) => attempt.email)).size
        );
        const averageScore = Number(
            selectedQuiz.average_score
            ?? (
                attempts.length
                    ? Math.round(
                        (attempts.reduce((sum, attempt) => sum + Number(attempt.score || 0), 0)
                            / attempts.length) * 10
                    ) / 10
                    : 0
            )
        );
        const passRate = totalAttemptsForQuiz
            ? Math.round(
                (Number(selectedQuiz.passed_attempts
                    ?? attempts.filter((attempt) => attempt.result === 'passed').length)
                    / totalAttemptsForQuiz) * 100
            )
            : 0;
        const resultsReleased = selectedQuiz.results_released === true
            || selectedQuiz.results_released === 1
            || selectedQuiz.results_released === '1';

        return (
            <div>
                <div className="teacher-heading">
                    <div className="teacher-heading-text">
                        <h2>Chi tiết bài thi: {selectedQuiz.title}</h2>
                        <p>Xem danh sách kết quả học viên đã thi.</p>
                    </div>
                    <div className="teacher-heading-actions">
                        <button
                            type="button"
                            className={`teacher-release-button ${resultsReleased ? 'is-released' : ''}`}
                            onClick={releaseSelectedResults}
                            disabled={releasingResults || resultsReleased || totalAttemptsForQuiz === 0}
                        >
                            {releasingResults ? <Loader2 size={16} className="teacher-spin" /> : <Sparkles size={16} />}
                            {resultsReleased ? 'Đã trả điểm' : totalAttemptsForQuiz === 0 ? 'Chưa có lượt nộp' : 'Trả điểm & đáp án'}
                        </button>
                        <button type="button" onClick={() => setSelectedQuiz(null)} className="teacher-report-back-button">
                            ← Quay lại
                        </button>
                    </div>
                </div>

                <div className="teacher-insight-grid">
                    <div className="teacher-insight-card">
                        <Users size={22} />
                        <span>Học viên làm bài</span>
                        <strong>{studentCount}</strong>
                    </div>
                    <div className="teacher-insight-card">
                        <BarChart3 size={22} />
                        <span>Điểm trung bình</span>
                        <strong>{averageScore}%</strong>
                    </div>
                    <div className="teacher-insight-card">
                        <Target size={22} />
                        <span>Tỷ lệ đạt</span>
                        <strong>{passRate}%</strong>
                    </div>
                </div>

                <div className="teacher-report-tabs">
                    <button type="button" className={reportView === 'results' ? 'is-active' : ''} onClick={() => setReportView('results')}>
                        Kết quả học viên
                    </button>
                    <button type="button" className={reportView === 'security' ? 'is-active' : ''} onClick={() => setReportView('security')}>
                        <ShieldAlert size={15} />
                        Chống gian lận
                    </button>
                    <button type="button" className={reportView === 'monitor' ? 'is-active' : ''} onClick={() => setReportView('monitor')}>
                        <Activity size={15} />
                        Phòng thi realtime
                    </button>
                    <button type="button" className={reportView === 'analysis' ? 'is-active' : ''} onClick={() => setReportView('analysis')}>
                        <FlaskConical size={15} />
                        Phân tích câu hỏi
                    </button>
                </div>

                {reportView === 'results' ? (
                    <div className="teacher-report-detail">
                        {attemptVersions.length > 0 && (
                            <div className="teacher-panel" style={{ marginBottom: 16 }}>
                                <div className="teacher-panel__head">
                                    <h3>Lượt làm theo phiên bản đề</h3>
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                    {attemptVersions.map((version) => (
                                        <span className="teacher-quiz-chip is-private" key={version.version}>
                                            {version.label} — {version.attemptCount} lượt
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                        <div className="qbank-table-container teacher-attempts-table-wrap">
                            {loadingAttempts ? (
                                <TeacherState icon={Loader2} title="Đang tải danh sách kết quả..." spinning />
                            ) : (
                                <table className="qbank-table teacher-attempts-table">
                                    <thead>
                                        <tr>
                                            <th>Học viên</th>
                                            <th>Email</th>
                                            <th>Điểm số</th>
                                            <th>Thời gian</th>
                                            <th>Kết quả</th>
                                            <th>Vi phạm</th>
                                            <th className="teacher-attempts-table__submitted">Nộp bài lúc</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {attempts.map(a => (
                                            <tr key={a.id}>
                                                <td style={{ fontWeight: 600, color: '#0f172a' }}>{a.name}</td>
                                                <td style={{ fontSize: 13, color: '#64748b' }}>{a.email}</td>
                                                <td style={{ fontWeight: 'bold', color: '#0f172a' }}>{a.score}%</td>
                                                <td style={{ fontSize: 13, color: '#64748b' }}>{Math.floor(a.time_taken_seconds / 60)}p {a.time_taken_seconds % 60}s</td>
                                                <td>
                                                    <span className={`qbank-diff qbank-diff--${a.result === 'passed' ? 'easy' : 'hard'}`} style={{ fontSize: 12 }}>
                                                        {a.result === 'passed' ? 'Đạt' : 'Chưa đạt'}
                                                    </span>
                                                </td>
                                                <td><ViolationBadge level={a.violation_level} /></td>
                                                <td className="teacher-attempts-table__submitted">{formatDateTime(a.submitted_at)}</td>
                                            </tr>
                                        ))}
                                        {attempts.length === 0 && <tr><td colSpan="7" style={{ textAlign: 'center', padding: 20 }}>Chưa có học viên nào nộp bài.</td></tr>}
                                    </tbody>
                                </table>
                            )}
                            {!loadingAttempts && attemptPagination.totalPages > 1 && (
                                <div className="qbank-pagination">
                                    <span>
                                        Đang hiển thị {attempts.length} / {attemptPagination.total} lượt làm
                                    </span>
                                    <div>
                                        <button
                                            disabled={attemptPagination.page <= 1}
                                            onClick={() => loadAttempts(selectedQuiz.id, attemptPagination.page - 1, false)}
                                        >
                                            Trước
                                        </button>
                                        <span>{attemptPagination.page} / {attemptPagination.totalPages}</span>
                                        <button
                                            disabled={attemptPagination.page >= attemptPagination.totalPages}
                                            onClick={() => loadAttempts(selectedQuiz.id, attemptPagination.page + 1, false)}
                                        >
                                            Sau
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="teacher-panel teacher-question-insights">
                            <div className="teacher-panel__head">
                                <h3>Câu sai nhiều nhất</h3>
                            </div>
                            {loadingQuestionStats ? (
                                <TeacherState icon={Loader2} title="Đang phân tích câu hỏi..." spinning />
                            ) : questionStats.length === 0 ? (
                                <TeacherState icon={AlertTriangle} title="Chưa có dữ liệu câu sai" description="Dữ liệu sẽ xuất hiện sau khi học viên nộp bài." />
                            ) : (
                                <div className="teacher-wrong-list">
                                    {questionStats.map((question, index) => (
                                        <div key={question.id}>
                                            <span>{index + 1}</span>
                                            <div>
                                                <strong>{question.content}</strong>
                                                <small>{question.wrong_count} sai / {question.answered_count} lượt trả lời</small>
                                            </div>
                                            <b>{question.wrong_rate}%</b>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                ) : reportView === 'security' ? (
                    <SecurityReportSection
                        report={securityReport}
                        loading={loadingSecurity}
                        filter={securityFilter}
                        setFilter={setSecurityFilter}
                        keyword={securityKeyword}
                        setKeyword={setSecurityKeyword}
                        onOpenEvents={openSecurityEvents}
                    />
                ) : reportView === 'monitor' ? (
                    <ExamRoomMonitor quizId={selectedQuiz.id} />
                ) : (
                    <ItemAnalysisSection quizId={selectedQuiz.id} />
                )}
                <SecurityEventsModal
                    detail={securityDetail}
                    loading={loadingSecurityDetail}
                    onClose={() => setSecurityDetail(null)}
                />
            </div>
        );
    }

    return (
        <div>
            <div className="teacher-heading">
                <div className="teacher-heading-text">
                    <h2>Báo cáo & Thống kê</h2>
                    <p>Theo dõi hiệu suất và kết quả của các bài thi đã tạo.</p>
                </div>
            </div>

            <div className="teacher-insight-grid">
                <div className="teacher-insight-card">
                    <Users size={22} />
                    <span>Học viên làm bài</span>
                    <strong>{reportSummary.studentsCount}</strong>
                </div>
                <div className="teacher-insight-card">
                    <TrendingUp size={22} />
                    <span>Lượt nộp bài</span>
                    <strong>{reportSummary.attemptsCount}</strong>
                </div>
                <div className="teacher-insight-card">
                    <BarChart3 size={22} />
                    <span>Điểm trung bình</span>
                    <strong>{reportSummary.averageScore}%</strong>
                </div>
                <div className="teacher-insight-card">
                    <Target size={22} />
                    <span>Tỷ lệ đạt</span>
                    <strong>{reportSummary.passRate}%</strong>
                </div>
            </div>

            <div className="qbank-table-container">
                <table className="qbank-table">
                    <thead>
                        <tr>
                            <th>Bài thi</th>
                            <th>Trạng thái</th>
                            <th>Tổng lượt thi</th>
                            <th>Điểm trung bình</th>
                            <th>Tỷ lệ đạt</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {reports.map(r => {
                            const passRate = r.total_attempts > 0 ? Math.round((r.passed_attempts / r.total_attempts) * 100) : 0;
                            return (
                                <tr key={r.id}>
                                    <td style={{ fontWeight: 600, color: '#0f172a' }}>{r.title}</td>
                                    <td>
                                        <span className={`teacher-status teacher-status--${r.status}`}>
                                            {r.status === 'published' ? 'Đang mở' : r.status === 'draft' ? 'Bản nháp' : 'Đã đóng'}
                                        </span>
                                    </td>
                                    <td>{r.total_attempts} lượt</td>
                                    <td style={{ fontWeight: 'bold', color: '#2563eb' }}>{r.average_score}%</td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <div style={{ width: 60, height: 6, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                                <div style={{ width: `${passRate}%`, height: '100%', background: passRate >= 50 ? '#10b981' : '#ef4444' }}></div>
                                            </div>
                                            <span style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>{passRate}%</span>
                                        </div>
                                    </td>
                                    <td style={{ textAlign: 'right' }}>
                                        <button
                                            onClick={() => { setSelectedQuiz(r); loadAttempts(r.id); }}
                                            style={{ padding: '6px 12px', background: '#eff6ff', color: '#2563eb', borderRadius: 6, fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer' }}>
                                            Xem chi tiết ➡
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                        {reports.length === 0 && <tr><td colSpan="6"><TeacherState icon={BarChart3} title="Chưa có dữ liệu báo cáo" description="Báo cáo sẽ có sau khi học viên nộp bài." /></td></tr>}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
