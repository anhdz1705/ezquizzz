import { Fragment, createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
    Activity,
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    Award,
    BarChart3,
    BookOpen,
    CalendarDays,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Eye,
    FileSpreadsheet,
    GitCompare,
    GraduationCap,
    Layers,
    List,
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
    X,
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
import SecurityEventsModal from './SecurityEventsModal';
import ExamRoomMonitor from './ExamRoomMonitor';
import QuizCloReportSection from './QuizCloReportSection';
import ItemAnalysisSection from './ItemAnalysisSection';
import { formatScoreOutOf100, formatScoreScale10 } from '../lib/scoreFormat';

const ATTEMPTS_PAGE_SIZE = 10;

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
    if (score >= 85) return 'high';
    if (score >= 50) return 'medium';
    return 'low';
};

const passTone = (rate) => {
    if (rate >= 80) return 'high';
    if (rate >= 50) return 'medium';
    return 'low';
};

const RUBRIC_TONE_STYLES = {
    success: { bg: '#dcfce7', fg: '#15803d', border: '#86efac', toneClass: 'is-excellent' },
    info: { bg: '#dbeafe', fg: '#1d4ed8', border: '#93c5fd', toneClass: 'is-good' },
    warning: { bg: '#fef3c7', fg: '#b45309', border: '#fcd34d', toneClass: 'is-average' },
    danger: { bg: '#fee2e2', fg: '#b91c1c', border: '#fca5a5', toneClass: 'is-fail' },
};

const DEFAULT_REPORT_RUBRIC_LEVELS = [
    { level: 1, label: 'Mức 1 - Chưa đạt', min_percent: 0, max_percent: 49.99, tone: 'danger' },
    { level: 2, label: 'Mức 2 - Đạt yêu cầu', min_percent: 50, max_percent: 69.99, tone: 'warning' },
    { level: 3, label: 'Mức 3 - Khá / Đạt chuẩn', min_percent: 70, max_percent: 84.99, tone: 'info' },
    { level: 4, label: 'Mức 4 - Giỏi / Xuất sắc', min_percent: 85, max_percent: 100, tone: 'success' },
];

const parseReportRubricLevels = (rawLevels) => {
    let parsed = rawLevels;
    if (typeof parsed === 'string') {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            parsed = null;
        }
    }
    if (!Array.isArray(parsed) || parsed.length < 2) {
        return DEFAULT_REPORT_RUBRIC_LEVELS;
    }
    const tones = ['danger', 'warning', 'info', 'success'];
    return [...parsed]
        .map((item, idx) => ({
            level: Number(item?.level || idx + 1),
            label: String(item?.label || `Mức ${idx + 1}`).trim(),
            min_percent: Math.max(0, Math.min(100, Number(item?.min_percent ?? 0))),
            max_percent: Math.max(0, Math.min(100, Number(item?.max_percent ?? 100))),
            tone: item?.tone || tones[Math.min(idx, tones.length - 1)],
        }))
        .sort((a, b) => a.level - b.level);
};

const resolveRubricLevelForScore = (scorePercent, rawLevels = null) => {
    const pct = Math.max(0, Math.min(100, Number(scorePercent || 0)));
    const levels = parseReportRubricLevels(rawLevels);
    for (let i = levels.length - 1; i >= 0; i -= 1) {
        if (pct >= levels[i].min_percent) return levels[i];
    }
    return levels[0];
};

const academicGradeMeta = (scorePercent, rawLevels = null) => {
    const matched = resolveRubricLevelForScore(scorePercent, rawLevels);
    const style = RUBRIC_TONE_STYLES[matched.tone] || RUBRIC_TONE_STYLES.info;
    return {
        label: matched.label.replace(' - ', ' · '),
        tone: style.toneClass,
    };
};

const convertScorePercentToUniversityScale = (scorePercent, rawLevels = null) => {
    const pct = Math.max(0, Math.min(100, Number(scorePercent || 0)));
    const score10 = Math.round((pct / 10) * 100) / 100;
    const matched = resolveRubricLevelForScore(pct, rawLevels);
    const style = RUBRIC_TONE_STYLES[matched.tone] || RUBRIC_TONE_STYLES.info;
    const shortClassification = matched.label.includes(' - ')
        ? matched.label.split(' - ').slice(1).join(' - ')
        : matched.label;
    return {
        level: matched.level,
        score10: score10.toFixed(2),
        percent: pct.toFixed(1),
        rubricLabel: matched.label,
        classification: shortClassification,
        bg: style.bg,
        fg: style.fg,
        border: style.border,
    };
};

const GRADE_TIERS = [
    { key: 'excellent', label: 'Mức 4 · Giỏi / Xuất sắc (8.5 – 10.0đ)', shortLabel: 'Mức 4 · Giỏi/XS', color: '#10b981' },
    { key: 'good', label: 'Mức 3 · Khá / Đạt chuẩn (7.0 – 8.4đ)', shortLabel: 'Mức 3 · Khá', color: '#3b82f6' },
    { key: 'average', label: 'Mức 2 · Đạt yêu cầu (5.0 – 6.9đ)', shortLabel: 'Mức 2 · Đạt YC', color: '#f59e0b' },
    { key: 'fail', label: 'Mức 1 · Chưa đạt (< 5.0đ)', shortLabel: 'Mức 1 · Chưa đạt', color: '#ef4444' },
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

export default function ReportPanel({
    initialQuizId = '',
    initialCourseId = '',
    initialView = '',
    onInitialQuizHandled,
    onInitialViewHandled,
    isAdminView = false,
    onDetailViewChange,
    onReportMutated,
}) {
    const [reports, setReports] = useState([]);
    const [teacherCourses, setTeacherCourses] = useState([]);
    const [teacherClasses, setTeacherClasses] = useState([]);
    const [reportMeta, setReportMeta] = useState({ trends: {}, trendLabels: {}, range: {} });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [period, setPeriod] = useState('all');
    const [customStart, setCustomStart] = useState(() => dateFromNow(-6));
    const [customEnd, setCustomEnd] = useState(() => dateFromNow(0));
    const [semesterFilter, setSemesterFilter] = useState('all');
    const [teacherFilter, setTeacherFilter] = useState('all');
    const [courseFilter, setCourseFilter] = useState(() => (initialCourseId ? String(initialCourseId) : 'all'));
    const [classFilter, setClassFilter] = useState('all');
    const [examTypeFilter, setExamTypeFilter] = useState('all'); // 'all' | 'final' | 'regular'
    const [reportStatusFilter, setReportStatusFilter] = useState(() => (
        initialView === 'unreleased' || initialView === 'violations' ? initialView : 'all'
    ));
    const [reportSearch, setReportSearch] = useState('');
    const [reportPage, setReportPage] = useState(1);
    const [reportPageSize, setReportPageSize] = useState(10);
    const [reportTableMode, setReportTableMode] = useState('grouped');
    const [collapsedReportCourses, setCollapsedReportCourses] = useState({});
    const [chartMetric, setChartMetric] = useState('performance'); // 'performance' | 'passRate'
    const [adminChartMode, setAdminChartMode] = useState('courses'); // 'courses' | 'parity'
    const [parityCourseId, setParityCourseId] = useState('');
    const [selectedQuiz, setSelectedQuiz] = useState(null);
    const [attempts, setAttempts] = useState([]);
    const [quizRoster, setQuizRoster] = useState({ eligible: 0, submitted: 0, absentStudents: [], bannedStudents: [] });
    const [attemptPage, setAttemptPage] = useState(1);
    const [loadingAttempts, setLoadingAttempts] = useState(false);
    const [reportView, setReportView] = useState('results');
    const [cloReportData, setCloReportData] = useState(null);
    const [itemAnalysisCache, setItemAnalysisCache] = useState({});
    const [detailAttemptModal, setDetailAttemptModal] = useState(null);
    const [securityDetail, setSecurityDetail] = useState(null);
    const [loadingSecurityDetail, setLoadingSecurityDetail] = useState(false);
    const [releasingResults, setReleasingResults] = useState(false);
    const [exportingExcel, setExportingExcel] = useState(false);
    const [exportingSummaryExcel, setExportingSummaryExcel] = useState(false);
    const [attemptKeyword, setAttemptKeyword] = useState('');
    const [attemptResultFilter, setAttemptResultFilter] = useState('all');
    const [attemptRubricFilter, setAttemptRubricFilter] = useState('all');
    const [attemptExamSetFilter, setAttemptExamSetFilter] = useState('all');
    const [attemptCloFailFilter, setAttemptCloFailFilter] = useState('');
    const handledInitialQuizRef = useRef('');
    const studentTableRef = useRef(null);

    useEffect(() => {
        if (initialCourseId) {
            setCourseFilter(String(initialCourseId));
            setClassFilter('all');
            setReportPage(1);
        }
    }, [initialCourseId]);

    useEffect(() => {
        if (initialView === 'unreleased' || initialView === 'violations') {
            setReportStatusFilter(initialView);
            setReportPage(1);
            onInitialViewHandled?.();
        }
    }, [initialView, onInitialViewHandled]);

    useEffect(() => {
        onDetailViewChange?.(Boolean(selectedQuiz));
        return () => {
            onDetailViewChange?.(false);
        };
    }, [selectedQuiz, onDetailViewChange]);

    useEffect(() => {
        let active = true;
        Promise.all([
            typeof api.getCourses === 'function' ? api.getCourses().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
            typeof api.getTeacherClasses === 'function' ? api.getTeacherClasses().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
        ]).then(([coursesRes, classesRes]) => {
            if (!active) return;
            const courseList = coursesRes?.courses || coursesRes?.data || (Array.isArray(coursesRes) ? coursesRes : []);
            const classList = classesRes?.classes || classesRes?.data || (Array.isArray(classesRes) ? classesRes : []);
            setTeacherCourses(Array.isArray(courseList) ? courseList : []);
            setTeacherClasses(Array.isArray(classList) ? classList : []);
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

    const semesterOptions = useMemo(() => {
        const entries = new Map();
        reports.forEach((item) => {
            if (item?.semester_id == null) return;
            if (item.semester_is_active === false || item.semester_is_active === 0 || item.semester_is_active === '0') {
                return;
            }
            const id = String(item.semester_id);
            if (!entries.has(id)) {
                entries.set(id, item.semester_name || item.semester_code || `Học kỳ #${id}`);
            }
        });
        return Array.from(entries, ([id, name]) => ({ id, name }));
    }, [reports]);

    const teacherOptions = useMemo(() => {
        const entries = new Map();
        reports.forEach((item) => {
            if (item?.teacher_id == null) return;
            const id = String(item.teacher_id);
            if (!entries.has(id)) {
                entries.set(id, item.teacher_name || `Giảng viên #${id}`);
            }
        });
        return Array.from(entries, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    }, [reports]);

    const filteredReports = useMemo(() => {
        const normalizedSearch = reportSearch.trim().toLocaleLowerCase('vi');
        return reports.filter((item) => {
            if (semesterFilter !== 'all' && String(item.semester_id) !== semesterFilter) return false;
            if (teacherFilter !== 'all' && String(item.teacher_id) !== teacherFilter) return false;
            if (courseFilter !== 'all' && String(item.course_id) !== courseFilter) return false;
            if (classFilter !== 'all' && String(item.class_id) !== classFilter) return false;
            if (examTypeFilter !== 'all') {
                const isFinal = Number(item.is_final_exam || 0) === 1 || item.exam_type === 'final';
                if (examTypeFilter === 'final' && !isFinal) return false;
                if (examTypeFilter === 'regular' && isFinal) return false;
            }
            if (reportStatusFilter === 'published' && item.status !== 'published') return false;
            if (reportStatusFilter === 'closed' && item.status === 'published') return false;
            if (reportStatusFilter === 'released') {
                const isRel = item.results_released === true || item.results_released === 1 || item.results_released === '1';
                if (!isRel) return false;
            }
            if (reportStatusFilter === 'unreleased') {
                const isRel = item.results_released === true || item.results_released === 1 || item.results_released === '1';
                if (isRel || Number(item.total_attempts || 0) === 0) return false;
            }
            if (reportStatusFilter === 'violations' && Number(item.high_violation_count || 0) <= 0) return false;
            if (!normalizedSearch) return true;
            const haystack = [
                item.title,
                item.course_code,
                item.course_name,
                item.class_code,
                item.class_name,
                item.teacher_name,
                item.semester_name,
            ]
                .filter(Boolean)
                .join(' ')
                .toLocaleLowerCase('vi');
            return haystack.includes(normalizedSearch);
        });
    }, [classFilter, courseFilter, examTypeFilter, reportSearch, reportStatusFilter, reports, semesterFilter, teacherFilter]);

    const allGroupedReportsByCourse = useMemo(() => {
        const groups = [];
        const map = new Map();
        filteredReports.forEach((report) => {
            const key = report.course_id != null
                ? String(report.course_id)
                : (report.course_code || 'UNASSIGNED');
            if (!map.has(key)) {
                const group = {
                    key,
                    courseId: report.course_id != null ? String(report.course_id) : '',
                    courseCode: report.course_code || 'HP',
                    courseName: report.course_name || 'Học phần chung',
                    items: [],
                    totalAttempts: 0,
                    passedAttempts: 0,
                    weightedScoreSum: 0,
                    classesSet: new Set(),
                };
                map.set(key, group);
                groups.push(group);
            }
            const g = map.get(key);
            g.items.push(report);
            const att = Number(report.total_attempts || 0);
            const pass = Number(report.passed_attempts || 0);
            const avg = Number(report.average_score || 0);
            g.totalAttempts += att;
            g.passedAttempts += pass;
            g.weightedScoreSum += avg * att;
            if (report.class_code) g.classesSet.add(report.class_code);
        });
        return groups.map((g) => ({
            ...g,
            avgScorePercent: g.totalAttempts > 0 ? Math.round((g.weightedScoreSum / g.totalAttempts) * 10) / 10 : 0,
            passRate: g.totalAttempts > 0 ? Math.round((g.passedAttempts / g.totalAttempts) * 100) : 0,
        }));
    }, [filteredReports]);

    const reportTotalPages = reportTableMode === 'grouped'
        ? Math.max(1, Math.ceil(allGroupedReportsByCourse.length / reportPageSize))
        : Math.max(1, Math.ceil(filteredReports.length / reportPageSize));
    const safeReportPage = Math.min(reportPage, reportTotalPages);
    const pagedReports = useMemo(() => {
        const start = (safeReportPage - 1) * reportPageSize;
        return filteredReports.slice(start, start + reportPageSize);
    }, [filteredReports, safeReportPage, reportPageSize]);

    /* ── Nhóm danh sách báo cáo theo Học phần (gom trước khi phân trang để không bao giờ bị cắt đôi môn) ── */
    const groupedReportsByCourse = useMemo(() => {
        const start = (safeReportPage - 1) * reportPageSize;
        return allGroupedReportsByCourse.slice(start, start + reportPageSize);
    }, [allGroupedReportsByCourse, safeReportPage, reportPageSize]);

    const totalCoursesCountInFiltered = useMemo(() => {
        const keys = new Set(filteredReports.map((r) => (r.course_id != null ? String(r.course_id) : (r.course_code || 'UNASSIGNED'))));
        return keys.size;
    }, [filteredReports]);

    const toggleReportCourseCollapse = useCallback((courseKey) => {
        setCollapsedReportCourses((prev) => ({
            ...prev,
            [courseKey]: !prev[courseKey],
        }));
    }, []);

    const allReportCoursesCollapsed = useMemo(() => {
        if (!groupedReportsByCourse.length) return false;
        return groupedReportsByCourse.every((g) => Boolean(collapsedReportCourses[g.key]));
    }, [collapsedReportCourses, groupedReportsByCourse]);

    const toggleAllReportCourses = useCallback(() => {
        if (allReportCoursesCollapsed) {
            setCollapsedReportCourses({});
            return;
        }
        const next = {};
        groupedReportsByCourse.forEach((g) => {
            next[g.key] = true;
        });
        setCollapsedReportCourses(next);
    }, [allReportCoursesCollapsed, groupedReportsByCourse]);

    const reportSummary = useMemo(() => {
        const attemptsCount = filteredReports.reduce((sum, item) => sum + Number(item.total_attempts || 0), 0);
        const studentsCount = filteredReports.reduce((sum, item) => sum + Number(item.unique_students || 0), 0);
        const weightedScore = filteredReports.reduce((sum, item) => sum + (Number(item.average_score || 0) * Number(item.total_attempts || 0)), 0);
        const passed = filteredReports.reduce((sum, item) => sum + Number(item.passed_attempts || 0), 0);
        const activeQuizzesCount = filteredReports.filter((item) => Number(item.total_attempts || 0) > 0).length;
        const openQuizzesCount = filteredReports.filter((item) => item.status === 'published').length;
        const releasedQuizzesCount = filteredReports.filter((item) => (
            item.results_released === true || item.results_released === 1 || item.results_released === '1'
        )).length;
        const unreleasedQuizzesCount = filteredReports.filter((item) => {
            const isRel = item.results_released === true || item.results_released === 1 || item.results_released === '1';
            return !isRel && Number(item.total_attempts || 0) > 0;
        }).length;
        const highViolationTotal = filteredReports.reduce((sum, item) => sum + Number(item.high_violation_count || 0), 0);
        const highViolationQuizzesCount = filteredReports.filter((item) => Number(item.high_violation_count || 0) > 0).length;
        const actionNeededQuizzesCount = filteredReports.filter((item) => {
            const isRel = item.results_released === true || item.results_released === 1 || item.results_released === '1';
            const isUnreleasedWithAttempts = !isRel && Number(item.total_attempts || 0) > 0;
            const hasHighViolations = Number(item.high_violation_count || 0) > 0;
            return isUnreleasedWithAttempts || hasHighViolations;
        }).length;
        const classSet = new Set();
        filteredReports.forEach((item) => {
            if (item.class_id != null) classSet.add(`id:${item.class_id}`);
            else if (item.class_code) classSet.add(`code:${item.class_code}`);
        });

        const finalExamQuizzesCount = filteredReports.filter((item) => Number(item.is_final_exam || 0) === 1 || item.exam_type === 'final').length;
        const regularQuizzesCount = Math.max(0, filteredReports.length - finalExamQuizzesCount);

        return {
            attemptsCount,
            studentsCount,
            passedCount: passed,
            failCount: Math.max(0, attemptsCount - passed),
            activeQuizzesCount,
            openQuizzesCount,
            releasedQuizzesCount,
            unreleasedQuizzesCount,
            highViolationTotal,
            highViolationQuizzesCount,
            actionNeededQuizzesCount,
            activeClassesCount: classSet.size,
            finalExamQuizzesCount,
            regularQuizzesCount,
            bannedStudentsCount: Number(reportMeta?.adminMeta?.bannedStudentsCount || 0),
            averageScore: attemptsCount ? Math.round((weightedScore / attemptsCount) * 10) / 10 : 0,
            passRate: attemptsCount ? Math.round((passed / attemptsCount) * 100) : 0,
        };
    }, [filteredReports, reportMeta?.adminMeta?.bannedStudentsCount]);

    const statusTabCounts = useMemo(() => {
        const base = reports.filter((item) => {
            if (semesterFilter !== 'all' && String(item.semester_id) !== semesterFilter) return false;
            if (teacherFilter !== 'all' && String(item.teacher_id) !== teacherFilter) return false;
            if (courseFilter !== 'all' && String(item.course_id) !== courseFilter) return false;
            if (classFilter !== 'all' && String(item.class_id) !== classFilter) return false;
            if (examTypeFilter !== 'all') {
                const isFinal = Number(item.is_final_exam || 0) === 1 || item.exam_type === 'final';
                if (examTypeFilter === 'final' && !isFinal) return false;
                if (examTypeFilter === 'regular' && isFinal) return false;
            }
            return true;
        });
        return {
            all: base.length,
            published: base.filter((i) => i.status === 'published').length,
            unreleased: base.filter((i) => {
                const isRel = i.results_released === true || i.results_released === 1 || i.results_released === '1';
                return !isRel && Number(i.total_attempts || 0) > 0;
            }).length,
            released: base.filter((i) => i.results_released === true || i.results_released === 1 || i.results_released === '1').length,
            violations: base.filter((i) => Number(i.high_violation_count || 0) > 0).length,
        };
    }, [reports, semesterFilter, teacherFilter, courseFilter, classFilter, examTypeFilter]);

    // Admin Analytics: Xếp hạng Học phần & Đối sánh độ đồng đều giữa các Lớp cùng một Học phần
    const adminCourseRankingData = useMemo(() => {
        const map = new Map();
        filteredReports.forEach((item) => {
            const att = Number(item.total_attempts || 0);
            if (att <= 0) return;
            const key = item.course_id != null ? String(item.course_id) : (item.course_code || 'OTHER');
            if (!map.has(key)) {
                map.set(key, {
                    courseId: key,
                    code: item.course_code || 'HP',
                    name: item.course_name || 'Học phần chung',
                    fullName: item.course_code ? `[${item.course_code}] ${item.course_name || ''}`.trim() : (item.course_name || 'Học phần chung'),
                    submissions: 0,
                    passed: 0,
                    weightedScore: 0,
                    classes: new Set(),
                });
            }
            const rec = map.get(key);
            rec.submissions += att;
            rec.passed += Number(item.passed_attempts || 0);
            rec.weightedScore += Number(item.average_score || 0) * att;
            if (item.class_code || item.class_id != null) {
                rec.classes.add(item.class_code || `Lớp #${item.class_id}`);
            }
        });
        return Array.from(map.values())
            .map((r) => ({
                ...r,
                classesCount: r.classes.size,
                score10: r.submissions > 0 ? Math.round(((r.weightedScore / r.submissions) / 10) * 100) / 100 : 0,
                passRate: r.submissions > 0 ? Math.round((r.passed / r.submissions) * 100) : 0,
            }))
            .sort((a, b) => a.score10 - b.score10)
            .slice(0, 8);
    }, [filteredReports]);

    const adminParityCourses = useMemo(() => {
        const byCourse = new Map();
        filteredReports.forEach((item) => {
            const att = Number(item.total_attempts || 0);
            if (att <= 0 || item.course_id == null || (!item.class_id && !item.class_code)) return;
            const cKey = String(item.course_id);
            if (!byCourse.has(cKey)) {
                byCourse.set(cKey, {
                    id: cKey,
                    label: item.course_code ? `[${item.course_code}] ${item.course_name || ''}`.trim() : (item.course_name || `HP #${cKey}`),
                    classes: new Map(),
                });
            }
            const clsKey = String(item.class_id || item.class_code);
            const cMap = byCourse.get(cKey).classes;
            if (!cMap.has(clsKey)) {
                cMap.set(clsKey, {
                    classKey: clsKey,
                    classCode: item.class_code || `Lớp #${clsKey}`,
                    teacherName: item.teacher_name || '',
                    submissions: 0,
                    passed: 0,
                    weightedScore: 0,
                });
            }
            const rec = cMap.get(clsKey);
            rec.submissions += att;
            rec.passed += Number(item.passed_attempts || 0);
            rec.weightedScore += Number(item.average_score || 0) * att;
        });

        return Array.from(byCourse.values())
            .map((c) => {
                const classRows = Array.from(c.classes.values()).map((r) => ({
                    ...r,
                    fullName: r.teacherName ? `${r.classCode} (${r.teacherName})` : r.classCode,
                    score10: r.submissions > 0 ? Math.round(((r.weightedScore / r.submissions) / 10) * 100) / 100 : 0,
                    passRate: r.submissions > 0 ? Math.round((r.passed / r.submissions) * 100) : 0,
                })).sort((a, b) => b.score10 - a.score10);
                const scores = classRows.map((r) => r.score10);
                const maxDiff10 = scores.length >= 2 ? Math.round((Math.max(...scores) - Math.min(...scores)) * 100) / 100 : 0;
                return {
                    id: c.id,
                    label: c.label,
                    classRows,
                    classCount: classRows.length,
                    maxDiff10,
                    hasVarianceWarning: classRows.length >= 2 && maxDiff10 > 1.5,
                };
            })
            .sort((a, b) => (b.classCount - a.classCount) || (b.maxDiff10 - a.maxDiff10));
    }, [filteredReports]);

    const activeParityCourse = useMemo(() => {
        if (!adminParityCourses.length) return null;
        return adminParityCourses.find((c) => c.id === parityCourseId) || adminParityCourses[0];
    }, [adminParityCourses, parityCourseId]);

    const varianceCoursesCount = useMemo(
        () => adminParityCourses.filter((c) => c.hasVarianceWarning).length,
        [adminParityCourses]
    );

    const chartData = useMemo(() => filteredReports
        .filter((item) => Number(item.total_attempts || 0) > 0)
        .map((item) => {
            const totalAttempts = Number(item.total_attempts || 0);
            const avgPercent = Number(item.average_score || 0);
            const passRate = totalAttempts > 0
                ? Math.round((Number(item.passed_attempts || 0) / totalAttempts) * 100)
                : 0;
            return {
                fullName: item.class_code ? `${item.title} (${item.class_code})` : item.title,
                submissions: totalAttempts,
                score10: Math.round((avgPercent / 10) * 100) / 100,
                passRate,
            };
        })
        .sort((left, right) => (
            chartMetric === 'passRate'
                ? (left.passRate - right.passRate) || (left.score10 - right.score10)
                : (left.score10 - right.score10) || (left.passRate - right.passRate)
        ))
        .slice(0, 8), [chartMetric, filteredReports]);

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
                if (avg >= 85) totals.excellent += attempts;
                else if (avg >= 70) totals.good += attempts;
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

    const hasLocalFilters = semesterFilter !== 'all'
        || teacherFilter !== 'all'
        || courseFilter !== 'all'
        || classFilter !== 'all'
        || examTypeFilter !== 'all'
        || reportStatusFilter !== 'all'
        || reportSearch.trim().length > 0;

    const resetLocalFilters = () => {
        setSemesterFilter('all');
        setTeacherFilter('all');
        setCourseFilter('all');
        setClassFilter('all');
        setExamTypeFilter('all');
        setReportStatusFilter('all');
        setReportSearch('');
        setReportPage(1);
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

    const loadAttempts = (quizId, page = 1, loadRelated = true) => {
        setLoadingAttempts(true);
        if (loadRelated) {
            setReportView('results');
            setAttemptKeyword('');
            setAttemptResultFilter('all');
            setAttemptRubricFilter('all');
            setAttemptExamSetFilter('all');
            setAttemptCloFailFilter('');
            setQuizRoster({ eligible: 0, submitted: 0, absentStudents: [], bannedStudents: [] });
            setAttemptPage(1);
            setSecurityDetail(null);
            setCloReportData(null);
            setDetailAttemptModal(null);
            api.getQuizItemAnalysis(quizId)
                .then((analysisRes) => {
                    if (analysisRes) {
                        setItemAnalysisCache((prev) => ({ ...prev, [quizId]: analysisRes }));
                    }
                })
                .catch(() => {});
        }
        api.getQuizAttempts(quizId, { page, limit: 100 })
            .then(async (res) => {
                const firstPageRows = Array.isArray(res?.data) ? res.data : [];
                if (page === 1 && res?.roster) {
                    setQuizRoster({
                        eligible: Number(res.roster.eligible || 0),
                        submitted: Number(res.roster.submitted || 0),
                        absentStudents: Array.isArray(res.roster.absentStudents) ? res.roster.absentStudents : [],
                        bannedStudents: Array.isArray(res.roster.bannedStudents) ? res.roster.bannedStudents : [],
                    });
                }
                const totalPages = Math.min(Number(res?.pagination?.totalPages || 1), 20);
                if (page === 1 && totalPages > 1) {
                    const extraPages = await Promise.all(
                        Array.from({ length: totalPages - 1 }, (_, i) =>
                            api.getQuizAttempts(quizId, { page: i + 2, limit: 100 }).catch(() => ({ data: [] }))
                        )
                    );
                    const merged = firstPageRows.concat(...extraPages.map((p) => (Array.isArray(p?.data) ? p.data : [])));
                    setAttempts(merged);
                } else {
                    setAttempts(firstPageRows);
                }
            })
            .catch(e => toast.error(e.message))
            .finally(() => setLoadingAttempts(false));
    };

    useEffect(() => {
        if (loading || !initialQuizId || handledInitialQuizRef.current === String(initialQuizId)) return;
        handledInitialQuizRef.current = String(initialQuizId);
        const targetQuiz = reports.find((quiz) => String(quiz.id) === String(initialQuizId));
        if (targetQuiz) {
            setSelectedQuiz(targetQuiz);
            if (initialView === 'monitor') {
                setReportView('monitor');
            }
            loadAttempts(targetQuiz.id);
        } else {
            toast.info('Bài thi này chưa có trong dữ liệu báo cáo.');
        }
        onInitialQuizHandled?.();
    }, [initialQuizId, initialView, loading, onInitialQuizHandled, reports]);

    const openSecurityEvents = (attemptRow) => {
        const targetAttemptId = attemptRow?.attemptId ?? attemptRow?.id;
        if (!selectedQuiz?.id || !targetAttemptId) return;
        const normalizedAttempt = {
            ...attemptRow,
            attemptId: targetAttemptId,
            studentName: attemptRow.studentName || attemptRow.name,
            studentCode: attemptRow.studentCode || attemptRow.student_code || null,
            studentEmail: attemptRow.studentEmail || attemptRow.email || null,
            examSetCode: attemptRow.examSetCode || attemptRow.exam_set_code || null,
            violationLevel: attemptRow.violationLevel || attemptRow.violation_level || 'none',
            timeSpent: attemptRow.timeSpent ?? attemptRow.time_taken_seconds ?? 0,
        };
        setSecurityDetail({ attempt: normalizedAttempt, events: [] });
        setLoadingSecurityDetail(true);
        api.getQuizSecurityEvents(selectedQuiz.id, targetAttemptId)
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
            onReportMutated?.();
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
            toast.success('Đã xuất báo cáo bài thi & CLO (.xlsx) thành công.');
        } catch (error) {
            toast.error(error.message || 'Không thể xuất file Excel báo cáo.');
        } finally {
            setExportingExcel(false);
        }
    };

    const exportAdminSummaryExcel = async () => {
        if (!filteredReports.length || exportingSummaryExcel) return;
        setExportingSummaryExcel(true);
        try {
            const params = { period };
            if (period === 'custom' && customStart && customEnd) {
                params.startDate = customStart;
                params.endDate = customEnd;
            }
            if (semesterFilter !== 'all') params.semester_id = semesterFilter;
            if (courseFilter !== 'all') params.course_id = courseFilter;
            if (classFilter !== 'all') params.class_id = classFilter;
            if (teacherFilter !== 'all') params.teacher_id = teacherFilter;
            if (examTypeFilter !== 'all') params.exam_type = examTypeFilter;
            if (reportStatusFilter !== 'all') params.status_filter = reportStatusFilter;
            if (reportSearch.trim()) params.search = reportSearch.trim();

            await api.downloadReportsSummaryExcel(params);
            toast.success(`Đã xuất báo cáo tổng hợp (${filteredReports.length} ca thi) ra tệp Excel (.xlsx).`);
        } catch (error) {
            toast.error(error.message || 'Không thể xuất báo cáo tổng hợp Excel.');
        } finally {
            setExportingSummaryExcel(false);
        }
    };

    const getTrend = (key, unit = '%', compact = false, scale = 1) => {
        if (hasLocalFilters) {
            return { tone: 'neutral', text: 'Theo bộ lọc hiện tại' };
        }
        if (period === 'all' && reportMeta.range?.period === 'all') {
            return { tone: 'neutral', text: 'Toàn bộ học kỳ' };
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

    const actionNeededCount = reportSummary.actionNeededQuizzesCount;
    const distinctStudentsLabelCount = !hasLocalFilters && Number(reportMeta.currentMonth?.studentsCount || 0) > 0
        ? Number(reportMeta.currentMonth.studentsCount)
        : reportSummary.studentsCount;
    const actionNeededTargetFilter = reportSummary.highViolationQuizzesCount > 0
        ? 'violations'
        : reportSummary.unreleasedQuizzesCount > 0
            ? 'unreleased'
            : 'all';

    const summaryCards = isAdminView
        ? [
            {
                key: 'attemptsCount',
                label: 'Quy mô ca thi & Lượt nộp',
                value: reportSummary.attemptsCount,
                unitLabel: 'lượt',
                icon: Users,
                tone: 'blue',
                trend: {
                    tone: 'neutral',
                    text: `${filteredReports.length} ca (${reportSummary.finalExamQuizzesCount} KTHP · ${reportSummary.regularQuizzesCount} quá trình)`,
                },
            },
            {
                key: 'averageScore',
                label: 'Điểm TB toàn hệ thống (/10)',
                value: formatScoreScale10(reportSummary.averageScore, { decimals: 2 }),
                icon: BarChart3,
                tone: 'amber',
                trend: getTrend('averageScore', ' điểm', true, 0.1),
            },
            {
                key: 'passRate',
                label: 'Tỷ lệ đạt & Đồng đều lớp',
                value: `${reportSummary.passRate}%`,
                icon: Target,
                tone: reportSummary.attemptsCount > 0 && reportSummary.passRate < 50 ? 'danger' : 'green',
                trend: {
                    tone: varianceCoursesCount > 0 ? 'negative' : 'neutral',
                    text: varianceCoursesCount > 0
                        ? `${varianceCoursesCount} học phần có lớp lệch TB > 1.5đ`
                        : `${reportSummary.activeClassesCount} lớp học phần đồng đều`,
                },
            },
            {
                key: 'actionNeeded',
                label: 'Giám sát & Kỷ luật thi',
                value: actionNeededCount,
                unitLabel: 'ca',
                icon: actionNeededCount > 0 ? ShieldAlert : CheckCircle2,
                tone: reportSummary.highViolationQuizzesCount > 0
                    ? 'danger'
                    : reportSummary.unreleasedQuizzesCount > 0
                        ? 'violet'
                        : 'green',
                trend: {
                    tone: 'neutral',
                    text: `${reportSummary.highViolationTotal} cảnh báo cao · ${reportSummary.bannedStudentsCount} cấm thi · ${reportSummary.unreleasedQuizzesCount} chờ điểm`,
                },
                onClick: actionNeededCount > 0 ? () => { setReportStatusFilter(actionNeededTargetFilter); setReportPage(1); } : undefined,
            },
        ]
        : [
            {
                key: 'attemptsCount',
                label: 'Tổng lượt nộp bài',
                value: reportSummary.attemptsCount,
                unitLabel: 'lượt',
                icon: Users,
                tone: 'blue',
                trend: !hasLocalFilters && period === 'all' && reportMeta.range?.period === 'all'
                    ? {
                        tone: 'neutral',
                        text: reportSummary.attemptsCount > 0
                            ? `${distinctStudentsLabelCount} sinh viên · ${reportSummary.activeQuizzesCount} ca có bài`
                            : 'Chưa có lượt nộp bài',
                    }
                    : getTrend('attemptsCount'),
            },
            {
                key: 'averageScore',
                label: 'Điểm trung bình (Hệ 10)',
                value: formatScoreScale10(reportSummary.averageScore, { decimals: 2 }),
                icon: BarChart3,
                tone: 'amber',
                trend: getTrend('averageScore', ' điểm', true, 0.1),
            },
            {
                key: 'passRate',
                label: 'Tỷ lệ đạt yêu cầu',
                value: `${reportSummary.passRate}%`,
                icon: Target,
                tone: reportSummary.attemptsCount > 0 && reportSummary.passRate < 50 ? 'danger' : 'green',
                trend: getTrend('passRate', ' điểm %'),
            },
            {
                key: 'actionNeeded',
                label: 'Cần xử lý ngay',
                value: actionNeededCount,
                unitLabel: 'ca',
                icon: actionNeededCount > 0 ? ShieldAlert : CheckCircle2,
                tone: reportSummary.highViolationQuizzesCount > 0
                    ? 'danger'
                    : reportSummary.unreleasedQuizzesCount > 0
                        ? 'violet'
                        : 'green',
                trend: {
                    tone: 'neutral',
                    text: actionNeededCount > 0
                        ? `${reportSummary.unreleasedQuizzesCount} chờ trả điểm · ${reportSummary.highViolationQuizzesCount} cảnh báo cao`
                        : 'Tất cả ca thi đã ổn định',
                },
                onClick: actionNeededCount > 0 ? () => { setReportStatusFilter(actionNeededTargetFilter); setReportPage(1); } : undefined,
            },
        ];

    if (loading) {
        return (
            <div className="teacher-reports-overview teacher-reports-overview--skeleton" aria-busy="true" aria-label="Đang tải dữ liệu báo cáo">
                <div className="teacher-overview-skeleton teacher-overview-skeleton--toolbar" />
                <div className="teacher-overview-skeleton-row">
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                </div>
                <div className="teacher-overview-skeleton-grid">
                    <div className="teacher-overview-skeleton teacher-overview-skeleton--panel" />
                    <div className="teacher-overview-skeleton teacher-overview-skeleton--panel" />
                </div>
            </div>
        );
    }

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
        const passedAttemptsForQuiz = Number(
            selectedQuiz.passed_attempts
            ?? attempts.filter((attempt) => attempt.result === 'passed').length
        );
        const passRate = totalAttemptsForQuiz
            ? Math.round((passedAttemptsForQuiz / totalAttemptsForQuiz) * 100)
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

        const activeRubricLevels = parseReportRubricLevels(
            cloReportData?.rubricLevels || selectedQuiz?.rubric_levels
        );
        const passingScorePercent = Number(
            selectedQuiz.passing_score ?? activeRubricLevels[1]?.min_percent ?? 50
        );
        const passingScore10Label = (passingScorePercent / 10).toFixed(1);
        const closList = (Array.isArray(cloReportData?.clos) ? cloReportData.clos : []).filter(
            (c) => Number(c.questionCount || 0) > 0
        );
        const studentResultsList = Array.isArray(cloReportData?.studentResults) ? cloReportData.studentResults : [];
        const metClosCount = closList.filter((c) => c.isMet).length;
        const quizAverageMeta = convertScorePercentToUniversityScale(averageScore, activeRubricLevels);

        const examSetOptions = Array.from(
            new Set(
                attempts
                    .map((a) => a.exam_set_code || a.examSetCode)
                    .filter(Boolean)
            )
        ).sort();

        const findMatchedCloStudent = (attemptRow) => {
            if (!attemptRow || studentResultsList.length === 0) return null;
            const byAttempt = attemptRow.id
                ? studentResultsList.find((s) => s.attemptId && String(s.attemptId) === String(attemptRow.id))
                : null;
            if (byAttempt) return byAttempt;
            return studentResultsList.find(
                (s) =>
                    (attemptRow.user_id && String(s.userId) === String(attemptRow.user_id)) ||
                    (attemptRow.email && s.studentEmail === attemptRow.email) ||
                    (attemptRow.student_code && s.studentCode === attemptRow.student_code) ||
                    s.studentName === attemptRow.name
            ) || null;
        };

        const getAttemptRubricKey = (scoreVal) => {
            const matched = resolveRubricLevelForScore(scoreVal, activeRubricLevels);
            return String(matched?.level || 1);
        };

        const absentStudents = Array.isArray(quizRoster?.absentStudents) ? quizRoster.absentStudents : [];
        const bannedStudents = Array.isArray(quizRoster?.bannedStudents) ? quizRoster.bannedStudents : [];
        const eligibleCount = Number(quizRoster?.eligible || selectedQuiz.eligible_students || 0);
        const absentCount = eligibleCount > 0 ? Math.max(absentStudents.length, Math.max(0, eligibleCount - studentCount)) : absentStudents.length;
        const bannedCount = bannedStudents.length;
        const violationAttemptsCount = attempts.filter((a) => (
            (a.violation_level && a.violation_level !== 'none') || Number(a.security_event_count || 0) > 0
        )).length;

        const isRosterMode = attemptResultFilter === 'absent' || attemptResultFilter === 'banned';
        const scrollToStudentTable = () => {
            setTimeout(() => {
                studentTableRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
            }, 60);
        };
        const handleFilterCloFailures = (cloCode) => {
            setAttemptResultFilter('all');
            setAttemptRubricFilter('all');
            setAttemptCloFailFilter(cloCode);
            setAttemptPage(1);
            scrollToStudentTable();
        };

        const filteredRosterRows = (attemptResultFilter === 'absent' ? absentStudents : bannedStudents).filter((stu) => {
            const kw = attemptKeyword.trim().toLowerCase();
            if (!kw) return true;
            const hay = `${stu.fullName || stu.name || ''} ${stu.studentCode || stu.student_code || ''} ${stu.email || ''}`.toLowerCase();
            return hay.includes(kw);
        });

        const filteredAttemptsForTable = attempts.filter((a) => {
            if (attemptResultFilter === 'passed' && a.result !== 'passed') return false;
            if (attemptResultFilter === 'failed' && a.result === 'passed') return false;
            if (attemptResultFilter === 'violations') {
                const hasViol = (a.violation_level && a.violation_level !== 'none') || Number(a.security_event_count || 0) > 0;
                if (!hasViol) return false;
            }
            if (attemptRubricFilter !== 'all' && getAttemptRubricKey(a.score) !== attemptRubricFilter) return false;
            const code = a.exam_set_code || a.examSetCode || '';
            if (attemptExamSetFilter !== 'all' && code !== attemptExamSetFilter) return false;
            if (attemptCloFailFilter) {
                const matched = findMatchedCloStudent(a);
                const cloEntry = matched?.clos?.[attemptCloFailFilter];
                if (!cloEntry || cloEntry.unassessed || cloEntry.isPassed) return false;
            }
            const kw = attemptKeyword.trim().toLowerCase();
            if (!kw) return true;
            const hay = `${a.name || ''} ${a.student_code || ''} ${a.email || ''} ${code}`.toLowerCase();
            return hay.includes(kw);
        });

        const activeTableRows = isRosterMode ? filteredRosterRows : filteredAttemptsForTable;
        const attemptTotalPages = Math.max(1, Math.ceil(activeTableRows.length / ATTEMPTS_PAGE_SIZE));
        const safeAttemptPage = Math.min(attemptPage, attemptTotalPages);
        const pagedAttemptsForTable = activeTableRows.slice(
            (safeAttemptPage - 1) * ATTEMPTS_PAGE_SIZE,
            safeAttemptPage * ATTEMPTS_PAGE_SIZE
        );

        const exportBtnLabel = 'Xuất bảng điểm (.xlsx)';
        const avgTone = totalAttemptsForQuiz === 0
            ? 'indigo'
            : averageScore < passingScorePercent
                ? 'rose'
                : averageScore >= 80
                    ? 'emerald'
                    : 'indigo';
        const passCardTone = totalAttemptsForQuiz === 0
            ? 'emerald'
            : passRate < 50
                ? 'rose'
                : passRate < 80
                    ? 'amber'
                    : 'emerald';
        const cloCardTone = closList.length === 0
            ? 'amber'
            : metClosCount === closList.length
                ? 'emerald'
                : metClosCount === 0
                    ? 'rose'
                    : 'amber';
        const courseBadgeLabel = selectedQuiz.course_code
            ? `[${selectedQuiz.course_code}] ${selectedQuiz.course_name || ''}`.trim()
            : selectedQuiz.course_name;

        return (
            <div className="teacher-report-detail-page">
                <div className="teacher-heading teacher-report-detail-heading teacher-report-detail-hero">
                    <div className="teacher-report-detail-heading__main">
                        <button
                            type="button"
                            onClick={() => setSelectedQuiz(null)}
                            className="teacher-report-detail-back"
                            aria-label="Quay lại danh sách báo cáo"
                            title="Quay lại"
                        >
                            <ArrowLeft size={18} aria-hidden="true" />
                        </button>
                        <div className="teacher-report-detail-heading__title-group">
                            <h2 title={selectedQuiz.title}>
                                <span className="teacher-report-detail-eyebrow">Chi tiết bài thi:</span>{' '}
                                {selectedQuiz.title}
                            </h2>
                            {(courseBadgeLabel || selectedQuiz.class_code || selectedQuiz.semester_name) ? (
                                <div className="teacher-report-detail-meta-chips">
                                    {courseBadgeLabel && (
                                        <span className="teacher-report-detail-meta-chip is-course">
                                            <BookOpen size={12} aria-hidden="true" />
                                            {courseBadgeLabel}
                                        </span>
                                    )}
                                    {selectedQuiz.class_code && (
                                        <span className="teacher-report-detail-meta-chip is-class">
                                            <Users size={12} aria-hidden="true" />
                                            Lớp {selectedQuiz.class_code}
                                        </span>
                                    )}
                                    {selectedQuiz.semester_name && (
                                        <span className="teacher-report-detail-meta-chip">
                                            <CalendarDays size={12} aria-hidden="true" />
                                            {selectedQuiz.semester_name}
                                        </span>
                                    )}
                                </div>
                            ) : selectedCourseMeta ? (
                                <small className="teacher-report-detail-heading__sub">{selectedCourseMeta}</small>
                            ) : null}
                        </div>
                        <div className="teacher-report-detail-heading__actions">
                            {resultsReleased ? (
                                <span className="teacher-release-status teacher-release-status--released">
                                    <CheckCircle2 size={12} aria-hidden="true" />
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
                                    Trả điểm &amp; đáp án
                                </button>
                            )}
                            {reportView !== 'monitor' && (
                                <button
                                    type="button"
                                    className="teacher-report-export-btn"
                                    onClick={exportSelectedReportExcel}
                                    disabled={exportingExcel}
                                    aria-label={`${exportBtnLabel} — Xuất Excel (.xlsx)`}
                                    title={`Xuất hồ sơ dữ liệu bài thi "${selectedQuiz.title}" ra file Excel (.xlsx)`}
                                >
                                    {exportingExcel ? <Loader2 size={14} className="teacher-spin" /> : <FileSpreadsheet size={14} />}
                                    {exportBtnLabel}
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="teacher-report-tabs teacher-report-tabs--segmented">
                        <button type="button" className={reportView === 'results' ? 'is-active' : ''} onClick={() => setReportView('results')}>
                            <GraduationCap size={15} />
                            Kết quả &amp; CLO
                        </button>
                        <button type="button" className={reportView === 'analysis' ? 'is-active' : ''} onClick={() => setReportView('analysis')}>
                            <BarChart3 size={15} />
                            Phân tích câu hỏi
                        </button>
                        <button type="button" className={reportView === 'monitor' ? 'is-active' : ''} onClick={() => setReportView('monitor')}>
                            <Activity size={15} />
                            Phòng thi trực tiếp
                        </button>
                    </div>
                </div>

                {reportView === 'results' ? (
                    <div className="teacher-report-results-layout">
                        {/* 4-Card Elevated Executive Stat Strip */}
                        <div className="teacher-report-stat-bar teacher-report-stat-bar--quad teacher-report-stat-bar--cards" aria-label="Tổng quan kết quả bài thi">
                            <div className="teacher-report-stat-card is-blue">
                                <span className="teacher-report-stat-card__icon" aria-hidden="true">
                                    <Users size={18} />
                                </span>
                                <div className="teacher-report-stat-card__copy">
                                    <small className="teacher-report-stat-card__eyebrow">
                                        {eligibleCount > 0 ? 'Dự thi / Sĩ số lớp' : 'Sinh viên làm bài'}
                                    </small>
                                    <strong>{eligibleCount > 0 ? `${studentCount} / ${eligibleCount}` : studentCount}</strong>
                                    {absentStudents.length > 0 ? (
                                        <button
                                            type="button"
                                            className="teacher-report-stat-link"
                                            onClick={() => {
                                                setAttemptCloFailFilter('');
                                                setAttemptResultFilter('absent');
                                                setAttemptPage(1);
                                                scrollToStudentTable();
                                            }}
                                        >
                                            Vắng {absentCount} SV{bannedCount > 0 ? ` · ${bannedCount} cấm thi` : ''} · Xem DS
                                        </button>
                                    ) : (
                                        <span>
                                            {totalAttemptsForQuiz} lượt nộp bài
                                            {bannedCount > 0 ? ` · ${bannedCount} cấm thi` : ''}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <div className={`teacher-report-stat-card is-${avgTone}`}>
                                <span className="teacher-report-stat-card__icon" aria-hidden="true">
                                    <BarChart3 size={18} />
                                </span>
                                <div className="teacher-report-stat-card__copy">
                                    <small className="teacher-report-stat-card__eyebrow">Điểm trung bình</small>
                                    <div className="teacher-report-stat-card__valrow">
                                        <strong>{formatScoreScale10(averageScore, { decimals: 2 })}</strong>
                                        <em className={`teacher-report-stat-pill is-${avgTone}`}>
                                            {quizAverageMeta.classification}
                                        </em>
                                    </div>
                                    <span>Ngưỡng đạt ≥ {passingScore10Label}/10</span>
                                </div>
                            </div>
                            <div className={`teacher-report-stat-card is-${passCardTone}`}>
                                <span className="teacher-report-stat-card__icon" aria-hidden="true">
                                    <Target size={18} />
                                </span>
                                <div className="teacher-report-stat-card__copy">
                                    <small className="teacher-report-stat-card__eyebrow">Tỷ lệ đạt</small>
                                    <strong>{passRate}%</strong>
                                    <div className="teacher-report-stat-card__progress" aria-hidden="true">
                                        <i className={`is-${passCardTone}`} style={{ width: `${Math.min(100, Math.max(0, passRate))}%` }} />
                                    </div>
                                    <span>{passedAttemptsForQuiz}/{totalAttemptsForQuiz} lượt đạt (≥ {passingScore10Label}đ)</span>
                                </div>
                            </div>
                            <div className={`teacher-report-stat-card is-${cloCardTone}`}>
                                <span className="teacher-report-stat-card__icon" aria-hidden="true">
                                    <GraduationCap size={18} />
                                </span>
                                <div className="teacher-report-stat-card__copy">
                                    <small className="teacher-report-stat-card__eyebrow">CLO đạt mục tiêu</small>
                                    <strong>
                                        {closList.length > 0 ? `${metClosCount} / ${closList.length}` : '—'}
                                    </strong>
                                    <span>
                                        {closList.length > 0
                                            ? (metClosCount === closList.length ? 'Đạt đủ chỉ tiêu lớp' : `${closList.length - metClosCount} CLO chưa đạt`)
                                            : 'Chưa gắn CLO học phần'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* CLO & Rubric Section */}
                        <QuizCloReportSection
                            quizId={selectedQuiz.id}
                            onCloDataLoaded={setCloReportData}
                            onFilterCloFailures={handleFilterCloFailures}
                        />

                        {/* Student Gradebook & CLO Table (10 SV/trang) */}
                        <section ref={studentTableRef} className="teacher-panel teacher-results-table-panel">
                            <div className="teacher-panel__head teacher-results-table-panel__head">
                                <div>
                                    <div className="teacher-results-table-panel__title-row">
                                        <h3>Danh sách sinh viên</h3>
                                        <span className="teacher-results-table-panel__badge">
                                            {attemptResultFilter === 'absent'
                                                ? 'Sinh viên vắng thi'
                                                : attemptResultFilter === 'banned'
                                                    ? 'Sinh viên bị cấm thi'
                                                    : 'Bảng điểm Bài thi & Mức đạt CLO'}
                                        </span>
                                    </div>
                                </div>
                                <span>
                                    {isRosterMode
                                        ? `${activeTableRows.length} sinh viên`
                                        : `${filteredAttemptsForTable.length}/${attempts.length} lượt`}
                                </span>
                            </div>

                            {(attempts.length > 0 || absentStudents.length > 0 || bannedStudents.length > 0) && (
                                <div className="teacher-attempts-filter-bar">
                                    <label className="teacher-attempts-search">
                                        <Search size={14} />
                                        <input
                                            type="search"
                                            value={attemptKeyword}
                                            onChange={(e) => { setAttemptKeyword(e.target.value); setAttemptPage(1); }}
                                            placeholder="Tìm tên sinh viên, MSSV, email, mã đề..."
                                        />
                                    </label>

                                    <select
                                        value={attemptResultFilter}
                                        onChange={(e) => {
                                            setAttemptResultFilter(e.target.value);
                                            if (e.target.value === 'absent' || e.target.value === 'banned') {
                                                setAttemptCloFailFilter('');
                                            }
                                            setAttemptPage(1);
                                        }}
                                        aria-label="Lọc theo kết quả đạt hay chưa đạt"
                                    >
                                        <option value="all">Tất cả kết quả ({attempts.length})</option>
                                        <option value="passed">Đạt (≥ {passingScore10Label}đ)</option>
                                        <option value="failed">Chưa đạt (&lt; {passingScore10Label}đ)</option>
                                        {violationAttemptsCount > 0 && (
                                            <option value="violations">Có cảnh báo vi phạm ({violationAttemptsCount})</option>
                                        )}
                                        {absentStudents.length > 0 && (
                                            <option value="absent">Vắng thi ({absentStudents.length} SV)</option>
                                        )}
                                        {bannedStudents.length > 0 && (
                                            <option value="banned">Bị cấm thi ({bannedStudents.length} SV)</option>
                                        )}
                                    </select>

                                    {!isRosterMode && (
                                        <select
                                            value={attemptRubricFilter}
                                            onChange={(e) => { setAttemptRubricFilter(e.target.value); setAttemptPage(1); }}
                                            aria-label="Lọc theo mức xếp loại Rubric"
                                        >
                                            <option value="all">Tất cả mức Rubric</option>
                                            {[...activeRubricLevels].reverse().map((lvl) => (
                                                <option key={lvl.level} value={String(lvl.level)}>
                                                    {lvl.label.replace(' - ', ' · ')}
                                                </option>
                                            ))}
                                        </select>
                                    )}

                                    {!isRosterMode && examSetOptions.length > 0 && (
                                        <select
                                            value={attemptExamSetFilter}
                                            onChange={(e) => { setAttemptExamSetFilter(e.target.value); setAttemptPage(1); }}
                                            aria-label="Lọc theo mã đề thi"
                                        >
                                            <option value="all">Tất cả mã đề ({examSetOptions.length})</option>
                                            {examSetOptions.map((code) => (
                                                <option key={code} value={code}>{code}</option>
                                            ))}
                                        </select>
                                    )}

                                    {attemptCloFailFilter && (
                                        <button
                                            type="button"
                                            className="teacher-clo-active-filter-chip"
                                            onClick={() => { setAttemptCloFailFilter(''); setAttemptPage(1); }}
                                            title="Bỏ lọc theo CLO"
                                        >
                                            <span>Chưa đạt {attemptCloFailFilter}</span>
                                            <X size={12} aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                            )}

                            <div className="teacher-attempts-table-wrap">
                                {loadingAttempts ? (
                                    <TeacherState icon={Loader2} title="Đang tải danh sách kết quả..." spinning />
                                ) : isRosterMode ? (
                                    <table className="qbank-table teacher-attempts-table">
                                        <thead>
                                            <tr>
                                                <th style={{ width: '44px', textAlign: 'center' }}>STT</th>
                                                <th>Sinh viên</th>
                                                <th>MSSV</th>
                                                <th>Email</th>
                                                <th style={{ width: '160px', textAlign: 'right' }}>Trạng thái</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {pagedAttemptsForTable.map((stu, index) => {
                                                const stt = (safeAttemptPage - 1) * ATTEMPTS_PAGE_SIZE + index + 1;
                                                const displayName = stu.fullName || stu.name || '—';
                                                const displayCode = stu.studentCode || stu.student_code || '—';
                                                const banReason = stu.banReason || stu.ban_reason || '';
                                                return (
                                                    <tr key={stu.id || `${displayCode}-${stu.email || stt}`}>
                                                        <td data-label="STT" style={{ textAlign: 'center', color: '#64748b' }}>{stt}</td>
                                                        <td data-label="Sinh viên">
                                                            <div style={{ fontWeight: 600, color: '#0f172a' }}>{displayName}</div>
                                                            {attemptResultFilter === 'banned' && banReason && (
                                                                <small style={{ fontSize: 11.5, color: '#b91c1c' }}>Lý do: {banReason}</small>
                                                            )}
                                                        </td>
                                                        <td data-label="MSSV" className="teacher-attempts-table__student-meta">
                                                            <span>{displayCode}</span>
                                                        </td>
                                                        <td data-label="Email" style={{ color: '#64748b' }}>{stu.email || '—'}</td>
                                                        <td data-label="Trạng thái" style={{ textAlign: 'right' }}>
                                                            <span className={`teacher-roster-status-pill is-${attemptResultFilter}`}>
                                                                {attemptResultFilter === 'banned' ? 'Bị cấm thi' : 'Vắng thi'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {pagedAttemptsForTable.length === 0 && (
                                                <tr>
                                                    <td colSpan={5} style={{ textAlign: 'center', padding: 22, color: '#64748b' }}>
                                                        Không tìm thấy sinh viên phù hợp.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                ) : (
                                    <table className="qbank-table teacher-attempts-table">
                                        <thead>
                                            <tr>
                                                <th style={{ width: '44px', textAlign: 'center' }}>STT</th>
                                                <th>Sinh viên</th>
                                                <th>MSSV</th>
                                                <th style={{ textAlign: 'center' }}>Mã đề</th>
                                                <th className="teacher-attempts-table__numeric">Điểm số</th>
                                                <th>Xếp loại Rubric</th>
                                                <th className="teacher-attempts-table__numeric">Thời gian</th>
                                                <th style={{ width: '92px', textAlign: 'right' }}>Chi tiết</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {pagedAttemptsForTable.map((a, index) => {
                                                const stt = (safeAttemptPage - 1) * ATTEMPTS_PAGE_SIZE + index + 1;
                                                const examSetCode = a.exam_set_code || a.examSetCode || null;
                                                const gradeMeta = convertScorePercentToUniversityScale(a.score, activeRubricLevels);
                                                const rubricLabel = gradeMeta.rubricLabel;
                                                const violationLevel = a.violation_level || 'none';
                                                const securityEventsCount = Number(a.security_event_count || 0);
                                                const hasViolation = violationLevel !== 'none' || securityEventsCount > 0;

                                                return (
                                                    <tr key={a.id}>
                                                        <td data-label="STT" style={{ textAlign: 'center', color: '#64748b' }}>{stt}</td>
                                                        <td data-label="Sinh viên">
                                                            <div className="teacher-attempt-student-cell">
                                                                <span className="teacher-attempt-student-cell__name">{a.name}</span>
                                                                {hasViolation && (
                                                                    <button
                                                                        type="button"
                                                                        className={`teacher-attempt-violation-btn is-${violationLevel === 'high' ? 'high' : 'warn'}`}
                                                                        onClick={() => openSecurityEvents(a)}
                                                                        title="Xem nhật ký giám sát & vi phạm của lượt thi này"
                                                                    >
                                                                        <ShieldAlert size={11} aria-hidden="true" />
                                                                        <span>
                                                                            {violationLevel === 'high'
                                                                                ? 'Cảnh báo cao'
                                                                                : `Chú ý (${securityEventsCount || 1})`}
                                                                        </span>
                                                                    </button>
                                                                )}
                                                            </div>
                                                            {a.email && <small style={{ fontSize: 11.5, color: '#64748b' }}>{a.email}</small>}
                                                        </td>
                                                        <td data-label="MSSV" className="teacher-attempts-table__student-meta">
                                                            <span>{a.student_code || '—'}</span>
                                                        </td>
                                                        <td data-label="Mã đề" style={{ textAlign: 'center' }}>
                                                            {examSetCode ? (
                                                                <span className="teacher-exam-set-badge">{examSetCode}</span>
                                                            ) : (
                                                                <span style={{ color: '#cbd5e1' }}>—</span>
                                                            )}
                                                        </td>
                                                        <td data-label="Điểm số" className="teacher-attempts-table__numeric">
                                                            <span className="teacher-attempts-table__score">
                                                                {formatScoreOutOf100(a.score)}
                                                            </span>
                                                        </td>
                                                        <td data-label="Xếp loại Rubric">
                                                            <span
                                                                className="teacher-attempts-rubric-pill"
                                                                style={{
                                                                    background: gradeMeta.bg,
                                                                    color: gradeMeta.fg,
                                                                    borderColor: gradeMeta.border,
                                                                }}
                                                            >
                                                                {rubricLabel}
                                                            </span>
                                                        </td>
                                                        <td data-label="Thời gian" className="teacher-attempts-table__numeric teacher-attempts-table__duration">
                                                            {a.time_taken_seconds != null && Number.isFinite(Number(a.time_taken_seconds))
                                                                ? `${Math.floor(Number(a.time_taken_seconds) / 60)}p ${Number(a.time_taken_seconds) % 60}s`
                                                                : '—'}
                                                        </td>
                                                        <td data-label="Chi tiết" style={{ textAlign: 'right' }}>
                                                            <button
                                                                type="button"
                                                                className="teacher-security-link"
                                                                onClick={() => setDetailAttemptModal(a)}
                                                                aria-label={`Xem chi tiết điểm và CLO của ${a.name}`}
                                                            >
                                                                <Eye size={14} />
                                                                <span>Chi tiết</span>
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {pagedAttemptsForTable.length === 0 && (
                                                <tr>
                                                    <td colSpan={8} style={{ textAlign: 'center', padding: 22, color: '#64748b' }}>
                                                        {attempts.length === 0
                                                            ? 'Chưa có sinh viên nào nộp bài.'
                                                            : 'Không tìm thấy sinh viên phù hợp với bộ lọc hiện tại.'}
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                )}
                                {!loadingAttempts && activeTableRows.length > ATTEMPTS_PAGE_SIZE && (
                                    <div className="teacher-report-pagination">
                                        <span className="teacher-report-pagination__info">
                                            Hiển thị {(safeAttemptPage - 1) * ATTEMPTS_PAGE_SIZE + 1}–{Math.min(safeAttemptPage * ATTEMPTS_PAGE_SIZE, activeTableRows.length)} / {activeTableRows.length} sinh viên
                                        </span>
                                        <button
                                            type="button"
                                            disabled={safeAttemptPage <= 1}
                                            onClick={() => setAttemptPage((p) => Math.max(1, p - 1))}
                                            aria-label="Trang danh sách sinh viên trước"
                                        >
                                            <ChevronLeft size={14} />
                                        </button>
                                        <span className="is-active">{safeAttemptPage} / {attemptTotalPages}</span>
                                        <button
                                            type="button"
                                            disabled={safeAttemptPage >= attemptTotalPages}
                                            onClick={() => setAttemptPage((p) => Math.min(attemptTotalPages, p + 1))}
                                            aria-label="Trang danh sách sinh viên sau"
                                        >
                                            <ChevronRight size={14} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </section>
                    </div>
                ) : reportView === 'analysis' ? (
                    <ItemAnalysisSection
                        quizId={selectedQuiz.id}
                        isAdminView={isAdminView}
                        initialAnalysis={itemAnalysisCache[selectedQuiz.id] || null}
                        onAnalysisChange={(nextAnalysis) => {
                            if (selectedQuiz?.id && nextAnalysis) {
                                setItemAnalysisCache((prev) => ({ ...prev, [selectedQuiz.id]: nextAnalysis }));
                            }
                        }}
                    />
                ) : (
                    <ExamRoomMonitor quizId={selectedQuiz.id} onOpenSecurityEvents={openSecurityEvents} />
                )}
                <SecurityEventsModal
                    detail={securityDetail}
                    loading={loadingSecurityDetail}
                    onClose={() => setSecurityDetail(null)}
                />

                {detailAttemptModal && (() => {
                    const gradeScale = convertScorePercentToUniversityScale(detailAttemptModal.score, activeRubricLevels);
                    const matchedCloStudent = findMatchedCloStudent(detailAttemptModal);
                    const durationText =
                        detailAttemptModal.time_taken_seconds != null && Number.isFinite(Number(detailAttemptModal.time_taken_seconds))
                            ? `${Math.floor(Number(detailAttemptModal.time_taken_seconds) / 60)}p ${Number(detailAttemptModal.time_taken_seconds) % 60}s`
                            : '—';
                    const modalExamSetCode = detailAttemptModal.exam_set_code || detailAttemptModal.examSetCode || null;
                    const hasCorrectCounts = detailAttemptModal.correct_count != null
                        && detailAttemptModal.total_questions != null
                        && Number(detailAttemptModal.total_questions) > 0;

                    const assessedClos = closList.filter((clo) => {
                        const sc = matchedCloStudent?.clos ? matchedCloStudent.clos[clo.code] : null;
                        return sc && !sc.unassessed;
                    });
                    const passedClos = assessedClos.filter((clo) => matchedCloStudent?.clos?.[clo.code]?.isPassed);
                    const rubricEval = matchedCloStudent?.rubricEvaluation || null;
                    const cloThreshold = Number(cloReportData?.threshold || 50);

                    return (
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-label={`Chi tiết kết quả bài thi của ${detailAttemptModal.name}`}
                            onMouseDown={(e) => e.target === e.currentTarget && setDetailAttemptModal(null)}
                            className="qform-overlay"
                        >
                            <div className="qform-modal teacher-attempt-detail-modal">
                                <div className="qform-modal__head teacher-attempt-detail-modal__head">
                                    <div className="teacher-attempt-detail-modal__title-block">
                                        <div className="teacher-attempt-detail-modal__title-row">
                                            <h3>Chi tiết Kết quả Bài thi &amp; Mức đạt CLO</h3>
                                            {modalExamSetCode && (
                                                <span className="teacher-exam-set-badge">Mã đề: {modalExamSetCode}</span>
                                            )}
                                            <span className={`qbank-diff qbank-diff--${detailAttemptModal.result === 'passed' ? 'easy' : 'hard'}`}>
                                                {detailAttemptModal.result === 'passed' ? 'Đạt bài thi' : 'Chưa đạt'}
                                            </span>
                                        </div>
                                        <p>
                                            <strong>{detailAttemptModal.name}</strong>
                                            {detailAttemptModal.student_code ? ` • MSSV: ${detailAttemptModal.student_code}` : ''}
                                            {detailAttemptModal.class_code ? ` • Lớp: ${detailAttemptModal.class_code}` : ''}
                                            {detailAttemptModal.email ? ` • ${detailAttemptModal.email}` : ''}
                                            {detailAttemptModal.submitted_at ? ` • Nộp lúc ${formatDateTime(detailAttemptModal.submitted_at)}` : ''}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setDetailAttemptModal(null)}
                                        aria-label="Đóng chi tiết kết quả"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                <div className="qform-modal__body teacher-attempt-detail-modal__body">
                                    {/* 3 Compact Summary Cards */}
                                    <div className="teacher-attempt-detail-kpi-grid teacher-attempt-detail-kpi-grid--triple">
                                        <div className="teacher-attempt-detail-kpi is-blue">
                                            <span>Điểm bài thi (Hệ 10)</span>
                                            <strong>
                                                {gradeScale.score10}<small>/10</small>
                                            </strong>
                                            <p>
                                                {hasCorrectCounts
                                                    ? `Đúng ${detailAttemptModal.correct_count}/${detailAttemptModal.total_questions} câu`
                                                    : `${gradeScale.percent}%`}
                                                {durationText !== '—' ? ` • ${durationText}` : ''}
                                            </p>
                                        </div>

                                        <div
                                            className="teacher-attempt-detail-kpi"
                                            style={{
                                                background: gradeScale.bg,
                                                borderColor: gradeScale.border,
                                            }}
                                        >
                                            <span style={{ color: gradeScale.fg }}>Xếp loại Rubric</span>
                                            <strong style={{ color: gradeScale.fg, fontSize: '14.5px' }}>
                                                {rubricEval?.label || gradeScale.rubricLabel}
                                            </strong>
                                            <p style={{ color: gradeScale.fg }}>
                                                {detailAttemptModal.result === 'passed' ? 'Đạt chuẩn bài thi' : 'Chưa đạt ngưỡng bài thi'}
                                            </p>
                                        </div>

                                        <div className="teacher-attempt-detail-kpi is-indigo">
                                            <span>Mức đạt CLO</span>
                                            <strong>
                                                {assessedClos.length > 0 ? `${passedClos.length} / ${assessedClos.length}` : '—'}
                                            </strong>
                                            <p>Ngưỡng đạt θ ≥ {cloThreshold}%</p>
                                        </div>
                                    </div>

                                    {/* Multi-Criteria Rubric Breakdown (chỉ hiển thị khi bài thi có >= 2 tiêu chí Rubric) */}
                                    {Array.isArray(matchedCloStudent?.rubricCriteriaEvaluation?.criteria)
                                        && matchedCloStudent.rubricCriteriaEvaluation.criteria.length >= 2 && (
                                        <div className="teacher-attempt-clo-section" style={{ marginBottom: 12 }}>
                                            <div className="teacher-attempt-clo-section__head">
                                                <strong>
                                                    <Award size={15} style={{ color: '#4f46e5' }} />
                                                    Đánh giá Rubric theo từng Tiêu chí ({matchedCloStudent.rubricCriteriaEvaluation.criteria.length} tiêu chí)
                                                </strong>
                                                <span>Chấm tự động theo CLO</span>
                                            </div>
                                            <div className="teacher-attempt-clo-table-wrap">
                                                <table className="teacher-attempt-clo-table">
                                                    <thead>
                                                        <tr>
                                                            <th style={{ width: '74px' }}>Mã TC</th>
                                                            <th>Tiêu chí &amp; CLO</th>
                                                            <th style={{ width: '84px', textAlign: 'center' }}>Trọng số</th>
                                                            <th style={{ width: '105px', textAlign: 'center' }}>Mức đạt</th>
                                                            <th style={{ width: '175px', textAlign: 'center' }}>Xếp loại Rubric</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {matchedCloStudent.rubricCriteriaEvaluation.criteria.map((crit) => {
                                                            const lvl = crit.level || crit.evaluatedLevel || null;
                                                            const toneStyle = RUBRIC_TONE_STYLES[lvl?.tone] || RUBRIC_TONE_STYLES.info;
                                                            return (
                                                                <tr key={crit.id || crit.code}>
                                                                    <td className="is-code">{crit.code}</td>
                                                                    <td className="is-desc">
                                                                        <strong>{crit.title}</strong>
                                                                        {crit.cloCode ? ` (${crit.cloCode})` : ''}
                                                                    </td>
                                                                    <td className="is-center">{Number(crit.weight || 0).toFixed(0)}%</td>
                                                                    <td className="is-center is-points">
                                                                        {crit.isAssessed && crit.scorePercent != null
                                                                            ? `${Number(crit.scorePercent).toFixed(1)}%`
                                                                            : '—'}
                                                                    </td>
                                                                    <td className="is-center">
                                                                        {crit.isAssessed && lvl ? (
                                                                            <span
                                                                                className="teacher-attempts-rubric-pill"
                                                                                style={{
                                                                                    background: toneStyle.bg,
                                                                                    color: toneStyle.fg,
                                                                                    borderColor: toneStyle.border,
                                                                                }}
                                                                            >
                                                                                {lvl.label || `Mức ${lvl.level}`}
                                                                            </span>
                                                                        ) : (
                                                                            <span className="teacher-attempt-clo-status is-muted">Không gắn câu</span>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}

                                    {/* Per-CLO Attainment Table */}
                                    <div className="teacher-attempt-clo-section">
                                        <div className="teacher-attempt-clo-section__head">
                                            <strong>
                                                <GraduationCap size={15} style={{ color: '#2563eb' }} />
                                                Mức đạt Chuẩn đầu ra (CLO) trong bài thi
                                            </strong>
                                            <span>Ngưỡng đạt ≥ {cloThreshold}%</span>
                                        </div>

                                        {closList.length > 0 ? (
                                            <div className="teacher-attempt-clo-table-wrap">
                                                <table className="teacher-attempt-clo-table">
                                                    <thead>
                                                        <tr>
                                                            <th style={{ width: '84px' }}>Mã CLO</th>
                                                            <th>Nội dung chuẩn đầu ra học phần</th>
                                                            <th style={{ width: '125px', textAlign: 'center' }}>Điểm quy đổi (/10)</th>
                                                            <th style={{ width: '175px', textAlign: 'center' }}>Mức đạt &amp; Tiến độ</th>
                                                            <th style={{ width: '120px', textAlign: 'center' }}>Đánh giá</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {closList.map((clo) => {
                                                            const sc = matchedCloStudent?.clos ? matchedCloStudent.clos[clo.code] : null;
                                                            const isUnassessed = !sc || sc.unassessed;
                                                            const pct = isUnassessed ? 0 : Number(sc.percent || 0);
                                                            const score10Val = (pct / 10).toFixed(2);
                                                            return (
                                                                <tr key={clo.id || clo.code}>
                                                                    <td className="is-code">{clo.code}</td>
                                                                    <td className="is-desc">{clo.description}</td>
                                                                    <td className="is-center is-points">
                                                                        {isUnassessed ? '—' : `${score10Val}/10`}
                                                                    </td>
                                                                    <td className="is-center">
                                                                        {isUnassessed ? (
                                                                            <span style={{ color: '#94a3b8' }}>—</span>
                                                                        ) : (
                                                                            <div className="teacher-attempt-clo-progress">
                                                                                <div className="teacher-attempt-clo-progress__track">
                                                                                    <div
                                                                                        className={sc.isPassed ? 'is-pass' : 'is-fail'}
                                                                                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                                                                                    />
                                                                                </div>
                                                                                <strong className={sc.isPassed ? 'is-pass' : 'is-fail'}>
                                                                                    {pct}%
                                                                                </strong>
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                    <td className="is-center">
                                                                        {isUnassessed ? (
                                                                            <span className="teacher-attempt-clo-status is-muted">
                                                                                Không gắn câu
                                                                            </span>
                                                                        ) : (
                                                                            <span className={`teacher-attempt-clo-status ${sc.isPassed ? 'is-pass' : 'is-fail'}`}>
                                                                                {sc.isPassed ? 'Đạt chuẩn' : 'Chưa đạt'}
                                                                            </span>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ) : (
                                            <div className="teacher-attempt-clo-empty">
                                                Đề thi này chưa gắn câu hỏi với Chuẩn đầu ra (CLO) của học phần.
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="teacher-attempt-detail-modal__foot">
                                    <button
                                        type="button"
                                        className="teacher-report-export-btn"
                                        onClick={() => setDetailAttemptModal(null)}
                                    >
                                        Đóng
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })()}
            </div>
        );
    }

    const avgGradeBadge = reportSummary.attemptsCount > 0 ? academicGradeMeta(reportSummary.averageScore) : null;
    const activePieItems = gradeDistribution.items.filter((item) => item.value > 0);

    return (
        <div className="teacher-reports-overview">
            {!isAdminView && (
                <div className="teacher-heading teacher-heading--reports">
                    <div className="teacher-heading__intro">
                        <span className="teacher-heading__icon" aria-hidden="true">
                            <BarChart3 size={16} />
                        </span>
                        <div className="teacher-heading-text teacher-heading-text--portal-page">
                            <h2>Báo cáo &amp; Thống kê</h2>
                            <p>Theo dõi kết quả thang 10, phân bố Rubric, chuẩn đầu ra CLO và chất lượng câu hỏi theo từng ca thi.</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Tầng 1: Thanh lọc học vụ (Admin có thêm Học kỳ & Giảng viên) */}
            <section className="teacher-report-toolbar teacher-report-toolbar--ribbon" aria-label="Bộ lọc báo cáo">
                <div className="teacher-report-toolbar__top">
                    <div className="teacher-report-toolbar__intro">
                        <span aria-hidden="true"><CalendarDays size={16} /></span>
                        <strong>{isAdminView ? 'Bộ lọc khảo thí toàn trường' : 'Bộ lọc học vụ'}</strong>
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
                <div className={`teacher-report-toolbar__controls has-class-filter${isAdminView ? ' teacher-report-toolbar__controls--admin' : ''}`}>
                    <label className="teacher-report-filter-field">
                        <span>Thời gian</span>
                        <select value={period} onChange={(event) => { setPeriod(event.target.value); setReportPage(1); }} aria-label="Lọc báo cáo theo thời gian">
                            <option value="all">Toàn bộ (học kỳ)</option>
                            <option value="month">Tháng này</option>
                            <option value="7d">7 ngày qua</option>
                            <option value="custom">Tùy chỉnh</option>
                        </select>
                    </label>
                    {semesterOptions.length > 0 && (
                        <label className="teacher-report-filter-field">
                            <span>Học kỳ</span>
                            <select
                                value={semesterFilter}
                                onChange={(event) => { setSemesterFilter(event.target.value); setReportPage(1); }}
                                aria-label="Lọc báo cáo theo học kỳ"
                            >
                                <option value="all">Tất cả học kỳ ({semesterOptions.length})</option>
                                {semesterOptions.map((sem) => (
                                    <option value={sem.id} key={sem.id}>{sem.name}</option>
                                ))}
                            </select>
                        </label>
                    )}
                    {isAdminView && (
                        <label className="teacher-report-filter-field">
                            <span>Loại bài thi</span>
                            <select
                                value={examTypeFilter}
                                onChange={(event) => { setExamTypeFilter(event.target.value); setReportPage(1); }}
                                aria-label="Lọc báo cáo theo loại bài thi"
                            >
                                <option value="all">Tất cả loại thi</option>
                                <option value="final">Thi kết thúc HP</option>
                                <option value="regular">Kiểm tra quá trình</option>
                            </select>
                        </label>
                    )}
                    <label className="teacher-report-filter-field">
                        <span>Học phần</span>
                        <select
                            value={courseFilter}
                            onChange={(event) => {
                                setCourseFilter(event.target.value);
                                setClassFilter('all');
                                setReportPage(1);
                            }}
                            aria-label="Lọc báo cáo theo học phần"
                        >
                            <option value="all">Tất cả học phần</option>
                            {courseOptions.map((course) => (
                                <option value={course.id} key={course.id}>{course.name}</option>
                            ))}
                        </select>
                    </label>
                    {isAdminView && teacherOptions.length > 0 && (
                        <label className="teacher-report-filter-field">
                            <span>Giảng viên</span>
                            <select
                                value={teacherFilter}
                                onChange={(event) => { setTeacherFilter(event.target.value); setReportPage(1); }}
                                aria-label="Lọc báo cáo theo giảng viên"
                            >
                                <option value="all">Tất cả giảng viên ({teacherOptions.length})</option>
                                {teacherOptions.map((t) => (
                                    <option value={t.id} key={t.id}>{t.name}</option>
                                ))}
                            </select>
                        </label>
                    )}
                    <label className="teacher-report-filter-field">
                        <span>Lớp học phần</span>
                        <select
                            value={classFilter}
                            onChange={(event) => { setClassFilter(event.target.value); setReportPage(1); }}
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
                                onChange={(event) => { setReportSearch(event.target.value); setReportPage(1); }}
                                placeholder={isAdminView ? 'Tên bài thi, mã HP, lớp, giảng viên...' : 'Tên bài thi, mã HP, mã lớp...'}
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

            {/* Tầng 2: 4 Thẻ chỉ số điều hành khảo thí & OBE đa chiều (Executive Academic & OBE Intelligence Cards) */}
            <section className="teacher-report-summary-grid" aria-label="Tóm tắt báo cáo">
                {summaryCards.map((card) => (
                    <article
                        className={`teacher-report-summary-card teacher-report-summary-card--${card.tone}${card.onClick ? ' teacher-report-summary-card--clickable' : ''}`}
                        key={card.key}
                        onClick={card.onClick}
                        onKeyDown={card.onClick ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                card.onClick();
                            }
                        } : undefined}
                        role={card.onClick ? 'button' : undefined}
                        tabIndex={card.onClick ? 0 : undefined}
                        title={card.onClick ? 'Bấm để lọc nhanh danh sách ca thi cần xử lý' : undefined}
                    >
                        <span className="teacher-report-summary-card__icon" aria-hidden="true">
                            {createElement(card.icon, { size: 19 })}
                        </span>
                        <div className="teacher-report-summary-card__copy">
                            <span>{card.label}</span>
                            <div className="teacher-report-summary-card__value-row">
                                <strong>{card.value}</strong>
                                {card.unitLabel && (
                                    <small className="teacher-report-summary-card__unit">{card.unitLabel}</small>
                                )}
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

            {/* Tầng 3: Bố cục 2 biểu đồ song song (Admin: Đối sánh Học phần & Độ đồng đều Lớp | GV: Lượt nộp & Điểm TB) */}
            <div className="teacher-report-analytics-grid">
                {isAdminView ? (
                    <section className="teacher-report-chart-card" aria-labelledby="admin-report-chart-title">
                        <header>
                            <div className="teacher-report-chart-card__title">
                                <span aria-hidden="true">{adminChartMode === 'parity' ? <GitCompare size={17} /> : <BarChart3 size={17} />}</span>
                                <div>
                                    <h3 id="admin-report-chart-title">
                                        {adminChartMode === 'parity'
                                            ? 'Đối sánh Điểm TB giữa các Lớp cùng Học phần'
                                            : 'Xếp hạng Học phần theo Điểm TB (Hệ 10)'}
                                    </h3>
                                    <p>
                                        {adminChartMode === 'parity'
                                            ? 'Phát hiện độ lệch điểm bất thường (> 1.5đ) giữa các lớp học phần cùng môn.'
                                            : 'Sắp xếp từ thấp đến cao (tối đa 8 học phần) để nhận diện môn cần chú ý.'}
                                    </p>
                                </div>
                            </div>
                            <div className="teacher-report-chart-switch" role="tablist" aria-label="Chuyển đổi góc nhìn thống kê Admin">
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={adminChartMode === 'courses'}
                                    className={adminChartMode === 'courses' ? 'is-active' : ''}
                                    onClick={() => setAdminChartMode('courses')}
                                >
                                    Theo Học phần
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={adminChartMode === 'parity'}
                                    className={adminChartMode === 'parity' ? 'is-active' : ''}
                                    onClick={() => setAdminChartMode('parity')}
                                >
                                    Đối sánh Lớp
                                </button>
                            </div>
                        </header>

                        {adminChartMode === 'parity' && activeParityCourse && (
                            <div className="teacher-admin-parity-bar">
                                <select
                                    value={activeParityCourse.id}
                                    onChange={(e) => setParityCourseId(e.target.value)}
                                    aria-label="Chọn học phần đối sánh các lớp"
                                >
                                    {adminParityCourses.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.label} ({c.classCount} lớp)
                                        </option>
                                    ))}
                                </select>
                                {activeParityCourse.classCount >= 2 ? (
                                    <span className={`teacher-parity-flag ${activeParityCourse.hasVarianceWarning ? 'is-warn' : 'is-ok'}`}>
                                        {activeParityCourse.hasVarianceWarning ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
                                        {activeParityCourse.hasVarianceWarning
                                            ? `Lệch TB giữa các lớp: ${activeParityCourse.maxDiff10}đ (> 1.5đ)`
                                            : `Các lớp đồng đều (Lệch ${activeParityCourse.maxDiff10}đ)`}
                                    </span>
                                ) : (
                                    <span style={{ fontSize: 11, color: '#64748b' }}>Học phần hiện có 1 lớp có bài nộp</span>
                                )}
                            </div>
                        )}

                        {(() => {
                            const activeAdminData = adminChartMode === 'parity'
                                ? (activeParityCourse?.classRows || [])
                                : adminCourseRankingData;
                            if (!activeAdminData.length) {
                                return (
                                    <TeacherState
                                        icon={BarChart3}
                                        title="Chưa có dữ liệu bài nộp để so sánh"
                                        description="Thử mở rộng bộ lọc học kỳ, học phần hoặc chờ sinh viên nộp bài."
                                    />
                                );
                            }
                            return (
                                <div
                                    className="teacher-report-chart"
                                    role="img"
                                    aria-label={adminChartMode === 'parity' ? 'Biểu đồ đối sánh điểm trung bình giữa các lớp học phần' : 'Biểu đồ xếp hạng học phần theo điểm trung bình hệ 10'}
                                    style={{ height: `${Math.max(200, activeAdminData.length * 36 + 26)}px` }}
                                >
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={activeAdminData} layout="vertical" margin={{ top: 8, right: 52, left: 6, bottom: 4 }}>
                                            <CartesianGrid stroke="#e8edf3" strokeDasharray="3 3" horizontal={false} />
                                            <XAxis type="number" domain={[0, 10]} axisLine={false} tickLine={false} tick={{ fill: '#8492a6', fontSize: 11 }} />
                                            <YAxis type="category" dataKey="fullName" width={178} axisLine={false} tickLine={false} tick={<QuizAxisTick />} interval={0} />
                                            <Tooltip
                                                cursor={false}
                                                labelFormatter={(label, payload) => payload?.[0]?.payload?.fullName || label}
                                                formatter={(value, _name, entry) => {
                                                    const row = entry?.payload;
                                                    return [`${Number(value).toFixed(2)}/10 (Đạt ${row?.passRate ?? 0}% · ${row?.submissions ?? 0} lượt)`, 'Điểm trung bình'];
                                                }}
                                                contentStyle={{ border: '1px solid #dbe3ee', borderRadius: 10, boxShadow: '0 12px 28px rgba(15, 23, 42, 0.1)', fontSize: 12 }}
                                            />
                                            <Bar dataKey="score10" radius={[0, 6, 6, 0]} barSize={18}>
                                                {activeAdminData.map((row, idx) => {
                                                    const fill = row.score10 < 5
                                                        ? '#ef4444'
                                                        : row.score10 < 7
                                                            ? '#f59e0b'
                                                            : row.score10 < 8.5
                                                                ? '#3b82f6'
                                                                : '#10b981';
                                                    return <Cell key={`adm-bar-${idx}`} fill={fill} />;
                                                })}
                                                <LabelList
                                                    dataKey="score10"
                                                    position="right"
                                                    fill="#334155"
                                                    fontSize={11}
                                                    fontWeight={700}
                                                    formatter={(val) => `${Number(val).toFixed(1)}đ`}
                                                />
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            );
                        })()}
                    </section>
                ) : (
                <section className="teacher-report-chart-card" aria-labelledby="teacher-report-chart-title">
                    <header>
                        <div className="teacher-report-chart-card__title">
                            <span aria-hidden="true"><BarChart3 size={17} /></span>
                            <div>
                                <h3 id="teacher-report-chart-title">
                                    {chartMetric === 'passRate' ? 'Tỷ lệ đạt thấp nhất theo bài thi' : 'Điểm TB hệ 10 thấp nhất theo bài thi'}
                                </h3>
                                <p>
                                    {chartMetric === 'passRate'
                                        ? 'Sắp xếp từ thấp đến cao để nhận diện ca thi có tỷ lệ đạt cần hỗ trợ.'
                                        : 'Sắp xếp từ thấp đến cao (tối đa 8 bài thi) để ưu tiên rà soát chất lượng.'}
                                </p>
                            </div>
                        </div>
                        <div className="teacher-report-chart-switch" role="tablist" aria-label="Chuyển đổi chỉ số biểu đồ">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={chartMetric === 'performance'}
                                className={chartMetric === 'performance' ? 'is-active' : ''}
                                onClick={() => setChartMetric('performance')}
                            >
                                Điểm TB (/10)
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={chartMetric === 'passRate'}
                                className={chartMetric === 'passRate' ? 'is-active' : ''}
                                onClick={() => setChartMetric('passRate')}
                            >
                                Tỷ lệ đạt (%)
                            </button>
                        </div>
                    </header>
                    {chartData.length > 0 ? (
                        <div
                            className="teacher-report-chart"
                            role="img"
                            aria-label={
                                chartMetric === 'passRate'
                                    ? 'Biểu đồ thanh ngang tỷ lệ đạt theo bài thi'
                                    : 'Biểu đồ thanh ngang điểm trung bình hệ 10 theo bài thi'
                            }
                            style={{ height: `${Math.max(210, chartData.length * 36 + 26)}px` }}
                        >
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} layout="vertical" margin={{ top: 8, right: 52, left: 6, bottom: 4 }}>
                                    <CartesianGrid stroke="#e8edf3" strokeDasharray="3 3" horizontal={false} />
                                    <XAxis
                                        type="number"
                                        domain={chartMetric === 'passRate' ? [0, 100] : [0, 10]}
                                        allowDecimals={chartMetric === 'performance'}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#8492a6', fontSize: 11 }}
                                    />
                                    <YAxis type="category" dataKey="fullName" width={178} axisLine={false} tickLine={false} tick={<QuizAxisTick />} interval={0} />
                                    <Tooltip
                                        cursor={false}
                                        labelFormatter={(label, payload) => payload?.[0]?.payload?.fullName || label}
                                        formatter={(value, _name, entry) => {
                                            const row = entry?.payload;
                                            if (chartMetric === 'passRate') {
                                                return [`${value}% (TB ${row?.score10?.toFixed(2) ?? '0.00'}/10 · ${row?.submissions ?? 0} lượt)`, 'Tỷ lệ đạt'];
                                            }
                                            return [`${Number(value).toFixed(2)}/10 (Đạt ${row?.passRate ?? 0}% · ${row?.submissions ?? 0} lượt)`, 'Điểm trung bình'];
                                        }}
                                        contentStyle={{ border: '1px solid #dbe3ee', borderRadius: 10, boxShadow: '0 12px 28px rgba(15, 23, 42, 0.1)', fontSize: 12 }}
                                    />
                                    <Bar
                                        dataKey={chartMetric === 'passRate' ? 'passRate' : 'score10'}
                                        radius={[0, 6, 6, 0]}
                                        barSize={18}
                                    >
                                        {chartData.map((row, idx) => {
                                            const fill = chartMetric === 'passRate'
                                                ? (row.passRate < 50 ? '#ef4444' : row.passRate < 80 ? '#f59e0b' : '#10b981')
                                                : (row.score10 < 5 ? '#ef4444' : row.score10 < 7 ? '#f59e0b' : row.score10 < 8.5 ? '#3b82f6' : '#10b981');
                                            return <Cell key={`tch-bar-${idx}`} fill={fill} />;
                                        })}
                                        <LabelList
                                            dataKey={chartMetric === 'passRate' ? 'passRate' : 'score10'}
                                            position="right"
                                            fill="#334155"
                                            fontSize={11}
                                            fontWeight={700}
                                            formatter={(val) => (chartMetric === 'passRate' ? `${val}%` : `${Number(val).toFixed(1)}đ`)}
                                        />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <TeacherState icon={BarChart3} title="Chưa có lượt nộp trong khoảng này" description="Thử mở rộng bộ lọc thời gian hoặc chọn học phần khác." />
                    )}
                </section>
                )}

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

            {/* Tầng 4: Bảng theo dõi chi tiết từng bài thi & ca thi phân tầng theo Học phần */}
            <div className="qbank-table-container teacher-report-table-card">
                <div className="teacher-report-table-headbar">
                    <div>
                        <h3>Danh sách bài thi &amp; Ca thi học phần</h3>
                    </div>
                    <div className="teacher-report-table-headbar__actions">
                        <div className="teacher-report-quick-tabs" role="tablist" aria-label="Lọc nhanh trạng thái ca thi">
                            {[
                                { id: 'all', label: 'Tất cả', count: statusTabCounts.all },
                                { id: 'published', label: 'Đang mở', count: statusTabCounts.published },
                                { id: 'unreleased', label: 'Chờ trả điểm', count: statusTabCounts.unreleased, tone: 'amber' },
                                { id: 'released', label: 'Đã công bố', count: statusTabCounts.released, tone: 'emerald' },
                                ...(statusTabCounts.violations > 0
                                    ? [{ id: 'violations', label: 'Có cảnh báo', count: statusTabCounts.violations, tone: 'rose' }]
                                    : []),
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    className={`teacher-report-quick-tab ${reportStatusFilter === tab.id ? 'is-active' : ''} ${tab.tone ? `is-${tab.tone}` : ''}`}
                                    onClick={() => { setReportStatusFilter(tab.id); setReportPage(1); }}
                                >
                                    <span>{tab.label}</span>
                                    <b>{tab.count}</b>
                                </button>
                            ))}
                        </div>
                        <div className="teacher-report-view-toggle" role="group" aria-label="Chế độ hiển thị danh sách bài thi">
                            <button
                                type="button"
                                className={reportTableMode === 'flat' ? 'is-active' : ''}
                                onClick={() => setReportTableMode('flat')}
                                title="Xem dạng bảng phẳng phân trang"
                            >
                                <List size={13} />
                                <span>Bảng</span>
                            </button>
                            <button
                                type="button"
                                className={reportTableMode === 'grouped' ? 'is-active' : ''}
                                onClick={() => setReportTableMode('grouped')}
                                title="Gom nhóm theo Học phần"
                            >
                                <Layers size={13} />
                                <span>Theo môn</span>
                            </button>
                        </div>
                        {reportTableMode === 'grouped' && groupedReportsByCourse.length > 1 && (
                            <button
                                type="button"
                                className="qm-collapse-all-btn"
                                onClick={toggleAllReportCourses}
                            >
                                <Layers size={13} />
                                <span>{allReportCoursesCollapsed ? 'Mở rộng tất cả môn' : 'Thu gọn theo môn'}</span>
                            </button>
                        )}
                        {isAdminView && filteredReports.length > 0 && (
                            <button
                                type="button"
                                className="qm-collapse-all-btn teacher-report-excel-btn"
                                onClick={exportAdminSummaryExcel}
                                disabled={exportingSummaryExcel}
                                title="Xuất bảng tổng hợp các ca thi đang lọc ra tệp Excel (.xlsx)"
                            >
                                {exportingSummaryExcel ? <Loader2 size={13} className="teacher-spin" aria-hidden="true" /> : <FileSpreadsheet size={13} aria-hidden="true" />}
                                <span>{exportingSummaryExcel ? 'Đang xuất...' : 'Xuất tổng hợp (.xlsx)'}</span>
                            </button>
                        )}
                        <span className="teacher-report-table-count">
                            {totalCoursesCountInFiltered} học phần · {filteredReports.length} bài thi
                        </span>
                    </div>
                </div>
                <table className="qbank-table teacher-report-table" aria-label="Báo cáo theo bài thi">
                    <thead>
                        <tr>
                            <th style={{ width: '48px', textAlign: 'center' }}>STT</th>
                            <th>Bài thi &amp; Lớp học phần</th>
                            <th>Trạng thái</th>
                            <th>Dự thi / Sĩ số</th>
                            <th>Điểm TB (/10)</th>
                            <th>Tỷ lệ đạt</th>
                            <th><span className="sr-only">Thao tác</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        {reportTableMode === 'flat' ? (
                            pagedReports.map((report, idx) => {
                                const stt = (safeReportPage - 1) * reportPageSize + idx + 1;
                                const totalAttempts = Number(report.total_attempts || 0);
                                const uniqueStudents = Number(report.unique_students || 0);
                                const eligibleStudents = Number(report.eligible_students || 0);
                                const absentStudents = eligibleStudents > 0 ? Math.max(0, eligibleStudents - uniqueStudents) : 0;
                                const rate = totalAttempts > 0
                                    ? Math.round((Number(report.passed_attempts || 0) / totalAttempts) * 100)
                                    : 0;
                                const average = Number(report.average_score || 0);
                                const rateTone = passTone(rate);
                                const reportCourseLabel = report.course_code
                                    ? `[${report.course_code}] ${report.course_name || ''}`.trim()
                                    : (report.course_name || 'Chưa gắn học phần');
                                const metaParts = [
                                    reportCourseLabel,
                                    report.class_code ? `Lớp ${report.class_code}` : null,
                                    isAdminView && report.teacher_name ? `GV: ${report.teacher_name}` : null,
                                ].filter(Boolean).join(' · ');
                                return (
                                    <tr key={report.id}>
                                        <td data-label="STT" style={{ textAlign: 'center', fontWeight: 700, color: '#64748b' }}>
                                            {stt}
                                        </td>
                                        <td data-label="Bài thi">
                                            <div className="teacher-report-table__quiz">
                                                <strong>{report.title}</strong>
                                                <span>{metaParts}</span>
                                            </div>
                                        </td>
                                        <td data-label="Trạng thái">
                                            <span className={`teacher-status teacher-status--${report.status}`}>
                                                {report.status === 'published' ? 'Đang mở' : report.status === 'draft' ? 'Bản nháp' : 'Đã đóng'}
                                            </span>
                                        </td>
                                        <td data-label="Dự thi / Sĩ số">
                                            <div className="teacher-report-attempt-cell">
                                                {eligibleStudents > 0 ? (
                                                    <>
                                                        <span className="teacher-report-attempt-count">{uniqueStudents}/{eligibleStudents} SV</span>
                                                        <small className={absentStudents > 0 ? 'is-warn' : 'is-ok'}>
                                                            {absentStudents > 0 ? `Vắng ${absentStudents} SV` : 'Đủ sĩ số'}
                                                        </small>
                                                    </>
                                                ) : (
                                                    <>
                                                        <span className="teacher-report-attempt-count">{totalAttempts} lượt</span>
                                                        {uniqueStudents > 0 && <small>{uniqueStudents} sinh viên</small>}
                                                    </>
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
                            })
                        ) : (
                        groupedReportsByCourse.map((group) => {
                            const isCollapsed = Boolean(collapsedReportCourses[group.key]);
                            return (
                                <Fragment key={group.key}>
                                    <tr className="qm-course-group-row teacher-report-course-group-row">
                                        <td colSpan="7">
                                            <div className="qm-course-group-banner">
                                                <button
                                                    type="button"
                                                    className="qm-course-group-banner__toggle"
                                                    onClick={() => toggleReportCourseCollapse(group.key)}
                                                    aria-expanded={!isCollapsed}
                                                >
                                                    <span className="qm-course-group-banner__chevron">
                                                        {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                                                    </span>
                                                    <span className="qm-course-group-banner__code">{group.courseCode}</span>
                                                    <strong className="qm-course-group-banner__name">{group.courseName}</strong>
                                                </button>
                                                <div className="qm-course-group-banner__meta">
                                                    <span className="qm-course-group-stat">
                                                        <BookOpen size={12} />
                                                        <b>{group.items.length}</b> ca thi
                                                    </span>
                                                    <span className="qm-course-group-stat">
                                                        <Users size={12} />
                                                        <b>{group.totalAttempts}</b> lượt nộp
                                                    </span>
                                                    {group.totalAttempts > 0 && (
                                                        <span className="qm-course-group-stat">
                                                            TB <b>{formatScoreScale10(group.avgScorePercent, { decimals: 2 })}</b> · Đạt <b>{group.passRate}%</b>
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                    </tr>

                                    {!isCollapsed && group.items.map((report, rowIdx) => {
                                        const totalAttempts = Number(report.total_attempts || 0);
                                        const uniqueStudents = Number(report.unique_students || 0);
                                        const eligibleStudents = Number(report.eligible_students || 0);
                                        const absentStudents = eligibleStudents > 0 ? Math.max(0, eligibleStudents - uniqueStudents) : 0;
                                        const rate = totalAttempts > 0
                                            ? Math.round((Number(report.passed_attempts || 0) / totalAttempts) * 100)
                                            : 0;
                                        const average = Number(report.average_score || 0);
                                        const rateTone = passTone(rate);
                                        const reportCourseLabel = report.course_code
                                            ? `[${report.course_code}] ${report.course_name || ''}`.trim()
                                            : (report.course_name || 'Chưa gắn học phần');
                                        const metaParts = [
                                            reportCourseLabel,
                                            report.class_code ? `Lớp ${report.class_code}` : null,
                                            isAdminView && report.teacher_name ? `GV: ${report.teacher_name}` : null,
                                        ].filter(Boolean).join(' · ');
                                        return (
                                            <tr key={report.id}>
                                                <td data-label="STT" style={{ textAlign: 'center', fontWeight: 700, color: '#64748b' }}>
                                                    {rowIdx + 1}
                                                </td>
                                                <td data-label="Bài thi">
                                                    <div className="teacher-report-table__quiz">
                                                        <strong>{report.title}</strong>
                                                        <span>{metaParts}</span>
                                                    </div>
                                                </td>
                                                <td data-label="Trạng thái">
                                                    <span className={`teacher-status teacher-status--${report.status}`}>
                                                        {report.status === 'published' ? 'Đang mở' : report.status === 'draft' ? 'Bản nháp' : 'Đã đóng'}
                                                    </span>
                                                </td>
                                                <td data-label="Dự thi / Sĩ số">
                                                    <div className="teacher-report-attempt-cell">
                                                        {eligibleStudents > 0 ? (
                                                            <>
                                                                <span className="teacher-report-attempt-count">{uniqueStudents}/{eligibleStudents} SV</span>
                                                                <small className={absentStudents > 0 ? 'is-warn' : 'is-ok'}>
                                                                    {absentStudents > 0 ? `Vắng ${absentStudents} SV` : 'Đủ sĩ số'}
                                                                </small>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <span className="teacher-report-attempt-count">{totalAttempts} lượt</span>
                                                                {uniqueStudents > 0 && <small>{uniqueStudents} sinh viên</small>}
                                                            </>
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
                                </Fragment>
                            );
                        })
                        )}
                        {filteredReports.length === 0 && (
                            <tr><td colSpan="7"><TeacherState icon={Search} title="Không tìm thấy bài thi phù hợp" description="Thử thay đổi từ khóa, học phần hoặc khoảng thời gian." /></td></tr>
                        )}
                    </tbody>
                </table>

                {filteredReports.length > 0 && (
                    <div className="teacher-report-pagination-bar">
                        <label className="teacher-report-page-size">
                            <span>Hiển thị</span>
                            <select
                                value={reportPageSize}
                                onChange={(e) => {
                                    setReportPageSize(Number(e.target.value));
                                    setReportPage(1);
                                }}
                                aria-label="Số bài thi hiển thị trên mỗi trang"
                            >
                                <option value={10}>10 bài / trang</option>
                                <option value={20}>20 bài / trang</option>
                                <option value={50}>50 bài / trang</option>
                            </select>
                        </label>
                        <div className="teacher-report-pagination" style={{ padding: 0, borderTop: 0 }}>
                            <span className="teacher-report-pagination__info">
                                {reportTableMode === 'grouped'
                                    ? `${(safeReportPage - 1) * reportPageSize + 1}–${Math.min(safeReportPage * reportPageSize, allGroupedReportsByCourse.length)} / ${allGroupedReportsByCourse.length} học phần`
                                    : `${(safeReportPage - 1) * reportPageSize + 1}–${Math.min(safeReportPage * reportPageSize, filteredReports.length)} / ${filteredReports.length} bài thi`}
                            </span>
                            <button
                                type="button"
                                disabled={safeReportPage <= 1}
                                onClick={() => setReportPage((p) => Math.max(1, p - 1))}
                                aria-label="Trang danh sách bài thi trước"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <span className="is-active">{safeReportPage} / {reportTotalPages}</span>
                            <button
                                type="button"
                                disabled={safeReportPage >= reportTotalPages}
                                onClick={() => setReportPage((p) => Math.min(reportTotalPages, p + 1))}
                                aria-label="Trang danh sách bài thi sau"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
