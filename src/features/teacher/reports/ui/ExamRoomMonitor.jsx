import { useEffect, useMemo, useState } from 'react';
import {
    Activity,
    AlertTriangle,
    Check,
    CheckCircle2,
    Clock,
    Copy,
    History,
    Hourglass,
    KeyRound,
    Loader2,
    LockOpen,
    PlusCircle,
    Radio,
    RefreshCw,
    Search,
    Send,
    ShieldAlert,
    Users,
    X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
    executeProctorAttemptAction,
    getExamRoomMonitor,
    streamExamRoomMonitor,
} from '../api/reportsApi';
import ViolationBadge from './ViolationBadge';

function hasMonitorBehaviorEvents(student) {
    const level = student?.violationLevel || 'none';
    if (level !== 'none') return true;
    const tabSwitches = Number(student?.tabSwitchCount || 0);
    const fullscreenExits = Number(student?.fullscreenExits || 0);
    const gapSeconds = Number(student?.presenceGapSeconds || 0) + Number(student?.currentPresenceGapSeconds || 0);
    const concurrentDevices = Number(student?.concurrentSessionCount || 0);
    return tabSwitches > 0 || fullscreenExits > 0 || gapSeconds >= 60 || concurrentDevices > 0;
}

function heartbeatLabel(student) {
    if (student.status === 'submitted') return 'Đã hoàn thành';
    if (student.status === 'invalidated') return 'Đang tạm khóa';
    if (student.status === 'expired') return 'Đã hết giờ';
    const seconds = student.heartbeatGapSeconds;
    if (seconds == null) return 'Chưa có tín hiệu';
    if (seconds < 12) return 'Vừa cập nhật';
    return `Mất tín hiệu ${seconds}s`;
}

function formatRemainingTime(seconds) {
    if (seconds == null || !Number.isFinite(Number(seconds))) return null;
    const safe = Math.max(0, Math.floor(Number(seconds)));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${mins}p ${String(secs).padStart(2, '0')}s`;
}

function getAttemptStatusMeta(student) {
    if (student.status === 'invalidated') {
        return {
            label: 'Bị khóa (Vi phạm)',
            tone: 'danger',
        };
    }
    if (student.status === 'expired') {
        return {
            label: 'Hết giờ',
            tone: 'warning',
        };
    }
    if (student.status === 'submitted') {
        if (student.submissionReason === 'anticheat_auto_submit') {
            return {
                label: 'Tự thu bài (Vi phạm)',
                tone: 'danger',
            };
        }
        if (student.submissionReason === 'proctor_force_submit') {
            return {
                label: 'Giám thị thu bài',
                tone: 'warning',
            };
        }
        if (student.submissionReason === 'duration_elapsed') {
            return {
                label: 'Tự nộp (Hết giờ)',
                tone: 'neutral',
            };
        }
        return {
            label: 'Đã nộp bài',
            tone: 'success',
        };
    }
    return {
        label: 'Đang làm bài',
        tone: 'active',
    };
}

// Bộ nhớ đệm snapshot theo quizId giúp chuyển qua lại giữa các tab báo cáo và Phòng thi realtime mượt tức thì (0ms, không nháy/nhảy khung)
const monitorSnapshotCache = new Map();

export default function ExamRoomMonitor({ quizId, onOpenSecurityEvents }) {
    const cacheKey = String(quizId || '');
    const [snapshot, setSnapshot] = useState(() => monitorSnapshotCache.get(cacheKey) || null);
    const [connectionState, setConnectionState] = useState(() => (monitorSnapshotCache.has(cacheKey) ? 'live' : 'connecting'));
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchKeyword, setSearchKeyword] = useState('');
    const [sortBy, setSortBy] = useState('priority'); // 'priority' | 'name' | 'progress'
    const [pageSize, setPageSize] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const [refreshing, setRefreshing] = useState(false);

    // Modal state for interactive proctor actions
    const [proctorModal, setProctorModal] = useState({
        isOpen: false,
        action: null, // 'unlock_resume' | 'extend_time' | 'force_submit' | 'issue_bypass_code'
        student: null,
    });
    const [extraMinutes, setExtraMinutes] = useState(5);
    const [actionReason, setActionReason] = useState('');
    const [submittingAction, setSubmittingAction] = useState(false);
    const [bypassResult, setBypassResult] = useState(null);
    const [copiedBypass, setCopiedBypass] = useState(false);

    useEffect(() => {
        const cached = monitorSnapshotCache.get(String(quizId || ''));
        if (cached) {
            setSnapshot(cached);
            setConnectionState('live');
        }
    }, [quizId]);

    useEffect(() => {
        const controller = new AbortController();
        let retryTimer;
        let stopped = false;

        const connect = async () => {
            if (!monitorSnapshotCache.has(String(quizId || ''))) {
                setConnectionState('connecting');
            }
            try {
                await streamExamRoomMonitor(quizId, {
                    signal: controller.signal,
                    onEvent: (event, data) => {
                        if (event === 'snapshot') {
                            monitorSnapshotCache.set(String(quizId || ''), data);
                            setSnapshot(data);
                            setConnectionState('live');
                        }
                        if (event === 'error') setConnectionState('retrying');
                    },
                });
            } catch {
                if (!controller.signal.aborted) setConnectionState('retrying');
            } finally {
                if (!stopped) retryTimer = setTimeout(connect, 3000);
            }
        };

        connect();
        return () => {
            stopped = true;
            clearTimeout(retryTimer);
            controller.abort();
        };
    }, [quizId]);

    const handleManualRefresh = async () => {
        if (refreshing) return;
        setRefreshing(true);
        try {
            const res = await getExamRoomMonitor(quizId);
            if (res) {
                monitorSnapshotCache.set(String(quizId || ''), res);
                setSnapshot(res);
                setConnectionState('live');
            }
        } catch {
            // Keep existing snapshot on transient error
        } finally {
            setRefreshing(false);
        }
    };

    const students = useMemo(() => snapshot?.students || [], [snapshot]);

    const warningCount = useMemo(() => students.filter((student) => (
        student.isLockedOrAutoSubmitted
        || student.violationLevel === 'high'
        || (
            student.status === 'in_progress'
            && (
                student.violationLevel !== 'none'
                || student.heartbeatGapSeconds == null
                || student.heartbeatGapSeconds > 30
            )
        )
    )).length, [students]);

    const submittedCount = useMemo(() => (
        snapshot?.submittedCount ?? students.filter((s) => s.status === 'submitted').length
    ), [snapshot, students]);

    const filteredStudents = useMemo(() => {
        const kw = searchKeyword.trim().toLowerCase();
        const matched = students.filter((student) => {
            if (statusFilter === 'in_progress' && student.status !== 'in_progress') return false;
            if (statusFilter === 'attention') {
                const needsAttention = student.isLockedOrAutoSubmitted
                    || student.violationLevel === 'high'
                    || (
                        student.status === 'in_progress'
                        && (
                            student.violationLevel !== 'none'
                            || student.heartbeatGapSeconds == null
                            || student.heartbeatGapSeconds > 30
                        )
                    );
                if (!needsAttention) return false;
            }
            if (statusFilter === 'submitted' && student.status !== 'submitted') return false;

            if (!kw) return true;
            const haystacks = [
                student.studentName,
                student.studentCode,
                student.studentEmail,
                student.cohortClass,
            ].filter(Boolean).map((v) => String(v).toLowerCase());
            return haystacks.some((h) => h.includes(kw));
        });

        const getPriorityScore = (s) => {
            let score = 0;
            if (s.status === 'invalidated') score += 100;
            if (s.status === 'in_progress' && (s.heartbeatGapSeconds == null || s.heartbeatGapSeconds > 30)) score += 80;
            if (s.violationLevel === 'high') score += 60;
            else if (s.violationLevel === 'medium') score += 40;
            if (s.isLockedOrAutoSubmitted) score += 30;
            if (Number(s.tabSwitchCount || 0) > 0) score += 20;
            if (s.status === 'in_progress') score += 10;
            return score;
        };

        return [...matched].sort((a, b) => {
            if (sortBy === 'name') {
                return String(a.studentName || '').localeCompare(String(b.studentName || ''), 'vi');
            }
            if (sortBy === 'progress') {
                return Number(b.progress || 0) - Number(a.progress || 0);
            }
            const diff = getPriorityScore(b) - getPriorityScore(a);
            if (diff !== 0) return diff;
            return String(a.studentName || '').localeCompare(String(b.studentName || ''), 'vi');
        });
    }, [students, statusFilter, searchKeyword, sortBy]);

    useEffect(() => {
        setCurrentPage(1);
    }, [statusFilter, searchKeyword, sortBy, pageSize]);

    const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedStudents = useMemo(() => {
        const start = (safePage - 1) * pageSize;
        return filteredStudents.slice(start, start + pageSize);
    }, [filteredStudents, pageSize, safePage]);

    const openActionModal = (action, student) => {
        setProctorModal({ isOpen: true, action, student });
        setExtraMinutes(action === 'unlock_resume' ? 0 : 5);
        setActionReason('');
        setBypassResult(null);
        setCopiedBypass(false);
        setSubmittingAction(false);
    };

    const closeActionModal = () => {
        if (submittingAction) return;
        setProctorModal({ isOpen: false, action: null, student: null });
        setBypassResult(null);
        setCopiedBypass(false);
    };

    const handleConfirmProctorAction = async () => {
        const { action, student } = proctorModal;
        if (!action || !student) return;

        setSubmittingAction(true);
        try {
            const payload = {
                action,
                ...(action === 'extend_time' || (action === 'unlock_resume' && Number(extraMinutes) > 0)
                    ? { extraMinutes: Number(extraMinutes) }
                    : {}),
                ...(actionReason.trim() ? { reason: actionReason.trim() } : {}),
            };
            const res = await executeProctorAttemptAction(quizId, student.attemptId, payload);
            toast.success(res.message || 'Đã thực thi lệnh giám thị thành công.');

            if (action === 'issue_bypass_code' && res.student?.bypassCode) {
                setBypassResult(res.student);
                handleManualRefresh();
            } else {
                setProctorModal({ isOpen: false, action: null, student: null });
                handleManualRefresh();
            }
        } catch (err) {
            toast.error(err.message || 'Không thể thực hiện thao tác giám thị.');
        } finally {
            setSubmittingAction(false);
        }
    };

    const handleCopyBypassCode = () => {
        if (!bypassResult?.bypassCode) return;
        navigator.clipboard.writeText(bypassResult.bypassCode);
        setCopiedBypass(true);
        toast.info('Đã sao chép Mã cứu hộ 6 chữ số vào bộ nhớ tạm!');
        setTimeout(() => setCopiedBypass(false), 2500);
    };

    return (
        <section className="teacher-live-monitor">
            {/* 4-Card KPI Summary Bar */}
            <div className="teacher-live-monitor__summary teacher-live-monitor__summary--four">
                <div>
                    <Users size={20} />
                    <span>Đang làm bài</span>
                    <strong>{snapshot?.activeCount ?? 0}</strong>
                </div>
                <div>
                    <AlertTriangle size={20} />
                    <span>Cần chú ý / Bị khóa</span>
                    <strong>{warningCount}</strong>
                </div>
                <div>
                    <CheckCircle2 size={20} />
                    <span>Đã nộp bài</span>
                    <strong>{submittedCount}</strong>
                </div>
                <div className={`teacher-live-state is-${connectionState}`}>
                    {connectionState === 'connecting'
                        ? <Loader2 size={18} className="teacher-spin" />
                        : connectionState === 'live'
                            ? <span className="teacher-live-pulse" aria-hidden="true" />
                            : <Radio size={18} />}
                    <span>
                        {connectionState === 'live' ? 'Đang trực tiếp' : 'Đang nối lại'}
                    </span>
                </div>
            </div>

            {/* Console Banner + Quick Refresh */}
            <div className="teacher-live-monitor__note" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Activity size={17} />
                    <span>
                        Bảng điều khiển Giám thị trực tuyến: Tự động đồng bộ mỗi 3 giây • Hỗ trợ mở khóa phiên thi, cộng bù thời gian, cấp mã cứu hộ đổi máy và thu bài cưỡng chế.
                    </span>
                </div>
                <button
                    type="button"
                    onClick={handleManualRefresh}
                    disabled={refreshing}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '4px 10px',
                        borderRadius: 7,
                        border: '1px solid #93c5fd',
                        background: '#ffffff',
                        color: '#1d4ed8',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: refreshing ? 'wait' : 'pointer',
                    }}
                >
                    <RefreshCw size={12} className={refreshing ? 'teacher-spin' : ''} />
                    <span>Làm mới</span>
                </button>
            </div>

            {/* Filter & Search Toolbar (only shown when there are students in snapshot) */}
            {students.length > 0 && (
                <div className="teacher-live-toolbar">
                    <div className="teacher-live-toolbar__tabs">
                        {[
                            { id: 'all', label: `Tất cả (${students.length})` },
                            { id: 'in_progress', label: `Đang thi (${snapshot?.activeCount ?? 0})` },
                            { id: 'attention', label: `Cần can thiệp (${warningCount})` },
                            { id: 'submitted', label: `Đã nộp (${submittedCount})` },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setStatusFilter(tab.id)}
                                style={{
                                    height: 30,
                                    padding: '0 10px',
                                    borderRadius: 7,
                                    border: statusFilter === tab.id ? '1px solid #2563eb' : '1px solid #cbd5e1',
                                    background: statusFilter === tab.id ? '#eff6ff' : '#ffffff',
                                    color: statusFilter === tab.id ? '#1d4ed8' : '#475569',
                                    fontSize: 11.5,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="teacher-live-toolbar__controls">
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            aria-label="Sắp xếp danh sách phòng thi"
                            className="teacher-live-toolbar__select"
                        >
                            <option value="priority">Ưu tiên: Cảnh báo lên đầu</option>
                            <option value="name">Sắp xếp: Họ tên (A → Z)</option>
                            <option value="progress">Sắp xếp: Tiến độ làm bài</option>
                        </select>
                        <select
                            value={pageSize}
                            onChange={(e) => setPageSize(Number(e.target.value))}
                            aria-label="Số sinh viên mỗi trang"
                            className="teacher-live-toolbar__select teacher-live-toolbar__select--size"
                        >
                            <option value={10}>10 SV/trang</option>
                            <option value={25}>25 SV/trang</option>
                            <option value={50}>50 SV/trang</option>
                        </select>
                        <div className="teacher-live-toolbar__search">
                            <Search
                                size={13}
                                style={{
                                    position: 'absolute',
                                    left: 9,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    color: '#94a3b8',
                                }}
                            />
                            <input
                                type="text"
                                value={searchKeyword}
                                onChange={(e) => setSearchKeyword(e.target.value)}
                                placeholder="Tìm tên, MSSV, email..."
                            />
                        </div>
                    </div>
                </div>
            )}

            <div className="qbank-table-container">
                {!snapshot ? (
                    <div className="teacher-live-loading" style={{ minHeight: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                        <Loader2 size={22} className="teacher-spin" />
                        <span>Đang đồng bộ trạng thái phòng thi trực tuyến...</span>
                    </div>
                ) : students.length === 0 ? (
                    <div className="teacher-live-empty-state">
                        <span className="teacher-live-empty-state__icon" aria-hidden="true">
                            <Hourglass size={26} />
                        </span>
                        <strong>Đang chờ sinh viên tham gia...</strong>
                        <p>Danh sách và tiến độ làm bài sẽ tự động xuất hiện tại đây.</p>
                    </div>
                ) : (
                    <>
                    <table className="qbank-table teacher-live-table">
                        <thead>
                            <tr>
                                <th style={{ width: '48px', textAlign: 'center' }}>STT</th>
                                <th>Sinh viên &amp; Trạng thái</th>
                                <th>Tiến độ &amp; Thời gian</th>
                                <th>Giám sát</th>
                                <th className="is-center">Tín hiệu</th>
                                <th style={{ textAlign: 'right' }}>Can thiệp Giám thị</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredStudents.length === 0 ? (
                                <tr>
                                    <td colSpan={6} style={{ textAlign: 'center', padding: '24px 12px', color: '#64748b' }}>
                                        Không có sinh viên nào khớp với bộ lọc hiện tại.
                                    </td>
                                </tr>
                            ) : (
                                paginatedStudents.map((student, index) => {
                                    const statusMeta = getAttemptStatusMeta(student);
                                    const remainingStr = formatRemainingTime(student.remainingSeconds);
                                    const isSignalLost = student.status === 'in_progress'
                                        && student.heartbeatGapSeconds != null
                                        && student.heartbeatGapSeconds > 30;
                                    const canUnlockOrReset = student.status === 'invalidated'
                                        || student.status === 'expired'
                                        || (student.status === 'submitted' && student.submissionReason !== 'student_submit')
                                        || (student.status === 'in_progress' && (student.tabSwitchCount > 0 || isSignalLost));
                                    const stt = (safePage - 1) * pageSize + index + 1;
                                    const hasBehavior = hasMonitorBehaviorEvents(student);
                                    const effectiveLevel = student.violationLevel && student.violationLevel !== 'none'
                                        ? student.violationLevel
                                        : (hasBehavior ? 'low' : 'none');

                                    return (
                                        <tr key={student.attemptId}>
                                            <td data-label="STT" style={{ textAlign: 'center', fontWeight: 700, color: '#64748b' }}>
                                                {stt}
                                            </td>
                                            <td data-label="Sinh viên" className="teacher-live-student-cell">
                                                <div className="teacher-live-student-head">
                                                    <strong>{student.studentName}</strong>
                                                    <span className={`proctor-status-pill is-${statusMeta.tone}`}>
                                                        {statusMeta.label}
                                                    </span>
                                                </div>
                                                <div className="teacher-live-student-meta">
                                                    {student.studentCode && (
                                                        <span className="teacher-live-meta-pill">MSSV: {student.studentCode}</span>
                                                    )}
                                                    {student.studentEmail && (
                                                        <span className="teacher-live-meta-email">{student.studentEmail}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td data-label="Tiến độ & Giờ">
                                                <div className="teacher-live-progress">
                                                    <div className="teacher-live-progress__head">
                                                        <span className="teacher-live-progress__label">
                                                            {student.answeredCount}/{student.totalQuestions} câu ({student.progress}%)
                                                        </span>
                                                        {remainingStr ? (
                                                            <span className={`teacher-live-progress__timer ${student.remainingSeconds < 300 ? 'is-urgent' : ''}`}>
                                                                ⏱ Còn {remainingStr}
                                                            </span>
                                                        ) : student.durationMinutes ? (
                                                            <span className="teacher-live-progress__timer is-muted">
                                                                Tổng {student.durationMinutes}p
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                    <div className="teacher-live-progress__track">
                                                        <i style={{ width: `${student.progress}%` }} />
                                                    </div>
                                                </div>
                                            </td>
                                            <td data-label="Giám sát">
                                                <div className="teacher-attempts-security-top">
                                                    {hasBehavior ? (
                                                        <>
                                                            <ViolationBadge level={effectiveLevel} />
                                                            {onOpenSecurityEvents && (
                                                                <button
                                                                    type="button"
                                                                    className="teacher-monitor-log-icon-btn has-alert"
                                                                    onClick={() => onOpenSecurityEvents(student)}
                                                                    aria-label={`Xem nhật ký hành vi của ${student.studentName}`}
                                                                    title="Xem đầy đủ nhật ký hành vi theo thời gian"
                                                                >
                                                                    <History size={14} />
                                                                </button>
                                                            )}
                                                        </>
                                                    ) : (
                                                        <span className="teacher-violation-badge teacher-violation-badge--none">
                                                            Không có
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td data-label="Tín hiệu" className={`is-center ${isSignalLost ? 'is-signal-lost' : ''}`}>
                                                <span className={`proctor-signal-text ${isSignalLost ? 'is-lost' : student.status === 'in_progress' ? 'is-online' : ''}`}>
                                                    {heartbeatLabel(student)}
                                                </span>
                                            </td>
                                            <td data-label="Can thiệp" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                                <div className="proctor-action-group">
                                                    <button
                                                        type="button"
                                                        className={`proctor-action-btn ${canUnlockOrReset ? 'is-highlight' : ''}`}
                                                        title="Mở khóa phiên thi / Cho phép làm tiếp / Đặt lại khóa thiết bị khi đổi máy"
                                                        onClick={() => openActionModal('unlock_resume', student)}
                                                    >
                                                        <LockOpen size={13} />
                                                        <span>{student.status === 'in_progress' ? 'Mở khóa máy' : 'Cho làm tiếp'}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="proctor-action-btn"
                                                        title="Cộng bù thời gian làm bài (+X phút) cho sinh viên"
                                                        onClick={() => openActionModal('extend_time', student)}
                                                    >
                                                        <PlusCircle size={13} />
                                                        <span>+Giờ</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="proctor-action-btn"
                                                        title="Cấp Mã cứu hộ phòng thi 1 lần (6 chữ số) để đăng nhập trên máy dự phòng"
                                                        onClick={() => openActionModal('issue_bypass_code', student)}
                                                    >
                                                        <KeyRound size={13} />
                                                        <span>Mã cứu hộ</span>
                                                    </button>
                                                    {student.status === 'in_progress' && (
                                                        <button
                                                            type="button"
                                                            className="proctor-action-btn is-danger"
                                                            title="Thu bài cưỡng chế và chấm điểm ngay lập tức"
                                                            onClick={() => openActionModal('force_submit', student)}
                                                        >
                                                            <Send size={13} />
                                                            <span>Thu bài</span>
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                    {filteredStudents.length > 0 && (
                        <div
                            className="qbank-pagination"
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '10px 14px',
                                borderTop: '1px solid #e2e8f0',
                                background: '#f8fafc',
                                fontSize: '12px',
                                color: '#475569',
                            }}
                        >
                            <span>
                                Hiển thị <strong>{(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredStudents.length)}</strong> / Tổng <strong>{filteredStudents.length}</strong> sinh viên trong phòng thi
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <button
                                    type="button"
                                    disabled={safePage <= 1}
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                >
                                    Trước
                                </button>
                                <span style={{ fontWeight: 700, color: '#0f172a' }}>
                                    Trang {safePage} / {totalPages}
                                </span>
                                <button
                                    type="button"
                                    disabled={safePage >= totalPages}
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                >
                                    Sau
                                </button>
                            </div>
                        </div>
                    )}
                    </>
                )}
            </div>

            {/* Interactive Proctor Action Modal */}
            {proctorModal.isOpen && proctorModal.student && (
                <div
                    className="qform-overlay"
                    onClick={(e) => e.target === e.currentTarget && closeActionModal()}
                >
                    <div className="class-modal" style={{ maxWidth: 480 }} role="dialog" aria-modal="true">
                        <div className="class-modal-head">
                            <div className="class-modal-head__info">
                                <div
                                    className="class-modal-head__icon"
                                    style={{
                                        background: proctorModal.action === 'force_submit' ? '#fef2f2' : '#eef2ff',
                                        color: proctorModal.action === 'force_submit' ? '#dc2626' : '#4f46e5',
                                    }}
                                >
                                    {proctorModal.action === 'unlock_resume' && <LockOpen size={17} />}
                                    {proctorModal.action === 'extend_time' && <Clock size={17} />}
                                    {proctorModal.action === 'force_submit' && <ShieldAlert size={17} />}
                                    {proctorModal.action === 'issue_bypass_code' && <KeyRound size={17} />}
                                </div>
                                <div>
                                    <h3>
                                        {proctorModal.action === 'unlock_resume' && 'Mở khóa & Cho phép tiếp tục làm bài'}
                                        {proctorModal.action === 'extend_time' && 'Cộng bù thời gian làm bài'}
                                        {proctorModal.action === 'force_submit' && 'Thu bài cưỡng chế tại phòng thi'}
                                        {proctorModal.action === 'issue_bypass_code' && 'Cấp Mã cứu hộ phòng thi 1 lần'}
                                    </h3>
                                    <p>Can thiệp trực tiếp của Giám thị đối với phiên thi của sinh viên.</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="class-modal-close-btn"
                                onClick={closeActionModal}
                                aria-label="Đóng"
                            >
                                <X size={17} />
                            </button>
                        </div>

                        <div className="class-modal-body" style={{ padding: 20 }}>
                            {/* Student Summary Box */}
                            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '11px 14px', marginBottom: 16 }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                                    <strong style={{ fontSize: 14, color: '#0f172a' }}>{proctorModal.student.studentName}</strong>
                                    {proctorModal.student.studentCode && (
                                        <span className="class-code-pill">{proctorModal.student.studentCode}</span>
                                    )}
                                </div>
                                <div style={{ fontSize: 12, color: '#64748b' }}>
                                    Tiến độ hiện tại: <strong>{proctorModal.student.answeredCount}/{proctorModal.student.totalQuestions} câu</strong>
                                    {' • '}
                                    Rời tab: <strong>{proctorModal.student.tabSwitchCount} lần</strong>
                                </div>
                            </div>

                            {proctorModal.action === 'unlock_resume' && (
                                <>
                                    <div style={{ padding: '12px 14px', background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: 10, fontSize: 12.5, color: '#312e81', lineHeight: 1.55, marginBottom: 14 }}>
                                        <strong>Tác động của lệnh Mở khóa / Cho làm tiếp:</strong>
                                        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                                            <li>Khôi phục trạng thái lượt thi về <strong>Đang làm bài</strong> (giữ nguyên toàn bộ câu trả lời đã lưu).</li>
                                            <li>Đặt lại bộ đếm rời tab về <code>0</code> và xóa phiên gắn thiết bị hiện tại để sinh viên có thể tiếp tục trên máy này hoặc đổi sang máy tính dự phòng.</li>
                                        </ul>
                                    </div>

                                    <div style={{ marginBottom: 14 }}>
                                        <label style={{ display: 'block', fontSize: 12.5, fontWeight: 650, color: '#334155', marginBottom: 6 }}>
                                            Cộng bù thêm thời gian (tùy chọn):
                                        </label>
                                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                            {[0, 5, 10, 15].map((mins) => (
                                                <button
                                                    key={mins}
                                                    type="button"
                                                    onClick={() => setExtraMinutes(mins)}
                                                    style={{
                                                        padding: '6px 12px',
                                                        borderRadius: 8,
                                                        border: extraMinutes === mins ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                                                        background: extraMinutes === mins ? '#eef2ff' : '#ffffff',
                                                        color: extraMinutes === mins ? '#4338ca' : '#334155',
                                                        fontSize: 12,
                                                        fontWeight: 700,
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    {mins === 0 ? 'Giữ nguyên giờ' : `+${mins} phút`}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </>
                            )}

                            {proctorModal.action === 'extend_time' && (
                                <div style={{ marginBottom: 14 }}>
                                    <label style={{ display: 'block', fontSize: 12.5, fontWeight: 650, color: '#334155', marginBottom: 8 }}>
                                        Chọn số phút cộng bù cho sinh viên (hiện tại: {proctorModal.student.durationMinutes || 0} phút):
                                    </label>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 10 }}>
                                        {[5, 10, 15, 30].map((mins) => (
                                            <button
                                                key={mins}
                                                type="button"
                                                onClick={() => setExtraMinutes(mins)}
                                                style={{
                                                    padding: '8px 10px',
                                                    borderRadius: 8,
                                                    border: Number(extraMinutes) === mins ? '2px solid #2563eb' : '1px solid #cbd5e1',
                                                    background: Number(extraMinutes) === mins ? '#eff6ff' : '#ffffff',
                                                    color: Number(extraMinutes) === mins ? '#1d4ed8' : '#334155',
                                                    fontSize: 13,
                                                    fontWeight: 750,
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                +{mins} phút
                                            </button>
                                        ))}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <span style={{ fontSize: 12, color: '#475569' }}>Hoặc nhập số phút:</span>
                                        <input
                                            type="number"
                                            min={1}
                                            max={180}
                                            value={extraMinutes}
                                            onChange={(e) => setExtraMinutes(Math.max(1, Math.min(180, Number(e.target.value || 1))))}
                                            style={{
                                                width: 90,
                                                height: 34,
                                                padding: '0 10px',
                                                borderRadius: 8,
                                                border: '1px solid #cbd5e1',
                                                fontSize: 13,
                                                fontWeight: 700,
                                            }}
                                        />
                                        <span style={{ fontSize: 12, color: '#64748b' }}>phút</span>
                                    </div>
                                </div>
                            )}

                            {proctorModal.action === 'force_submit' && (
                                <div style={{ padding: '12px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, fontSize: 12.5, color: '#991b1b', lineHeight: 1.55, marginBottom: 14 }}>
                                    <strong>Xác nhận thu bài cưỡng chế:</strong><br />
                                    Hệ thống sẽ lập tức khóa lượt thi và chấm điểm dựa trên <strong>{proctorModal.student.answeredCount}/{proctorModal.student.totalQuestions} câu trả lời</strong> đã lưu của sinh viên.
                                </div>
                            )}

                            {proctorModal.action === 'issue_bypass_code' && !bypassResult && (
                                <div style={{ padding: '12px 14px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, fontSize: 12.5, color: '#92400e', lineHeight: 1.55, marginBottom: 14 }}>
                                    <strong>Cứu hộ đăng nhập & Đổi máy thi (1 lần):</strong><br />
                                    Hệ thống sẽ cấp một <strong>Mã cứu hộ 6 chữ số (hiệu lực 15 phút)</strong> và tự động gỡ khóa thiết bị của lượt thi hiện tại để sinh viên đăng nhập vào làm tiếp trên máy tính mới mà không bị mất mật khẩu cá nhân.
                                </div>
                            )}

                            {proctorModal.action === 'issue_bypass_code' && bypassResult && (
                                <div>
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            background: '#eef2ff',
                                            border: '2px dashed #818cf8',
                                            borderRadius: 10,
                                            padding: '14px 16px',
                                            marginBottom: 12,
                                        }}
                                    >
                                        <div>
                                            <span style={{ fontSize: 11, color: '#3730a3', fontWeight: 700, display: 'block', textTransform: 'uppercase' }}>
                                                Mã cứu hộ 1 lần (15 phút)
                                            </span>
                                            <code style={{ fontSize: 24, fontWeight: 800, color: '#4338ca', fontFamily: 'Consolas, monospace', letterSpacing: 4 }}>
                                                {bypassResult.bypassCode}
                                            </code>
                                        </div>
                                        <button
                                            type="button"
                                            className="class-btn class-btn--primary"
                                            onClick={handleCopyBypassCode}
                                            style={{ height: 36, padding: '0 14px', fontSize: 12 }}
                                        >
                                            {copiedBypass ? (
                                                <>
                                                    <Check size={14} />
                                                    <span>Đã chép</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Copy size={14} />
                                                    <span>Sao chép</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                    <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
                                        💡 Sinh viên mở trang Đăng nhập, chọn tab <strong>Mã cứu hộ phòng thi</strong>, nhập MSSV <code>{bypassResult.studentCode || bypassResult.studentEmail}</code> và mã 6 số trên để vào thẳng bài thi đang làm dở.
                                    </div>
                                </div>
                            )}

                            {!bypassResult && (
                                <div>
                                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 5 }}>
                                        Ghi chú biên bản giám thị (tùy chọn):
                                    </label>
                                    <input
                                        type="text"
                                        value={actionReason}
                                        onChange={(e) => setActionReason(e.target.value)}
                                        placeholder="VD: Máy số 12 mất kết nối mạng, cho phép đổi sang máy 15..."
                                        style={{
                                            width: '100%',
                                            height: 36,
                                            padding: '0 12px',
                                            borderRadius: 8,
                                            border: '1px solid #cbd5e1',
                                            fontSize: 12.5,
                                            boxSizing: 'border-box',
                                        }}
                                    />
                                </div>
                            )}
                        </div>

                        <div className="class-modal-footer">
                            {!bypassResult ? (
                                <>
                                    <button
                                        type="button"
                                        className="class-btn class-btn--cancel"
                                        onClick={closeActionModal}
                                        disabled={submittingAction}
                                    >
                                        Hủy bỏ
                                    </button>
                                    <button
                                        type="button"
                                        className="class-btn class-btn--primary"
                                        onClick={handleConfirmProctorAction}
                                        disabled={submittingAction}
                                        style={
                                            proctorModal.action === 'force_submit'
                                                ? { background: '#dc2626', borderColor: '#dc2626' }
                                                : undefined
                                        }
                                    >
                                        {submittingAction ? (
                                            <>
                                                <Loader2 size={14} className="teacher-spin" />
                                                <span>Đang thực thi...</span>
                                            </>
                                        ) : (
                                            <span>
                                                {proctorModal.action === 'unlock_resume' && 'Xác nhận Mở khóa / Cho làm tiếp'}
                                                {proctorModal.action === 'extend_time' && `Xác nhận cộng +${extraMinutes} phút`}
                                                {proctorModal.action === 'force_submit' && 'Xác nhận Thu bài cưỡng chế'}
                                                {proctorModal.action === 'issue_bypass_code' && 'Sinh Mã cứu hộ 6 chữ số'}
                                            </span>
                                        )}
                                    </button>
                                </>
                            ) : (
                                <button
                                    type="button"
                                    className="class-btn class-btn--primary"
                                    onClick={closeActionModal}
                                >
                                    Hoàn tất
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
