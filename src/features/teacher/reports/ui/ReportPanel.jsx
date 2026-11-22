import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
    Activity,
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    Award,
    BarChart3,
    CalendarDays,
    CheckCircle2,
    Clock,
    FileSpreadsheet,
    FlaskConical,
    GraduationCap,
    Loader2,
    PieChart as PieChartIcon,
    RotateCcw,
    Search,
    ShieldAlert,
    Sparkles,
    Target,
    TrendingDown,
    TrendingUp,
    Users,
} from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    LabelList,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { formatDateTime } from '@/features/teacher/shared/lib/format';
import ViolationBadge from './ViolationBadge';
import SecurityReportSection from './SecurityReportSection';
import SecurityEventsModal from './SecurityEventsModal';
import ExamRoomMonitor from './ExamRoomMonitor';
import ItemAnalysisSection from './ItemAnalysisSection';
import QuizCloReportSection from './QuizCloReportSection';
import { formatScoreOutOf100, formatScoreScale10 } from '../lib/scoreFormat';

const toInputDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const dateFromNow = (offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return toInputDate(date);
};

const scoreTone = (score) => {
    if (score >= 80) return 'high';
    if (score >= 50) return 'medium';
    return 'low';
};

const passTone = (rate) => {
    if (rate >= 80) return 'high';
    if (rate >= 50) return 'medium';
    return 'low';
};

const academicGradeMeta = (scorePercent) => {
    const score = Number(scorePercent || 0);
    if (score >= 85) return { label: 'Xuất sắc · A', tone: 'is-excellent' };
    if (score >= 80) return { label: 'Giỏi · B+', tone: 'is-excellent' };
    if (score >= 70) return { label: 'Khá · B', tone: 'is-good' };
    if (score >= 55) return { label: 'Trung bình · C', tone: 'is-average' };
    if (score >= 40) return { label: 'TB yếu · D', tone: 'is-low' };
    return { label: 'Chưa đạt · F', tone: 'is-fail' };
};

const GRADE_TIERS = [
    { key: 'excellent', label: 'Giỏi / Xuất sắc (≥ 8.0)', shortLabel: 'Giỏi / XS', color: '#10b981' },
    { key: 'good', label: 'Khá (6.5 – 7.9)', shortLabel: 'Khá', color: '#3b82f6' },
    { key: 'average', label: 'Trung bình (5.0 – 6.4)', shortLabel: 'Trung bình', color: '#f59e0b' },
    { key: 'fail', label: 'Chưa đạt (< 5.0)', shortLabel: 'Chưa đạt', color: '#ef4444' },
];

const splitQuizAxisLabel = (title) => {
    const text = String(title || '');
    if (text.length <= 27) return [text];

    const firstBreak = text.lastIndexOf(' ', 27);
    const splitAt = firstBreak > 12 ? firstBreak : 27;
    const firstLine = text.slice(0, splitAt).trim();
    const remainder = text.slice(splitAt).trim();
    const secondLine = remainder.length > 29 ? `${remainder.slice(0, 28).trim()}…` : remainder;
    return [firstLine, secondLine];
};

const QuizAxisTick = ({ x, y, payload }) => {
    const lines = splitQuizAxisLabel(payload.value);
    return (
        <g transform={`translate(${x},${y})`}>
            <title>{payload.value}</title>
            <text x={-8} y={lines.length === 1 ? 4 : -3} textAnchor="end" fill="#52627a" fontSize="11">
                {lines.map((line, index) => (
                    <tspan key={`${line}-${index}`} x={-8} dy={index === 0 ? 0 : 14}>{line}</tspan>
                ))}
            </text>
        </g>
    );
};

export default function ReportPanel({ initialQuizId = '', onInitialQuizHandled, isAdminView = false }) {
    const [reports, setReports] = useState([]);
    const [teacherCourses, setTeacherCourses] = useState([]);
    const [teacherClasses, setTeacherClasses] = useState([]);
    const [reportMeta, setReportMeta] = useState({ trends: {}, trendLabels: {}, range: {} });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [period, setPeriod] = useState('month');
    const [customStart, setCustomStart] = useState(() => dateFromNow(-6));
    const [customEnd, setCustomEnd] = useState(() => dateFromNow(0));
    const [courseFilter, setCourseFilter] = useState('all');
    const [classFilter, setClassFilter] = useState('all');
    const [reportSearch, setReportSearch] = useState('');
    const [chartMetric, setChartMetric] = useState('submissions'); // 'submissions' | 'performance'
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
    const [exportingExcel, setExportingExcel] = useState(false);
    const handledInitialQuizRef = useRef('');

    useEffect(() => {
        let active = true;
        Promise.all([
            typeof api.getCourses === 'function' ? api.getCourses().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
            typeof api.getTeacherClasses === 'function' ? api.getTeacherClasses().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
        ]).then(([coursesRes, classesRes]) => {
            if (!active) return;
            setTeacherCourses(Array.isArray(coursesRes?.data) ? coursesRes.data : []);
            setTeacherClasses(Array.isArray(classesRes?.data) ? classesRes.data : []);
        });
        return () => { active = false; };
    }, []);

    const courseOptions = useMemo(() => {
        const entries = new Map();
        teacherCourses.forEach((course) => {
            if (course?.id == null) return;
            const label = course.code
                ? `[${course.code}] ${course.name || ''}`.trim()
                : (course.name || `Học phần #${course.id}`);
            entries.set(String(course.id), label);
        });
        reports.forEach((item) => {
            if (item?.course_id == null) return;
            const id = String(item.course_id);
            if (entries.has(id)) return;
            const label = item.course_code
                ? `[${item.course_code}] ${item.course_name || ''}`.trim()
                : (item.course_name || `Học phần #${item.course_id}`);
            entries.set(id, label);
        });
        return Array.from(entries, ([id, name]) => ({ id, name }));
    }, [reports, teacherCourses]);

    const classOptions = useMemo(() => {
        const entries = new Map();
        teacherClasses.forEach((cls) => {
            if (cls?.id == null) return;
            if (courseFilter !== 'all' && String(cls.course_id) !== courseFilter) return;
            const code = cls.class_code || cls.code || '';
            const name = cls.class_name || cls.name || '';
            const label = code
                ? `${code}${name ? ` — ${name}` : ''}`
                : (name || `Lớp #${cls.id}`);
            entries.set(String(cls.id), label);
        });
        reports.forEach((item) => {
            if (item?.class_id == null) return;
            if (courseFilter !== 'all' && String(item.course_id) !== courseFilter) return;
            const id = String(item.class_id);
            if (entries.has(id)) return;
            const label = item.class_code
                ? `${item.class_code}${item.class_name ? ` — ${item.class_name}` : ''}`
                : (item.class_name || `Lớp #${item.class_id}`);
            entries.set(id, label);
        });
        return Array.from(entries, ([id, name]) => ({ id, name }));
    }, [courseFilter, reports, teacherClasses]);

    const filteredReports = useMemo(() => {
        const normalizedSearch = reportSearch.trim().toLocaleLowerCase('vi');
        return reports.filter((item) => {
            if (courseFilter !== 'all' && String(item.course_id) !== courseFilter) return false;
            if (classFilter !== 'all' && String(item.class_id) !== classFilter) return false;
            if (!normalizedSearch) return true;
            const haystack = [
                item.title,
                item.course_code,
                item.course_name,
                item.class_code,
                item.class_name,
            ]
                .filter(Boolean)
                .join(' ')
                .toLocaleLowerCase('vi');
            return haystack.includes(normalizedSearch);
        });
    }, [classFilter, courseFilter, reportSearch, reports]);

    const reportSummary = useMemo(() => {
        const attemptsCount = filteredReports.reduce((sum, item) => sum + Number(item.total_attempts || 0), 0);
        const studentsCount = filteredReports.reduce((sum, item) => sum + Number(item.unique_students || 0), 0);
        const weightedScore = filteredReports.reduce((sum, item) => sum + (Number(item.average_score || 0) * Number(item.total_attempts || 0)), 0);
        const passed = filteredReports.reduce((sum, item) => sum + Number(item.passed_attempts || 0), 0);
        return {
            attemptsCount,
            studentsCount,
            averageScore: attemptsCount ? Math.round((weightedScore / attemptsCount) * 10) / 10 : 0,
            passRate: attemptsCount ? Math.round((passed / attemptsCount) * 100) : 0,
        };
    }, [filteredReports]);

    const chartData = useMemo(() => filteredReports
        .filter((item) => Number(item.total_attempts || 0) > 0)
        .sort((left, right) => (
            chartMetric === 'performance'
                ? Number(right.average_score || 0) - Number(left.average_score || 0)
                : Number(right.total_attempts || 0) - Number(left.total_attempts || 0)
        ))
        .slice(0, 8)
        .map((item) => {
            const totalAttempts = Number(item.total_attempts || 0);
            const avgPercent = Number(item.average_score || 0);
            const passRate = totalAttempts > 0
                ? Math.round((Number(item.passed_attempts || 0) / totalAttempts) * 100)
                : 0;
            return {
                fullName: item.title,
                submissions: totalAttempts,
                score10: Math.round((avgPercent / 10) * 100) / 100,
                passRate,
            };
        }), [chartMetric, filteredReports]);

    const gradeDistribution = useMemo(() => {
        const totals = { excellent: 0, good: 0, average: 0, fail: 0 };
        filteredReports.forEach((item) => {
            const attempts = Number(item.total_attempts || 0);
            if (attempts <= 0) return;
            const hasExactTiers = item.tier_excellent !== undefined
                || item.tier_good !== undefined
                || item.tier_average !== undefined
                || item.tier_fail !== undefined;
            if (hasExactTiers) {
                totals.excellent += Number(item.tier_excellent || 0);
                totals.good += Number(item.tier_good || 0);
                totals.average += Number(item.tier_average || 0);
                totals.fail += Number(item.tier_fail || 0);
            } else {
                const avg = Number(item.average_score || 0);
                if (avg >= 80) totals.excellent += attempts;
                else if (avg >= 65) totals.good += attempts;
                else if (avg >= 50) totals.average += attempts;
                else totals.fail += attempts;
            }
        });
        const totalAll = totals.excellent + totals.good + totals.average + totals.fail;
        return {
            total: totalAll,
            items: GRADE_TIERS.map((tier) => {
                const count = totals[tier.key];
                return {
                    ...tier,
                    value: count,
                    percent: totalAll > 0 ? Math.round((count / totalAll) * 100) : 0,
                };
            }),
        };
    }, [filteredReports]);

    const hasLocalFilters = courseFilter !== 'all' || classFilter !== 'all' || reportSearch.trim().length > 0;

    const resetLocalFilters = () => {
        setCourseFilter('all');
        setClassFilter('all');
        setReportSearch('');
    };

    useEffect(() => {
        let active = true;
        const params = { period };
        if (period === 'custom') {
            if (!customStart || !customEnd || customStart > customEnd) {
                setRefreshing(false);
                return undefined;
            }
            params.startDate = customStart;
            params.endDate = customEnd;
        }

        setRefreshing(true);
        api.getReports(params)
            .then(res => {
                if (!active) return;
                setReports(res.data || []);
                setReportMeta(res.summary || { trends: {}, trendLabels: {}, range: {} });
            })
            .catch(e => toast.error('Lỗi tải báo cáo: ' + e.message))
            .finally(() => {
                if (!active) return;
                setLoading(false);
                setRefreshing(false);
            });
        return () => { active = false; };
    }, [customEnd, customStart, period]);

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
            toast.success(res.message || 'Đã trả điểm và mở đáp án cho sinh viên.');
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

    const exportSelectedReportExcel = async () => {
        if (!selectedQuiz?.id || exportingExcel) return;
        setExportingExcel(true);
        try {
            await api.downloadQuizReportExcel(selectedQuiz.id, selectedQuiz.title);
            toast.success('Đã xuất bảng điểm Excel (.xlsx) thành công.');
        } catch (error) {
            toast.error(error.message || 'Không thể xuất file Excel báo cáo.');
        } finally {
            setExportingExcel(false);
        }
    };

    const getTrend = (key, unit = '%', compact = false, scale = 1) => {
        if (hasLocalFilters) {
            return { tone: 'neutral', text: 'Theo bộ lọc hiện tại' };
        }
        const rawValue = Number(reportMeta.trends?.[key] || 0);
        const value = Math.round(rawValue * scale * 100) / 100;
        const label = reportMeta.trendLabels?.[key] || 'so với kỳ trước';
        if (value === 0) return { tone: 'neutral', text: compact ? 'Không đổi' : `Không đổi ${label}` };
        return {
            tone: value > 0 ? 'positive' : 'negative',
            text: `${value > 0 ? 'Tăng' : 'Giảm'} ${Math.abs(value)}${unit}${compact ? '' : ` ${label}`}`,
        };
    };

    const summaryCards = [
        {
            key: 'studentsCount',
            label: 'Sinh viên làm bài',
            value: reportSummary.studentsCount,
            icon: Users,
            tone: 'blue',
            trend: getTrend('studentsCount'),
        },
        {
            key: 'attemptsCount',
            label: 'Lượt nộp bài',
            value: reportSummary.attemptsCount,
            icon: TrendingUp,
            tone: 'violet',
            trend: getTrend('attemptsCount'),
        },
        {
            key: 'averageScore',
            label: 'Điểm trung bình',
            value: formatScoreScale10(reportSummary.averageScore, { decimals: 2 }),
            icon: BarChart3,
            tone: 'amber',
            trend: getTrend('averageScore', ' điểm', true, 0.1),
        },
        {
            key: 'passRate',
            label: 'Tỷ lệ đạt',
            value: `${reportSummary.passRate}%`,
            icon: Target,
            tone: reportSummary.attemptsCount > 0 && reportSummary.passRate < 50 ? 'danger' : 'green',
            trend: getTrend('passRate', ' điểm'),
        },
    ];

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
        const selectedCourseMeta = [
            selectedQuiz.course_code
                ? `[${selectedQuiz.course_code}] ${selectedQuiz.course_name || ''}`.trim()
                : selectedQuiz.course_name,
            selectedQuiz.class_code ? `Lớp ${selectedQuiz.class_code}` : null,
        ].filter(Boolean).join(' • ');

        return (
            <div className="teacher-report-detail-page">
                <div className="teacher-heading teacher-report-detail-heading">
                    <div className="teacher-report-detail-heading__main">
                        <button
                            type="button"
                            onClick={() => setSelectedQuiz(null)}
                            className="teacher-report-detail-back"
                            aria-label="Quay lại danh sách báo cáo"
                            title="Quay lại"
                        >
                            <ArrowLeft size={19} aria-hidden="true" />
                        </button>
                        <div className="teacher-report-detail-heading__title-group">
                            <h2 title={selectedQuiz.title}>
                                <span>Chi tiết bài thi:</span> {selectedQuiz.title}
                            </h2>
                            {selectedCourseMeta && (
                                <small className="teacher-report-detail-heading__sub">{selectedCourseMeta}</small>
                            )}
                        </div>
                        <div className="teacher-report-detail-heading__actions">
                            {resultsReleased ? (
                                <span className="teacher-release-status teacher-release-status--released">
                                    <CheckCircle2 size={11} aria-hidden="true" />
                                    Đã trả điểm
                                </span>
                            ) : totalAttemptsForQuiz === 0 ? (
                                <span className="teacher-release-status">Chưa có lượt nộp</span>
                            ) : (
                                <button
                                    type="button"
                                    className="teacher-release-button"
                                    onClick={releaseSelectedResults}
                                    disabled={releasingResults}
                                >
                                    {releasingResults ? <Loader2 size={15} className="teacher-spin" /> : <Sparkles size={15} />}
                                    Trả điểm & đáp án
                                </button>
                            )}
                            <button
                                type="button"
                                className="teacher-report-export-btn"
                                onClick={exportSelectedReportExcel}
                                disabled={exportingExcel}
                            >
                                {exportingExcel ? <Loader2 size={14} className="teacher-spin" /> : <FileSpreadsheet size={14} />}
                                Xuất Excel (.xlsx)
                            </button>
                        </div>
                    </div>
                </div>

                <div className="teacher-report-tabs">
                    <button type="button" className={reportView === 'results' ? 'is-active' : ''} onClick={() => setReportView('results')}>
                        <Users size={15} />
                        Kết quả sinh viên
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
                    <button type="button" className={reportView === 'clo' ? 'is-active' : ''} onClick={() => setReportView('clo')}>
                        <GraduationCap size={15} />
                        Chuẩn đầu ra (CLO)
                    </button>
                </div>

                {reportView === 'results' ? (
                    <div className="teacher-report-results-layout">
                        <div className="teacher-report-stat-bar" aria-label="Tổng quan kết quả bài thi">
                            <div className="teacher-report-stat-card is-blue">
                                <span className="teacher-report-stat-card__icon" aria-hidden="true">
                                    <Users size={18} />
                                </span>
                                <div className="teacher-report-stat-card__copy">
                                    <strong>{studentCount}</strong>
                                    <span>Sinh viên làm bài</span>
                                </div>
                            </div>
                            <div className="teacher-report-stat-card is-indigo">
                                <span className="teacher-report-stat-card__icon" aria-hidden="true">
                                    <BarChart3 size={18} />
                                </span>
                                <div className="teacher-report-stat-card__copy">
                                    <strong>{formatScoreScale10(averageScore, { decimals: 2 })}</strong>
                                    <span>Điểm trung bình</span>
                                </div>
                            </div>
                            <div className="teacher-report-stat-card is-emerald">
                                <span className="teacher-report-stat-card__icon" aria-hidden="true">
                                    <Target size={18} />
                                </span>
                                <div className="teacher-report-stat-card__copy">
                                    <strong>{passRate}%</strong>
                                    <span>Tỷ lệ đạt</span>
                                </div>
                            </div>
                        </div>

                        <div className="teacher-report-results-analytics">
                            <section className="teacher-panel teacher-version-insights">
                                <div className="teacher-panel__head">
                                    <h3>Lượt làm theo phiên bản đề</h3>
                                </div>
                                {attemptVersions.length > 0 ? (
                                    <div className="teacher-version-list">
                                        {attemptVersions.map((version) => {
                                            const totalVersionAttempts = attemptVersions.reduce((sum, item) => sum + (Number(item.attemptCount) || 0), 0) || 1;
                                            const sharePercent = Math.round(((Number(version.attemptCount) || 0) / totalVersionAttempts) * 100);
                                            return (
                                                <div className="teacher-version-row" key={version.version}>
                                                    <div className="teacher-version-row__top">
                                                        <span className="teacher-quiz-chip is-private">
                                                            {version.label} — {version.attemptCount} lượt
                                                        </span>
                                                        <b className="teacher-version-row__pct">{sharePercent}%</b>
                                                    </div>
                                                    <div className="teacher-version-row__bar" aria-hidden="true">
                                                        <i style={{ width: `${sharePercent}%` }} />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="teacher-report-compact-empty">Chưa có dữ liệu phiên bản đề.</div>
                                )}
                            </section>

                            <section className="teacher-panel teacher-question-insights">
                                <div className="teacher-panel__head">
                                    <h3>Câu sai nhiều nhất</h3>
                                </div>
                                {loadingQuestionStats ? (
                                    <TeacherState icon={Loader2} title="Đang phân tích câu hỏi..." spinning />
                                ) : questionStats.length === 0 ? (
                                    <TeacherState icon={AlertTriangle} title="Chưa có dữ liệu câu sai" description="Dữ liệu sẽ xuất hiện sau khi sinh viên nộp bài." />
                                ) : (
                                    <div className="teacher-wrong-list">
                                        {questionStats.map((question, index) => {
                                            const wrongRate = Math.min(100, Math.max(0, Number(question.wrong_rate) || 0));
                                            return (
                                                <div className="teacher-wrong-item" key={question.id}>
                                                    <span>{index + 1}</span>
                                                    <div className="teacher-wrong-item__copy">
                                                        <strong title={question.content}>{question.content}</strong>
                                                        <small>{question.wrong_count} sai / {question.answered_count} lượt trả lời</small>
                                                        <div className="teacher-wrong-progress" aria-label={`Tỷ lệ trả lời sai ${wrongRate}%`}>
                                                            <i style={{ width: `${wrongRate}%` }} />
                                                        </div>
                                                    </div>
                                                    <b>{wrongRate}%</b>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>
                        </div>

                        <section className="teacher-panel teacher-results-table-panel">
                            <div className="teacher-panel__head teacher-results-table-panel__head">
                                <div>
                                    <h3>Danh sách sinh viên</h3>
                                    <p>Kết quả thang 10, thời gian làm bài và mức vi phạm của từng lượt nộp.</p>
                                </div>
                                <span>{attemptPagination.total || attempts.length} lượt</span>
                            </div>
                            <div className="teacher-attempts-table-wrap">
                            {loadingAttempts ? (
                                <TeacherState icon={Loader2} title="Đang tải danh sách kết quả..." spinning />
                            ) : (
                                <table className="qbank-table teacher-attempts-table">
                                    <thead>
                                        <tr>
                                            <th>Sinh viên</th>
                                            <th>MSSV / Lớp</th>
                                            <th>Email</th>
                                            <th className="teacher-attempts-table__numeric">Điểm số</th>
                                            <th className="teacher-attempts-table__numeric">Thời gian</th>
                                            <th>Kết quả</th>
                                            <th>Vi phạm</th>
                                            <th className="teacher-attempts-table__submitted">Nộp bài lúc</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {attempts.map(a => {
                                            const classBadge = a.class_code || selectedQuiz.class_code || a.cohort_class || '';
                                            return (
                                                <tr key={a.id}>
                                                    <td style={{ fontWeight: 600, color: '#0f172a' }}>{a.name}</td>
                                                    <td className="teacher-attempts-table__student-meta">
                                                        <span>{a.student_code || '—'}</span>
                                                        {classBadge && <small>{classBadge}</small>}
                                                    </td>
                                                    <td style={{ fontSize: 13, color: '#64748b' }}>{a.email}</td>
                                                    <td className="teacher-attempts-table__numeric teacher-attempts-table__score">
                                                        {formatScoreOutOf100(a.score)}
                                                    </td>
                                                    <td className="teacher-attempts-table__numeric teacher-attempts-table__duration">
                                                        {Math.floor(a.time_taken_seconds / 60)}p {a.time_taken_seconds % 60}s
                                                    </td>
                                                    <td>
                                                        <span className={`qbank-diff qbank-diff--${a.result === 'passed' ? 'easy' : 'hard'}`} style={{ fontSize: 12 }}>
                                                            {a.result === 'passed' ? 'Đạt' : 'Chưa đạt'}
                                                        </span>
                                                    </td>
                                                    <td><ViolationBadge level={a.violation_level} /></td>
                                                    <td className="teacher-attempts-table__submitted">{formatDateTime(a.submitted_at)}</td>
                                                </tr>
                                            );
                                        })}
                                        {attempts.length === 0 && <tr><td colSpan="8" style={{ textAlign: 'center', padding: 20 }}>Chưa có sinh viên nào nộp bài.</td></tr>}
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
                        </section>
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
                ) : reportView === 'analysis' ? (
                    <ItemAnalysisSection quizId={selectedQuiz.id} />
                ) : (
                    <QuizCloReportSection quizId={selectedQuiz.id} />
                )}
                <SecurityEventsModal
                    detail={securityDetail}
                    loading={loadingSecurityDetail}
                    onClose={() => setSecurityDetail(null)}
                />
            </div>
        );
    }

    const avgGradeBadge = reportSummary.attemptsCount > 0 ? academicGradeMeta(reportSummary.averageScore) : null;
    const activePieItems = gradeDistribution.items.filter((item) => item.value > 0);

    return (
        <div className="teacher-reports-overview">
            {!isAdminView && (
                <div className="teacher-heading teacher-heading--reports">
                    <div className="teacher-heading-text teacher-heading-text--portal-page">
                        <h2>Báo cáo &amp; Thống kê</h2>
                        <p>Theo dõi kết quả thang 10, phân bố học lực, tỷ lệ đạt chuẩn và tiến độ hoàn thành các bài thi học phần.</p>
                    </div>
                </div>
            )}

            {/* Tầng 1: Thanh lọc học vụ gọn 1 dòng */}
            <section className="teacher-report-toolbar teacher-report-toolbar--ribbon" aria-label="Bộ lọc báo cáo">
                <div className="teacher-report-toolbar__top">
                    <div className="teacher-report-toolbar__intro">
                        <span aria-hidden="true"><CalendarDays size={16} /></span>
                        <strong>Bộ lọc học vụ</strong>
                        <small>{refreshing ? 'Đang cập nhật dữ liệu…' : `${filteredReports.length}/${reports.length} bài thi`}</small>
                    </div>
                    {hasLocalFilters && (
                        <button
                            type="button"
                            className="teacher-report-clear-btn"
                            onClick={resetLocalFilters}
                        >
                            <RotateCcw size={13} aria-hidden="true" />
                            <span>Xóa lọc</span>
                        </button>
                    )}
                </div>
                <div className="teacher-report-toolbar__controls has-class-filter">
                    <label className="teacher-report-filter-field">
                        <span>Thời gian</span>
                        <select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Lọc báo cáo theo thời gian">
                            <option value="7d">7 ngày qua</option>
                            <option value="month">Tháng này</option>
                            <option value="custom">Tùy chỉnh</option>
                        </select>
                    </label>
                    <label className="teacher-report-filter-field">
                        <span>Học phần</span>
                        <select
                            value={courseFilter}
                            onChange={(event) => {
                                setCourseFilter(event.target.value);
                                setClassFilter('all');
                            }}
                            aria-label="Lọc báo cáo theo học phần"
                        >
                            <option value="all">Tất cả học phần</option>
                            {courseOptions.map((course) => (
                                <option value={course.id} key={course.id}>{course.name}</option>
                            ))}
                        </select>
                    </label>
                    <label className="teacher-report-filter-field">
                        <span>Lớp học phần</span>
                        <select
                            value={classFilter}
                            onChange={(event) => setClassFilter(event.target.value)}
                            aria-label="Lọc báo cáo theo lớp học phần"
                        >
                            <option value="all">Tất cả lớp học phần</option>
                            {classOptions.map((cls) => (
                                <option value={cls.id} key={cls.id}>{cls.name}</option>
                            ))}
                        </select>
                    </label>
                    <label className="teacher-report-filter-field teacher-report-filter-field--search">
                        <span>Tìm kiếm bài thi</span>
                        <span className="teacher-report-search-control">
                            <Search size={15} aria-hidden="true" />
                            <input
                                type="search"
                                value={reportSearch}
                                onChange={(event) => setReportSearch(event.target.value)}
                                placeholder="Tên bài thi, mã HP, mã lớp..."
                                aria-label="Tìm kiếm bài thi trong báo cáo"
                            />
                        </span>
                    </label>
                    {period === 'custom' && (
                        <div className="teacher-report-custom-range">
                            <label className="teacher-report-filter-field">
                                <span>Từ ngày</span>
                                <input type="date" value={customStart} max={customEnd} onChange={(event) => setCustomStart(event.target.value)} />
                            </label>
                            <label className="teacher-report-filter-field">
                                <span>Đến ngày</span>
                                <input type="date" value={customEnd} min={customStart} max={dateFromNow(0)} onChange={(event) => setCustomEnd(event.target.value)} />
                            </label>
                        </div>
                    )}
                </div>
            </section>

            {/* Tầng 2: 4 Thẻ chỉ số điều hành khảo thí (Executive Academic KPIs) */}
            <section className="teacher-report-summary-grid" aria-label="Tóm tắt báo cáo">
                {summaryCards.map((card) => (
                    <article className={`teacher-report-summary-card teacher-report-summary-card--${card.tone}`} key={card.key}>
                        <span className="teacher-report-summary-card__icon" aria-hidden="true">
                            {createElement(card.icon, { size: 19 })}
                        </span>
                        <div className="teacher-report-summary-card__copy">
                            <span>{card.label}</span>
                            <div className="teacher-report-summary-card__value-row">
                                <strong>{card.value}</strong>
                                {card.key === 'averageScore' && avgGradeBadge && (
                                    <em className={`teacher-report-grade-chip ${avgGradeBadge.tone}`}>
                                        {avgGradeBadge.label}
                                    </em>
                                )}
                            </div>
                        </div>
                        {card.key === 'passRate' && (
                            <div className="teacher-report-kpi-bar" aria-hidden="true">
                                <span
                                    className={`is-${passTone(reportSummary.passRate)}`}
                                    style={{ width: `${Math.min(100, Math.max(0, reportSummary.passRate))}%` }}
                                />
                            </div>
                        )}
                        <small className={`teacher-report-trend teacher-report-trend--${card.trend.tone}`}>
                            {card.trend.tone === 'positive' && <TrendingUp size={12} aria-hidden="true" />}
                            {card.trend.tone === 'negative' && <TrendingDown size={12} aria-hidden="true" />}
                            {card.trend.text}
                        </small>
                    </article>
                ))}
            </section>

            {/* Tầng 3: Bố cục 2 biểu đồ song song (60% So sánh bài thi / 40% Phân bố Xếp loại) */}
            <div className="teacher-report-analytics-grid">
                <section className="teacher-report-chart-card" aria-labelledby="teacher-report-chart-title">
                    <header>
                        <div className="teacher-report-chart-card__title">
                            <span aria-hidden="true"><BarChart3 size={17} /></span>
                            <div>
                                <h3 id="teacher-report-chart-title">
                                    {chartMetric === 'performance' ? 'Điểm TB hệ 10 theo bài thi' : 'Lượt nộp theo bài thi'}
                                </h3>
                                <p>
                                    {chartMetric === 'performance'
                                        ? 'So sánh điểm trung bình thang 10 (tối đa 8 bài thi nổi bật).'
                                        : 'Tối đa 8 bài thi có lượt nộp cao nhất trong khoảng đã chọn.'}
                                </p>
                            </div>
                        </div>
                        <div className="teacher-report-chart-switch" role="tablist" aria-label="Chuyển đổi chỉ số biểu đồ">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={chartMetric === 'submissions'}
                                className={chartMetric === 'submissions' ? 'is-active' : ''}
                                onClick={() => setChartMetric('submissions')}
                            >
                                Lượt nộp
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={chartMetric === 'performance'}
                                className={chartMetric === 'performance' ? 'is-active' : ''}
                                onClick={() => setChartMetric('performance')}
                            >
                                Điểm TB (/10)
                            </button>
                        </div>
                    </header>
                    {chartData.length > 0 ? (
                        <div
                            className="teacher-report-chart"
                            role="img"
                            aria-label={
                                chartMetric === 'performance'
                                    ? 'Biểu đồ thanh ngang điểm trung bình hệ 10 theo bài thi'
                                    : 'Biểu đồ thanh ngang lượt nộp theo bài thi'
                            }
                            style={{ height: `${Math.max(210, chartData.length * 36 + 26)}px` }}
                        >
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} layout="vertical" margin={{ top: 8, right: 48, left: 6, bottom: 4 }}>
                                    <CartesianGrid stroke="#e8edf3" strokeDasharray="3 3" horizontal={false} />
                                    <XAxis
                                        type="number"
                                        domain={chartMetric === 'performance' ? [0, 10] : [0, 'auto']}
                                        allowDecimals={chartMetric === 'performance'}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#8492a6', fontSize: 11 }}
                                    />
                                    <YAxis type="category" dataKey="fullName" width={178} axisLine={false} tickLine={false} tick={<QuizAxisTick />} interval={0} />
                                    <Tooltip
                                        cursor={{ fill: 'rgba(37, 99, 235, 0.04)' }}
                                        labelFormatter={(label, payload) => payload?.[0]?.payload?.fullName || label}
                                        formatter={(value, _name, entry) => {
                                            const row = entry?.payload;
                                            if (chartMetric === 'performance') {
                                                return [`${Number(value).toFixed(2)}/10 (Đạt ${row?.passRate ?? 0}% · ${row?.submissions ?? 0} lượt)`, 'Điểm trung bình'];
                                            }
                                            return [`${value} lượt (TB ${row?.score10?.toFixed(2) ?? '0.00'}/10 · Đạt ${row?.passRate ?? 0}%)`, 'Lượt nộp'];
                                        }}
                                        contentStyle={{ border: '1px solid #dbe3ee', borderRadius: 10, boxShadow: '0 12px 28px rgba(15, 23, 42, 0.1)', fontSize: 12 }}
                                    />
                                    <Bar
                                        dataKey={chartMetric === 'performance' ? 'score10' : 'submissions'}
                                        fill={chartMetric === 'performance' ? '#4f46e5' : '#2563eb'}
                                        radius={[0, 6, 6, 0]}
                                        barSize={18}
                                    >
                                        <LabelList
                                            dataKey={chartMetric === 'performance' ? 'score10' : 'submissions'}
                                            position="right"
                                            fill="#334155"
                                            fontSize={11}
                                            fontWeight={700}
                                            formatter={(val) => (chartMetric === 'performance' ? `${Number(val).toFixed(1)}` : val)}
                                        />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <TeacherState icon={BarChart3} title="Chưa có lượt nộp trong khoảng này" description="Thử mở rộng bộ lọc thời gian hoặc chọn học phần khác." />
                    )}
                </section>

                <section className="teacher-report-chart-card teacher-report-donut-card" aria-labelledby="teacher-report-donut-title">
                    <header>
                        <div className="teacher-report-chart-card__title">
                            <span className="is-indigo" aria-hidden="true"><PieChartIcon size={17} /></span>
                            <div>
                                <h3 id="teacher-report-donut-title">Phân bố xếp loại học lực</h3>
                                <p>Cơ cấu điểm số thang 10 của các lượt nộp đã chấm.</p>
                            </div>
                        </div>
                        <strong>{gradeDistribution.total} lượt</strong>
                    </header>

                    {gradeDistribution.total > 0 ? (
                        <div className="teacher-report-donut-body">
                            <div className="teacher-report-donut-visual" role="img" aria-label="Biểu đồ tròn phân bố xếp loại học lực">
                                <ResponsiveContainer width="100%" height={184}>
                                    <PieChart>
                                        <Pie
                                            data={activePieItems}
                                            dataKey="value"
                                            nameKey="label"
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={54}
                                            outerRadius={78}
                                            paddingAngle={activePieItems.length > 1 ? 3 : 0}
                                            strokeWidth={0}
                                            isAnimationActive={false}
                                        >
                                            {activePieItems.map((entry) => (
                                                <Cell key={entry.key} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            formatter={(value, name, item) => [`${value} lượt (${item?.payload?.percent ?? 0}%)`, name]}
                                            contentStyle={{ border: '1px solid #dbe3ee', borderRadius: 10, boxShadow: '0 10px 24px rgba(15, 23, 42, 0.1)', fontSize: 12 }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="teacher-report-donut-center" aria-hidden="true">
                                    <strong>{reportSummary.passRate}%</strong>
                                    <span>Đạt chuẩn</span>
                                </div>
                            </div>

                            <div className="teacher-report-donut-legend">
                                {gradeDistribution.items.map((tier) => (
                                    <div key={tier.key} className="teacher-report-donut-legend__row">
                                        <span className="teacher-report-donut-legend__dot" style={{ backgroundColor: tier.color }} />
                                        <span className="teacher-report-donut-legend__name">{tier.label}</span>
                                        <strong className="teacher-report-donut-legend__count">{tier.value}</strong>
                                        <small className="teacher-report-donut-legend__pct">{tier.percent}%</small>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="teacher-report-donut-empty">
                            <Award size={28} />
                            <strong>Chưa có dữ liệu xếp loại</strong>
                            <span>Biểu đồ phân bố học lực sẽ tự động hiển thị khi có lượt nộp bài.</span>
                        </div>
                    )}
                </section>
            </div>

            {/* Tầng 4: Bảng theo dõi chi tiết từng bài thi & ca thi (hỗ trợ card mobile) */}
            <div className="qbank-table-container teacher-report-table-card">
                <div className="teacher-report-table-headbar">
                    <div>
                        <h3>Danh sách bài thi &amp; Ca thi học phần</h3>
                        <p>Nhấn vào từng bài thi để xem bảng điểm chi tiết, chống gian lận, phân tích CTT và mức đạt CLO/Rubric.</p>
                    </div>
                    <span className="teacher-report-table-count">{filteredReports.length} bài thi</span>
                </div>
                <table className="qbank-table teacher-report-table" aria-label="Báo cáo theo bài thi">
                    <thead>
                        <tr>
                            <th>Bài thi &amp; Học phần</th>
                            <th>Trạng thái</th>
                            <th>Lượt nộp</th>
                            <th>Điểm TB (/10)</th>
                            <th>Tỷ lệ đạt</th>
                            <th><span className="sr-only">Thao tác</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredReports.map((report) => {
                            const totalAttempts = Number(report.total_attempts || 0);
                            const rate = totalAttempts > 0
                                ? Math.round((Number(report.passed_attempts || 0) / totalAttempts) * 100)
                                : 0;
                            const average = Number(report.average_score || 0);
                            const rateTone = passTone(rate);
                            const reportCourseLabel = report.course_code
                                ? `[${report.course_code}] ${report.course_name || ''}`.trim()
                                : (report.course_name || 'Chưa gắn học phần');
                            const reportClassLabel = report.class_code ? ` · Lớp ${report.class_code}` : '';
                            const isReleased = report.results_released === true
                                || report.results_released === 1
                                || report.results_released === '1';
                            const highViolations = Number(report.high_violation_count || 0);
                            return (
                                <tr key={report.id}>
                                    <td data-label="Bài thi">
                                        <div className="teacher-report-table__quiz">
                                            <strong>{report.title}</strong>
                                            <span>{reportCourseLabel}{reportClassLabel}</span>
                                            <div className="teacher-report-table__pills">
                                                {totalAttempts > 0 && (
                                                    <em className={`teacher-report-mini-pill ${isReleased ? 'is-released' : 'is-pending'}`}>
                                                        {isReleased ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                                                        {isReleased ? 'Đã công bố điểm' : 'Chưa trả điểm'}
                                                    </em>
                                                )}
                                                {highViolations > 0 && (
                                                    <em className="teacher-report-mini-pill is-warning">
                                                        <ShieldAlert size={11} />
                                                        {highViolations} cảnh báo gian lận
                                                    </em>
                                                )}
                                            </div>
                                        </div>
                                    </td>
                                    <td data-label="Trạng thái">
                                        <span className={`teacher-status teacher-status--${report.status}`}>
                                            {report.status === 'published' ? 'Đang mở' : report.status === 'draft' ? 'Bản nháp' : 'Đã đóng'}
                                        </span>
                                    </td>
                                    <td data-label="Lượt nộp">
                                        <div className="teacher-report-attempt-cell">
                                            <span className="teacher-report-attempt-count">{totalAttempts} lượt</span>
                                            {Number(report.unique_students || 0) > 0 && (
                                                <small>{report.unique_students} sinh viên</small>
                                            )}
                                        </div>
                                    </td>
                                    <td data-label="Điểm TB">
                                        <span className={`teacher-report-score teacher-report-score--${scoreTone(average)}`}>
                                            {formatScoreScale10(average, { decimals: 2 })}
                                        </span>
                                    </td>
                                    <td data-label="Tỷ lệ đạt">
                                        <div className="teacher-report-pass-rate">
                                            <div className="teacher-report-pass-rate__track" aria-hidden="true">
                                                <div className={`teacher-report-pass-rate__fill is-${rateTone}`} style={{ width: `${rate}%` }} />
                                            </div>
                                            <span>{rate}%</span>
                                        </div>
                                    </td>
                                    <td data-label="Thao tác">
                                        <button
                                            type="button"
                                            className="teacher-report-action"
                                            aria-label={`Xem chi tiết báo cáo ${report.title}`}
                                            onClick={() => { setSelectedQuiz(report); loadAttempts(report.id); }}
                                        >
                                            Phân tích <ArrowRight size={14} aria-hidden="true" />
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                        {filteredReports.length === 0 && (
                            <tr><td colSpan="6"><TeacherState icon={Search} title="Không tìm thấy bài thi phù hợp" description="Thử thay đổi từ khóa, học phần hoặc khoảng thời gian." /></td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
