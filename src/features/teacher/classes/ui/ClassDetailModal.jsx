import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    X,
    Users,
    Search,
    Download,
    UploadCloud,
    UserPlus,
    CheckCircle2,
    Clock,
    Trash2,
    Edit2,
    Calendar,
    Building2,
    GraduationCap,
    Loader2,
    FileSpreadsheet,
    Award,
    TrendingUp,
    AlertTriangle,
    Ban,
    RefreshCw,
    ShieldCheck,
    UserX,
    Info,
    Check,
    ChevronLeft,
    ChevronRight,
    KeyRound,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
    getClassById,
    getClassStudents,
    removeClassStudent,
    updateClassStudent,
    getClassAttainment,
    downloadClassGradebookExcel,
    downloadRosterCredentialsExcel,
} from '../api/classesApi';
import ConfirmModal from '@/shared/ui/ConfirmModal';
import RosterImportModal from './RosterImportModal';
import ManualStudentModal from './ManualStudentModal';
import ResetStudentPasswordModal from './ResetStudentPasswordModal';

export default function ClassDetailModal({ isOpen, onClose, classId, onClassUpdated, canManageRoster = true }) {
    const [activeTab, setActiveTab] = useState('students'); // 'students' | 'gradebook'
    const [classData, setClassData] = useState(null);
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [manualStudentModal, setManualStudentModal] = useState({ isOpen: false, student: null });
    const [downloadingCredentials, setDownloadingCredentials] = useState(false);
    const [resetPasswordModal, setResetPasswordModal] = useState({ isOpen: false, student: null });
    const [deleteTargetStudent, setDeleteTargetStudent] = useState(null);
    const [deletingStudent, setDeletingStudent] = useState(false);
    const [banModalState, setBanModalState] = useState({ isOpen: false, student: null, reason: '', saving: false });

    // Gradebook & OBE State
    const [gradebookData, setGradebookData] = useState(null);
    const [gradebookLoading, setGradebookLoading] = useState(false);
    const [gradebookSearch, setGradebookSearch] = useState('');
    const [gradebookFilter, setGradebookFilter] = useState('all'); // 'all', 'passed', 'at_risk', 'unassessed'
    const [downloadingGradebook, setDownloadingGradebook] = useState(false);
    const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);
    const [rosterPage, setRosterPage] = useState(1);
    const [gradebookPage, setGradebookPage] = useState(1);
    const CLASS_PAGE_SIZE = 10;

const BLOOM_VI_LABELS = {
    remember: 'Nhớ',
    understand: 'Hiểu',
    apply: 'Vận dụng',
    analyze: 'Phân tích',
    evaluate: 'Đánh giá',
    create: 'Sáng tạo',
};

function isClassCloUnassessed(clo) {
    if (!clo) return true;
    return clo.status === 'unassessed'
        || clo.isAssessed === false
        || Number(clo.totalStudents ?? clo.assessedCount ?? 0) === 0;
}

    const loadClassDetail = useCallback(async () => {
        if (!classId) return;
        setLoading(true);
        setRosterPage(1);
        try {
            const [classRes, studentsRes] = await Promise.all([
                getClassById(classId),
                getClassStudents(classId, { search, status: statusFilter || undefined }),
            ]);
            setClassData(classRes.class || classRes);
            setStudents(studentsRes.students || studentsRes || []);
        } catch (err) {
            toast.error(err.message || 'Không thể tải chi tiết lớp học phần.');
        } finally {
            setLoading(false);
        }
    }, [classId, search, statusFilter]);

    const loadGradebookData = useCallback(async () => {
        if (!classId) return;
        setGradebookLoading(true);
        try {
            const res = await getClassAttainment(classId);
            setGradebookData(res.report || res.data || res);
        } catch (err) {
            toast.error(err.message || 'Không thể tải báo cáo bảng điểm & chuẩn đầu ra.');
        } finally {
            setGradebookLoading(false);
        }
    }, [classId]);

    useEffect(() => {
        if (isOpen && classId) {
            loadClassDetail();
            if (activeTab === 'gradebook') {
                loadGradebookData();
            }
        }
    }, [isOpen, classId, activeTab, loadClassDetail, loadGradebookData]);

    // Lọc danh sách bảng điểm
    const filteredGradebookStudents = useMemo(() => {
        if (!gradebookData || !gradebookData.students) return [];
        let list = gradebookData.students;

        if (gradebookSearch.trim()) {
            const q = gradebookSearch.trim().toLowerCase();
            list = list.filter((s) =>
                (s.studentCode && s.studentCode.toLowerCase().includes(q)) ||
                (s.fullName && s.fullName.toLowerCase().includes(q)) ||
                (s.email && s.email.toLowerCase().includes(q)) ||
                (s.cohortClass && s.cohortClass.toLowerCase().includes(q))
            );
        }

        if (gradebookFilter === 'passed') {
            list = list.filter((s) => s.isAssessed && s.status === 'passed');
        } else if (gradebookFilter === 'in_progress') {
            list = list.filter((s) => s.isAssessed && s.status === 'in_progress');
        } else if (gradebookFilter === 'at_risk') {
            list = list.filter((s) => s.status === 'needs_remediation' || (s.isAssessed && s.finalGrade10 !== null && s.finalGrade10 < 4.0));
        } else if (gradebookFilter === 'unassessed') {
            list = list.filter((s) => !s.isAssessed || s.status === 'unassessed');
        } else if (gradebookFilter === 'banned') {
            list = list.filter((s) => s.isBanned || s.enrollmentStatus === 'banned');
        }

        return list;
    }, [gradebookData, gradebookSearch, gradebookFilter]);

    const rosterTotalPages = Math.max(1, Math.ceil(students.length / CLASS_PAGE_SIZE));
    const safeRosterPage = Math.min(rosterPage, rosterTotalPages);
    const pagedStudents = useMemo(() => {
        const start = (safeRosterPage - 1) * CLASS_PAGE_SIZE;
        return students.slice(start, start + CLASS_PAGE_SIZE);
    }, [students, safeRosterPage]);

    const gradebookTotalPages = Math.max(1, Math.ceil(filteredGradebookStudents.length / CLASS_PAGE_SIZE));
    const safeGradebookPage = Math.min(gradebookPage, gradebookTotalPages);
    const pagedGradebookStudents = useMemo(() => {
        const start = (safeGradebookPage - 1) * CLASS_PAGE_SIZE;
        return filteredGradebookStudents.slice(start, start + CLASS_PAGE_SIZE);
    }, [filteredGradebookStudents, safeGradebookPage]);

    if (!isOpen) return null;

    const handleDeleteStudent = (student) => {
        setDeleteTargetStudent(student);
    };

    const handleConfirmDeleteStudent = async () => {
        if (!deleteTargetStudent) return;
        setDeletingStudent(true);
        try {
            await removeClassStudent(classId, deleteTargetStudent.id);
            toast.success(`Đã xóa sinh viên ${deleteTargetStudent.full_name} khỏi lớp.`);
            setDeleteTargetStudent(null);
            loadClassDetail();
            if (activeTab === 'gradebook') loadGradebookData();
            if (onClassUpdated) onClassUpdated();
        } catch (err) {
            toast.error(err.message || 'Không thể xóa sinh viên lúc này.');
        } finally {
            setDeletingStudent(false);
        }
    };

    const handleConfirmToggleBan = async (e) => {
        e?.preventDefault();
        const target = banModalState.student;
        if (!target || banModalState.saving) return;
        const isCurrentlyBanned = target.status === 'banned';
        const nextStatus = isCurrentlyBanned ? 'enrolled' : 'banned';
        const nextReason = isCurrentlyBanned ? '' : (banModalState.reason || '').trim();

        setBanModalState((prev) => ({ ...prev, saving: true }));
        try {
            await updateClassStudent(classId, target.id, {
                status: nextStatus,
                ban_reason: nextReason || null,
            });
            toast.success(
                isCurrentlyBanned
                    ? `Đã gỡ cấm thi cho sinh viên ${target.full_name} tại lớp này.`
                    : `Đã cấm thi sinh viên ${target.full_name} tại lớp ${classData?.class_code || 'này'}.`
            );
            setBanModalState({ isOpen: false, student: null, reason: '', saving: false });
            loadClassDetail();
            if (gradebookData || activeTab === 'gradebook') loadGradebookData();
            if (onClassUpdated) onClassUpdated();
        } catch (err) {
            toast.error(err.message || 'Không thể cập nhật trạng thái cấm thi.');
            setBanModalState((prev) => ({ ...prev, saving: false }));
        }
    };

    const handleDownloadCredentials = async () => {
        setDownloadingCredentials(true);
        try {
            const code = classData?.class_code || 'Lop';
            await downloadRosterCredentialsExcel(classId, code);
            toast.success('Xuất phiếu bàn giao tài khoản & mật khẩu sinh viên (.XLSX) thành công!');
        } catch (err) {
            toast.error(err.message || 'Không thể xuất phiếu bàn giao tài khoản.');
        } finally {
            setDownloadingCredentials(false);
        }
    };


    const handleDownloadGradebook = async () => {
        setDownloadingGradebook(true);
        try {
            const code = classData?.class_code || 'Lop';
            await downloadClassGradebookExcel(classId, code);
            toast.success('Xuất Bảng Điểm Khảo Thí & Chuẩn Đầu Ra (.XLSX) thành công!');
        } catch (err) {
            toast.error(err.message || 'Không thể tải bảng điểm khảo thí.');
        } finally {
            setDownloadingGradebook(false);
        }
    };

    const totalStudents = classData?.student_count || students.length;
    const activatedStudents = students.filter((s) => s.is_linked && s.must_change_password === false).length;
    const activationRate = totalStudents > 0 ? Math.round((activatedStudents / totalStudents) * 100) : 0;
    const pendingActivationStudents = Math.max(0, totalStudents - activatedStudents);

    const gradeSummary = gradebookData?.summary || {};
    const gradeQuizzes = gradebookData?.quizzes || [];
    const gradeClos = gradebookData?.clos || [];
    const assessedGradeClosCount = gradeClos.filter((c) => !isClassCloUnassessed(c)).length;
    const unassessedGradeClosCount = Math.max(0, gradeClos.length - assessedGradeClosCount);
    const metGradeClosCount = gradeClos.filter((c) => !isClassCloUnassessed(c) && Boolean(c.isMet)).length;
    const activeGradeQuizzesCount = gradeQuizzes.filter((q) => Number(q.attemptCount || 0) > 0).length;
    const atRiskStudentsCount = Array.isArray(gradebookData?.atRiskStudents) ? gradebookData.atRiskStudents.length : 0;
    const unassessedStudentsCount = Array.isArray(gradebookData?.students)
        ? gradebookData.students.filter((s) => (!s.isAssessed || s.status === 'unassessed') && !s.isBanned && s.enrollmentStatus !== 'banned').length
        : 0;

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div
                className="class-modal class-modal--detail"
                role="dialog"
                aria-modal="true"
            >
                {/* Modal Head */}
                <div className="class-modal-head">
                    <div className="class-modal-head__info">
                        <div className="class-modal-head__icon">
                            <GraduationCap size={18} />
                        </div>
                        <div>
                            <h3>
                                {classData ? (
                                    <>
                                        <span className="class-code-pill" style={{ marginRight: 6 }}>{classData.class_code}</span>
                                        <span>{classData.class_name}</span>
                                    </>
                                ) : (
                                    'Chi tiết lớp học phần'
                                )}
                            </h3>
                            {classData && (
                                <p style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                                    <span>Học phần: <strong>{classData.course_name}</strong> ({classData.course_code})</span>
                                    <span><Calendar size={12} style={{ display: 'inline', verticalAlign: -1, marginRight: 2 }} /> {classData.semester_name}</span>
                                    {classData.room && <span><Building2 size={12} style={{ display: 'inline', verticalAlign: -1, marginRight: 2 }} /> Phòng {classData.room}</span>}
                                </p>
                            )}
                        </div>
                    </div>
                    <button type="button" className="class-modal-close-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                {/* Tab Navigation */}
                <div className="class-modal-tabs">
                    <button
                        type="button"
                        className={`class-modal-tab-btn ${activeTab === 'students' ? 'class-modal-tab-btn--active' : ''}`}
                        onClick={() => setActiveTab('students')}
                    >
                        <Users size={15} />
                        <span>Danh sách sinh viên</span>
                        <span className="class-modal-tab-badge">{totalStudents}</span>
                    </button>

                    <button
                        type="button"
                        className={`class-modal-tab-btn ${activeTab === 'gradebook' ? 'class-modal-tab-btn--active' : ''}`}
                        onClick={() => {
                            setActiveTab('gradebook');
                            if (!gradebookData) loadGradebookData();
                        }}
                    >
                        <Award size={15} />
                        <span>Bảng điểm &amp; Chuẩn đầu ra</span>
                        {gradebookData && assessedGradeClosCount > 0 && (
                            <span
                                className="class-modal-tab-badge"
                                style={{
                                    color: metGradeClosCount === assessedGradeClosCount ? '#059669' : '#d97706',
                                    background: metGradeClosCount === assessedGradeClosCount ? '#ecfdf5' : '#fffbeb',
                                }}
                            >
                                {metGradeClosCount}/{assessedGradeClosCount} CLO
                            </span>
                        )}
                    </button>
                </div>

                {/* Modal Body */}
                <div className="class-modal-body">
                    {/* TAB 1: DANH SÁCH SINH VIÊN */}
                    {activeTab === 'students' && (
                        <>
                            {/* Metrics Strip */}
                            <div className="class-detail-metrics">
                                <div className="class-detail-metric-card">
                                    <span>Tổng sĩ số lớp</span>
                                    <strong>{totalStudents}</strong>
                                </div>

                                <div className="class-detail-metric-card" style={{ background: '#ecfdf5', borderColor: '#a7f3d0' }}>
                                    <span style={{ color: '#047857' }}>Đã kích hoạt (Đổi MK riêng)</span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                                        <strong style={{ color: '#059669', margin: 0 }}>{activatedStudents}</strong>
                                        <span className="class-count-badge class-count-badge--linked" style={{ fontSize: 11 }}>
                                            {activationRate}%
                                        </span>
                                    </div>
                                </div>

                                <div className="class-detail-metric-card" style={{ background: '#eff6ff', borderColor: '#bfdbfe' }}>
                                    <span style={{ color: '#1e40af' }}>Đang dùng MK khởi tạo</span>
                                    <strong style={{ color: '#2563eb' }}>
                                        {pendingActivationStudents}
                                    </strong>
                                </div>
                            </div>

                            {/* Toolbar Controls */}
                            <div className="class-detail-toolbar">
                                <div className="class-detail-toolbar__filters">
                                    <label className="qbank-search class-detail-toolbar__search">
                                        <span className="sr-only">Tìm kiếm</span>
                                        <Search size={14} />
                                        <input
                                            type="search"
                                            placeholder="Tìm MSSV, họ tên, email, lớp..."
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                        />
                                    </label>

                                    <select
                                        className="class-select class-detail-toolbar__select"
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                    >
                                        <option value="">Tất cả trạng thái</option>
                                        <option value="enrolled">Đang học</option>
                                        <option value="banned">Cấm thi</option>
                                        <option value="withdrawn">Rút học phần</option>
                                    </select>
                                </div>

                                <div className="class-detail-toolbar__actions">
                                    <button
                                        type="button"
                                        className="class-btn class-btn--cancel"
                                        style={{ height: 32, padding: '0 10px', fontSize: 12, color: '#1d4ed8', borderColor: '#bfdbfe', background: '#eff6ff' }}
                                        onClick={handleDownloadCredentials}
                                        disabled={downloadingCredentials || students.length === 0}
                                        title="Xuất phiếu bàn giao tài khoản & mật khẩu ban đầu của sinh viên ra file Excel để in hoặc bàn giao"
                                    >
                                        <FileSpreadsheet size={13} />
                                        <span>{downloadingCredentials ? 'Đang xuất...' : 'Xuất Phiếu bàn giao TK (.xlsx)'}</span>
                                    </button>

                                    {canManageRoster && (
                                        <>
                                            <button
                                                type="button"
                                                className="class-btn class-btn--cancel"
                                                style={{ height: 32, padding: '0 10px', fontSize: 12, color: '#059669', borderColor: '#a7f3d0', background: '#ecfdf5' }}
                                                onClick={() => setIsImportModalOpen(true)}
                                            >
                                                <UploadCloud size={13} />
                                                <span>Nạp từ Excel</span>
                                            </button>

                                            <button
                                                type="button"
                                                className="class-btn class-btn--primary"
                                                style={{ height: 32, padding: '0 10px', fontSize: 12 }}
                                                onClick={() => setManualStudentModal({ isOpen: true, student: null })}
                                            >
                                                <UserPlus size={13} />
                                                <span>Thêm sinh viên</span>
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Table */}
                            <div className="qbank-table-container" style={{ border: '1px solid #e2e8f0', borderRadius: 8 }}>
                                <table className="class-table" aria-label="Danh sách sinh viên lớp học phần">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '45px', textAlign: 'center' }}>STT</th>
                                            <th style={{ width: '110px', textAlign: 'left' }}>Mã SV</th>
                                            <th style={{ minWidth: '150px', textAlign: 'left' }}>Họ và tên</th>
                                            <th style={{ width: '180px', textAlign: 'left' }}>Email liên hệ</th>
                                            <th style={{ width: '90px', textAlign: 'left' }}>Lớp NC</th>
                                            <th style={{ width: '104px', textAlign: 'center' }}>Trạng thái</th>
                                            <th style={{ width: '120px', textAlign: 'center' }}>Tài khoản thi</th>
                                            <th style={{ width: '124px', textAlign: 'center' }}>Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loading ? (
                                            <tr>
                                                <td colSpan={8} style={{ textAlign: 'center', padding: '28px 0', color: '#64748b' }}>
                                                    <Loader2 size={20} className="spinning" style={{ display: 'inline', marginRight: 6, verticalAlign: -3 }} />
                                                    Đang tải danh sách sinh viên...
                                                </td>
                                            </tr>
                                        ) : students.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} style={{ textAlign: 'center', padding: '28px 0', color: '#64748b', fontSize: 12.5 }}>
                                                    {canManageRoster
                                                        ? 'Chưa có sinh viên nào trong danh sách lớp. Bấm "Nạp từ Excel" hoặc "Thêm sinh viên" để bổ sung.'
                                                        : 'Lớp học phần hiện chưa được Phòng Đào tạo & Khảo thí cập nhật danh sách sinh viên.'}
                                                </td>
                                            </tr>
                                        ) : (
                                            pagedStudents.map((st, idx) => (
                                                <tr key={st.id}>
                                                    <td style={{ textAlign: 'center', color: '#64748b', fontSize: 11.5 }}>
                                                        {(safeRosterPage - 1) * CLASS_PAGE_SIZE + idx + 1}
                                                    </td>
                                                    <td style={{ textAlign: 'left' }}>
                                                        <strong style={{ color: '#2563eb' }}>{st.student_code}</strong>
                                                    </td>
                                                    <td style={{ textAlign: 'left' }}>
                                                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{st.full_name}</span>
                                                        {(st.gender || st.dob) ? (
                                                            <span className="class-subtitle" style={{ fontSize: '11px', color: '#64748b', marginTop: 1 }}>
                                                                {[
                                                                    st.gender ? (['male', 'nam', 'm'].includes(String(st.gender).toLowerCase()) ? 'Nam' : ['female', 'nữ', 'nu', 'f'].includes(String(st.gender).toLowerCase()) ? 'Nữ' : 'Khác') : null,
                                                                    st.dob ? String(st.dob).slice(0, 10).split('-').reverse().join('/') : null,
                                                                ].filter(Boolean).join(' • ')}
                                                            </span>
                                                        ) : null}
                                                    </td>
                                                    <td style={{ textAlign: 'left', color: '#475569', fontSize: 12 }}>{st.email}</td>
                                                    <td style={{ textAlign: 'left' }}>{st.cohort_class || '—'}</td>
                                                    <td style={{ textAlign: 'center' }}>
                                                        {st.status === 'banned' ? (
                                                            <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                                                                <span
                                                                    className="class-status-badge"
                                                                    style={{
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: 4,
                                                                        background: '#fef2f2',
                                                                        color: '#dc2626',
                                                                        border: '1px solid #fecaca',
                                                                        fontWeight: 700,
                                                                    }}
                                                                    title={st.ban_reason ? `Cấm thi — Lý do: ${st.ban_reason}` : 'Cấm thi tại lớp học phần này'}
                                                                >
                                                                    <Ban size={11} /> Cấm thi
                                                                </span>
                                                                {st.ban_reason && (
                                                                    <small
                                                                        style={{
                                                                            maxWidth: 112,
                                                                            overflow: 'hidden',
                                                                            textOverflow: 'ellipsis',
                                                                            whiteSpace: 'nowrap',
                                                                            fontSize: 10,
                                                                            color: '#b91c1c',
                                                                        }}
                                                                        title={st.ban_reason}
                                                                    >
                                                                        {st.ban_reason}
                                                                    </small>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span
                                                                className={`class-status-badge ${st.status === 'enrolled' ? 'class-status-badge--active' : 'class-status-badge--completed'}`}
                                                                title={st.status === 'enrolled' ? 'Đang học / Hợp lệ dự thi' : 'Đã rút học phần tại lớp này'}
                                                            >
                                                                {st.status === 'enrolled' ? 'Đang học' : 'Rút HP'}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td style={{ textAlign: 'center' }}>
                                                        {st.is_linked ? (
                                                            st.must_change_password === false ? (
                                                                <span
                                                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#059669', fontSize: 11.5, fontWeight: 650 }}
                                                                    title="Sinh viên đã đổi mật khẩu cá nhân dùng chung toàn hệ thống (Không ghi đè mật khẩu gốc)"
                                                                >
                                                                    <CheckCircle2 size={13} /> Đã kích hoạt
                                                                </span>
                                                            ) : (
                                                                <span
                                                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#2563eb', fontSize: 11.5, fontWeight: 600 }}
                                                                    title="Sinh viên đang dùng mật khẩu khởi tạo, chưa đổi mật khẩu cá nhân"
                                                                >
                                                                    <KeyRound size={12} /> MK khởi tạo
                                                                </span>
                                                            )
                                                        ) : (
                                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#d97706', fontSize: 11.5 }}>
                                                                <Clock size={13} /> Chờ cấp tài khoản
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td style={{ textAlign: 'center' }}>
                                                        <div style={{ display: 'inline-flex', gap: 4, alignItems: 'center', justifyContent: 'center' }}>
                                                            <button
                                                                type="button"
                                                                className="class-btn-icon"
                                                                style={{
                                                                    width: 26,
                                                                    height: 26,
                                                                    color: st.is_linked && st.must_change_password === false ? '#4f46e5' : '#d97706',
                                                                }}
                                                                title={
                                                                    st.is_linked && st.must_change_password === false
                                                                        ? 'Cấp Mã cứu hộ phòng thi 1 lần (Bảo vệ mật khẩu cá nhân đã kích hoạt)'
                                                                        : 'Cấp lại mật khẩu khởi tạo / Cấp Mã cứu hộ phòng thi'
                                                                }
                                                                onClick={() => setResetPasswordModal({ isOpen: true, student: st })}
                                                            >
                                                                <KeyRound size={13} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="class-btn-icon"
                                                                disabled={st.status === 'withdrawn'}
                                                                style={{
                                                                    width: 26,
                                                                    height: 26,
                                                                    color: st.status === 'withdrawn'
                                                                        ? '#94a3b8'
                                                                        : st.status === 'banned'
                                                                            ? '#059669'
                                                                            : '#dc2626',
                                                                    opacity: st.status === 'withdrawn' ? 0.5 : 1,
                                                                    cursor: st.status === 'withdrawn' ? 'not-allowed' : 'pointer',
                                                                }}
                                                                title={
                                                                    st.status === 'withdrawn'
                                                                        ? 'Sinh viên đã rút học phần (không áp dụng cấm thi)'
                                                                        : st.status === 'banned'
                                                                            ? 'Gỡ lệnh cấm thi tại lớp này'
                                                                            : 'Cấm thi sinh viên tại lớp này'
                                                                }
                                                                onClick={() => setBanModalState({
                                                                    isOpen: true,
                                                                    student: st,
                                                                    reason: st.ban_reason || '',
                                                                    saving: false,
                                                                })}
                                                            >
                                                                {st.status === 'banned' ? <ShieldCheck size={13} /> : <Ban size={13} />}
                                                            </button>
                                                            {canManageRoster && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        className="class-btn-icon"
                                                                        style={{ width: 26, height: 26 }}
                                                                        title="Sửa thông tin"
                                                                        onClick={() => setManualStudentModal({ isOpen: true, student: st })}
                                                                    >
                                                                        <Edit2 size={13} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="class-btn-icon class-btn-icon--danger"
                                                                        style={{ width: 26, height: 26 }}
                                                                        title="Xóa sinh viên"
                                                                        onClick={() => handleDeleteStudent(st)}
                                                                    >
                                                                        <Trash2 size={13} />
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            {students.length > CLASS_PAGE_SIZE && (
                                <div className="teacher-report-pagination" style={{ marginTop: 10 }}>
                                    <span className="teacher-report-pagination__info">
                                        Hiển thị {(safeRosterPage - 1) * CLASS_PAGE_SIZE + 1}–{Math.min(safeRosterPage * CLASS_PAGE_SIZE, students.length)} / {students.length} sinh viên
                                    </span>
                                    <button
                                        type="button"
                                        disabled={safeRosterPage <= 1}
                                        onClick={() => setRosterPage((p) => Math.max(1, p - 1))}
                                        aria-label="Trang danh sách lớp trước"
                                    >
                                        <ChevronLeft size={14} />
                                    </button>
                                    <span className="is-active">{safeRosterPage} / {rosterTotalPages}</span>
                                    <button
                                        type="button"
                                        disabled={safeRosterPage >= rosterTotalPages}
                                        onClick={() => setRosterPage((p) => Math.min(rosterTotalPages, p + 1))}
                                        aria-label="Trang danh sách lớp sau"
                                    >
                                        <ChevronRight size={14} />
                                    </button>
                                </div>
                            )}
                        </>
                    )}

                    {/* TAB 2: BẢNG ĐIỂM & CHUẨN ĐẦU RA CLO */}
                    {activeTab === 'gradebook' && (
                        <>
                            {/* Gradebook Header Actions Bar */}
                            <div className="class-gradebook-headbar">
                                <h4 style={{ margin: 0, fontSize: 14.5, fontWeight: 750, color: '#0f172a' }}>
                                    Bảng điểm &amp; Chuẩn đầu ra lớp học phần
                                </h4>

                                <div className="class-gradebook-headbar__actions">
                                    <button
                                        type="button"
                                        className="class-btn class-btn--cancel"
                                        style={{ height: 32, padding: '0 10px', fontSize: 12 }}
                                        onClick={loadGradebookData}
                                        disabled={gradebookLoading}
                                        title="Làm mới dữ liệu"
                                    >
                                        <RefreshCw size={13} className={gradebookLoading ? 'spinning' : ''} />
                                        <span>Làm mới</span>
                                    </button>

                                    <button
                                        type="button"
                                        className="btn-export-excel"
                                        onClick={handleDownloadGradebook}
                                        disabled={downloadingGradebook || !gradebookData}
                                        title="Tải về file Excel bảng điểm & mức đạt CLO của lớp học phần"
                                    >
                                        {downloadingGradebook ? (
                                            <Loader2 size={14} className="spinning" />
                                        ) : (
                                            <FileSpreadsheet size={14} />
                                        )}
                                        <span>{downloadingGradebook ? 'Đang xuất...' : 'Xuất bảng điểm lớp (.xlsx)'}</span>
                                    </button>
                                </div>
                            </div>

                            {gradebookLoading && !gradebookData ? (
                                <div style={{ textAlign: 'center', padding: '48px 0', color: '#64748b' }}>
                                    <Loader2 size={24} className="spinning" style={{ display: 'inline', marginRight: 8, verticalAlign: -4 }} />
                                    Đang phân tích bảng điểm và tính toán mức độ đạt chuẩn CLO...
                                </div>
                            ) : !gradebookData ? (
                                <div style={{ textAlign: 'center', padding: '40px 0', color: '#64748b', fontSize: 13 }}>
                                    Chưa có dữ liệu bảng điểm cho lớp này.
                                </div>
                            ) : (
                                <>
                                    {/* 4 Compact KPI Summary Cards */}
                                    <div className="gradebook-summary-grid">
                                        <div className="gradebook-stat-card">
                                            <div className="gradebook-stat-card__title">
                                                <span>Sĩ số dự thi</span>
                                                <Users size={14} />
                                            </div>
                                            <div className="gradebook-stat-card__value">
                                                {gradeSummary.totalAssessed || 0} / {gradeSummary.totalEnrolled || 0}
                                            </div>
                                            <div className="gradebook-stat-card__subtitle">
                                                {gradeSummary.totalEnrolled > 0
                                                    ? `${Math.round(((gradeSummary.totalAssessed || 0) / gradeSummary.totalEnrolled) * 100)}% đã nộp bài`
                                                    : 'Chưa có sinh viên'}
                                            </div>
                                        </div>

                                        <div className="gradebook-stat-card">
                                            <div className="gradebook-stat-card__title">
                                                <span>Điểm TB trọng số</span>
                                                <TrendingUp size={14} />
                                            </div>
                                            <div className="gradebook-stat-card__value" style={{ color: '#2563eb' }}>
                                                {Number(gradeSummary.averageScore10 || 0).toFixed(1)}<small style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>/10</small>
                                            </div>
                                            <div className="gradebook-stat-card__subtitle">
                                                Đạt môn (≥ 4.0đ): <strong style={{ color: (gradeSummary.coursePassRate || 0) >= 50 ? '#059669' : '#dc2626' }}>{gradeSummary.coursePassRate || 0}%</strong>
                                            </div>
                                        </div>

                                        <div className="gradebook-stat-card">
                                            <div className="gradebook-stat-card__title">
                                                <span>CLO đạt mục tiêu</span>
                                                <Award size={14} />
                                            </div>
                                            <div
                                                className="gradebook-stat-card__value"
                                                style={{
                                                    color: assessedGradeClosCount === 0
                                                        ? '#64748b'
                                                        : metGradeClosCount === assessedGradeClosCount
                                                            ? '#059669'
                                                            : '#d97706',
                                                }}
                                            >
                                                {assessedGradeClosCount > 0 ? (
                                                    <>
                                                        {metGradeClosCount} / {assessedGradeClosCount}
                                                        <small style={{ fontSize: 12, color: '#64748b', fontWeight: 600, marginLeft: 5 }}>
                                                            CLO đã thi
                                                        </small>
                                                    </>
                                                ) : (
                                                    <>
                                                        Chưa đo
                                                        <small style={{ fontSize: 12, color: '#64748b', fontWeight: 600, marginLeft: 5 }}>
                                                            ({gradeClos.length} CLO)
                                                        </small>
                                                    </>
                                                )}
                                            </div>
                                            <div className="gradebook-stat-card__subtitle">
                                                {assessedGradeClosCount === 0
                                                    ? 'Chưa có bài thi nào đánh giá CLO'
                                                    : unassessedGradeClosCount > 0
                                                        ? `Còn ${unassessedGradeClosCount}/${gradeClos.length} CLO chưa có bài thi`
                                                        : `Đã thi đủ ${gradeClos.length}/${gradeClos.length} CLO (${gradeSummary.overallAttainmentRate || 0}% đạt)`}
                                            </div>
                                        </div>

                                        <div className="gradebook-stat-card">
                                            <div className="gradebook-stat-card__title">
                                                <span>Bài thi của lớp</span>
                                                <Info size={14} />
                                            </div>
                                            <div className="gradebook-stat-card__value" style={{ color: '#0f172a' }}>
                                                {gradeQuizzes.length}
                                            </div>
                                            <div className="gradebook-stat-card__subtitle">
                                                {gradeQuizzes.length > 0
                                                    ? `${activeGradeQuizzesCount}/${gradeQuizzes.length} bài đã có điểm`
                                                    : 'Chưa có bài thi nào'}
                                            </div>
                                        </div>
                                    </div>

                                    {/* CLO Attainment Cards Grid */}
                                    {gradeClos.length > 0 && (
                                        <div>
                                            <div className="gradebook-section-label-row">
                                                <span style={{ fontSize: 11, fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                    Chi tiết từng chuẩn đầu ra (Đã thi {assessedGradeClosCount}/{gradeClos.length} CLO)
                                                </span>
                                            </div>

                                            <div className="gradebook-clos-grid">
                                                {gradeClos.map((clo) => {
                                                    const unassessed = isClassCloUnassessed(clo);
                                                    const passRate = Number(clo.passRate || 0);
                                                    const target = Number(clo.target || 70);
                                                    const isMet = !unassessed && Boolean(clo.isMet);
                                                    const bloomKey = String(clo.bloomLevel || '').toLowerCase();
                                                    const bloomLabel = BLOOM_VI_LABELS[bloomKey] || clo.bloomLevel || '';

                                                    return (
                                                        <div key={clo.id} className={`gradebook-clo-card ${unassessed ? 'gradebook-clo-card--unassessed' : ''}`}>
                                                            <div className="gradebook-clo-card__header">
                                                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                                                                    <span className="gradebook-clo-code">{clo.code}</span>
                                                                    {bloomLabel && (
                                                                        <span className="gradebook-clo-bloom">{bloomLabel}</span>
                                                                    )}
                                                                </div>
                                                                <span className={`gradebook-clo-badge ${unassessed ? 'gradebook-clo-badge--unassessed' : (isMet ? 'gradebook-clo-badge--met' : 'gradebook-clo-badge--unmet')}`}>
                                                                    {unassessed ? 'Chưa đánh giá' : (isMet ? '✓ Đạt' : '✗ Chưa đạt')}
                                                                </span>
                                                            </div>

                                                            <div className="gradebook-clo-desc" title={clo.description}>
                                                                {clo.description || 'Chưa có mô tả chuẩn đầu ra.'}
                                                            </div>

                                                            <div
                                                                className="gradebook-clo-progress"
                                                                title={unassessed ? `Chưa có bài thi gắn ${clo.code} • Chỉ tiêu τ = ${target}%` : `Đạt: ${passRate}% / Chỉ tiêu τ = ${target}% (vạch đen)`}
                                                            >
                                                                {!unassessed && (
                                                                    <div
                                                                        className="gradebook-clo-progress__bar"
                                                                        style={{
                                                                            width: `${Math.min(100, passRate)}%`,
                                                                            background: isMet ? '#10b981' : '#ef4444',
                                                                        }}
                                                                    />
                                                                )}
                                                                <div
                                                                    className="gradebook-clo-target-mark"
                                                                    style={{ left: `${Math.min(99, target)}%`, opacity: unassessed ? 0.35 : 1 }}
                                                                    title={`Chỉ tiêu τ = ${target}%`}
                                                                />
                                                            </div>

                                                            <div className="gradebook-clo-footer">
                                                                {unassessed ? (
                                                                    <>
                                                                        <span style={{ color: '#94a3b8' }}>Chưa có bài thi đo lường</span>
                                                                        <span>Chỉ tiêu τ {target}%</span>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <span>Đạt: <strong style={{ color: isMet ? '#166534' : '#991b1b' }}>{passRate}%</strong> / τ {target}%</span>
                                                                        <span>TB: <strong>{Number(clo.averageAttainment || 0).toFixed(1)}%</strong></span>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {/* Filter & Search Bar + Compact Inline At-Risk Toggle */}
                                    <div className="class-detail-toolbar class-detail-toolbar--gradebook">
                                        <div className="class-detail-toolbar__filters">
                                            <label className="qbank-search class-detail-toolbar__search">
                                                <span className="sr-only">Tìm kiếm bảng điểm</span>
                                                <Search size={14} />
                                                <input
                                                    type="search"
                                                    placeholder="Tìm MSSV, họ tên, email..."
                                                    value={gradebookSearch}
                                                    onChange={(e) => { setGradebookSearch(e.target.value); setGradebookPage(1); }}
                                                />
                                            </label>

                                            <select
                                                className="class-select class-detail-toolbar__select"
                                                value={gradebookFilter}
                                                onChange={(e) => { setGradebookFilter(e.target.value); setGradebookPage(1); }}
                                            >
                                                <option value="all">Tất cả sinh viên</option>
                                                <option value="passed">Đạt chuẩn toàn bộ</option>
                                                <option value="in_progress">Đang đánh giá (Chưa đủ CLO)</option>
                                                <option value="at_risk">Cần hỗ trợ (Chưa đạt)</option>
                                                <option value="unassessed">Chưa làm bài thi</option>
                                                <option value="banned">Bị cấm thi</option>
                                            </select>

                                            {atRiskStudentsCount > 0 && (
                                                <button
                                                    type="button"
                                                    className={`class-at-risk-chip ${gradebookFilter === 'at_risk' ? 'is-active' : ''}`}
                                                    onClick={() => {
                                                        setGradebookFilter(gradebookFilter === 'at_risk' ? 'all' : 'at_risk');
                                                        setGradebookPage(1);
                                                    }}
                                                    title="Lọc nhanh sinh viên chưa đạt ngưỡng bài thi hoặc CLO cần hỗ trợ ôn tập"
                                                >
                                                    <AlertTriangle size={13} />
                                                    <span>{atRiskStudentsCount} SV cần hỗ trợ</span>
                                                </button>
                                            )}
                                            {unassessedStudentsCount > 0 && (
                                                <button
                                                    type="button"
                                                    className={`class-at-risk-chip ${gradebookFilter === 'unassessed' ? 'is-active' : ''}`}
                                                    style={gradebookFilter !== 'unassessed' ? { background: '#fffbeb', color: '#b45309', borderColor: '#fde68a' } : undefined}
                                                    onClick={() => {
                                                        setGradebookFilter(gradebookFilter === 'unassessed' ? 'all' : 'unassessed');
                                                        setGradebookPage(1);
                                                    }}
                                                    title="Lọc nhanh sinh viên chưa có lượt nộp bài nào trong lớp"
                                                >
                                                    <Clock size={13} />
                                                    <span>{unassessedStudentsCount} SV chưa thi</span>
                                                </button>
                                            )}
                                        </div>

                                        <div className="class-detail-toolbar__count">
                                            Hiển thị <strong>{filteredGradebookStudents.length}</strong> / {gradeSummary.totalEnrolled || 0} SV
                                        </div>
                                    </div>

                                    {/* Master Gradebook Table */}
                                    <div className="gradebook-table-wrapper">
                                        <table className="gradebook-table" aria-label="Bảng điểm khảo thí và chuẩn đầu ra">
                                            <thead>
                                                <tr>
                                                    <th style={{ width: 40 }}>STT</th>
                                                    <th style={{ width: 95, textAlign: 'left' }}>MSSV</th>
                                                    <th style={{ minWidth: 140, textAlign: 'left' }}>Họ và tên</th>
                                                    <th style={{ width: 75 }}>Lớp NC</th>
                                                    {gradeQuizzes.map((q) => (
                                                        <th key={q.id} style={{ minWidth: 95 }} title={`Bài thi: ${q.title} • Điểm TB: ${Number(q.averageScore10 || 0).toFixed(1)}/10 • Đạt: ${q.passRate || 0}%`}>
                                                            <div style={{ maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', margin: '0 auto' }}>
                                                                {q.title}
                                                            </div>
                                                            <div style={{ fontSize: 9.5, fontWeight: 500, color: '#64748b' }}>
                                                                Hệ 10 • {q.passRate || 0}% đạt
                                                            </div>
                                                        </th>
                                                    ))}
                                                    <th style={{ width: 82, color: '#1e40af' }} title="Điểm trung bình có trọng số theo thành phần đánh giá (Hệ 10)">
                                                        TB Trọng số<br /><small>(Hệ 10)</small>
                                                    </th>
                                                    {gradeClos.map((c) => (
                                                        <th key={c.id} style={{ minWidth: 65 }} title={`${c.code}: ${c.description}`}>
                                                            {c.code}
                                                            <div style={{ fontSize: 9.5, fontWeight: 500, color: '#64748b' }}>% Đạt</div>
                                                        </th>
                                                    ))}
                                                    <th style={{ width: 75, color: '#0f766e' }}>TB CLO<br /><small>(%)</small></th>
                                                    <th style={{ width: 105 }}>Đánh giá</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredGradebookStudents.length === 0 ? (
                                                    <tr>
                                                        <td
                                                            colSpan={7 + gradeQuizzes.length + gradeClos.length}
                                                            style={{ textAlign: 'center', padding: '24px 0', color: '#64748b' }}
                                                        >
                                                            Không có sinh viên nào phù hợp với bộ lọc hiện tại.
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    pagedGradebookStudents.map((st) => {
                                                        const isAtRisk = st.status === 'needs_remediation' || (st.isAssessed && st.finalGrade10 !== null && st.finalGrade10 < 4.0);

                                                        return (
                                                            <tr
                                                                key={st.enrollmentId || st.studentCode}
                                                                className={isAtRisk ? 'gradebook-row--at-risk' : ''}
                                                                onClick={() => setSelectedStudentDetail(st)}
                                                                style={{ cursor: 'pointer' }}
                                                                title="Nhấp để xem chi tiết điểm từng bài thi và mức đạt CLO của sinh viên"
                                                            >
                                                                <td style={{ textAlign: 'center', color: '#64748b', fontSize: 11.5 }}>
                                                                    {st.stt}
                                                                </td>
                                                                <td style={{ textAlign: 'left' }}>
                                                                    <strong style={{ color: '#2563eb' }}>{st.studentCode}</strong>
                                                                </td>
                                                                <td style={{ textAlign: 'left' }}>
                                                                    <span style={{ fontWeight: 600, color: '#0f172a' }}>{st.fullName}</span>
                                                                    <div style={{ fontSize: 11, color: '#64748b' }}>{st.email}</div>
                                                                </td>
                                                                <td style={{ textAlign: 'center', color: '#475569', fontSize: 11.5 }}>
                                                                    {st.cohortClass || '—'}
                                                                </td>

                                                                {/* Individual Quiz Scores ("Của bài nào ra bài đó") */}
                                                                {gradeQuizzes.map((q) => {
                                                                    const qScore = st.quizScores?.[q.id];
                                                                    const hasScore = Boolean(qScore && qScore.score10 !== null && qScore.score10 !== undefined);

                                                                    return (
                                                                        <td key={q.id} style={{ textAlign: 'center', fontWeight: hasScore ? 650 : 400 }}>
                                                                            {hasScore ? (
                                                                                <span style={{ color: qScore.isPassed ? '#0f172a' : '#dc2626' }}>
                                                                                    {Number(qScore.score10).toFixed(1)}
                                                                                </span>
                                                                            ) : (
                                                                                <span style={{ color: '#94a3b8' }}>—</span>
                                                                            )}
                                                                        </td>
                                                                    );
                                                                })}

                                                                {/* Average Quiz Score (Scale 10) */}
                                                                <td style={{ textAlign: 'center' }}>
                                                                    {st.isAssessed && st.finalGrade10 !== null ? (
                                                                        <strong style={{ color: st.finalGrade10 >= 4.0 ? '#1e40af' : '#ef4444', fontSize: 13 }}>
                                                                            {Number(st.finalGrade10).toFixed(1)}
                                                                        </strong>
                                                                    ) : (
                                                                        <span style={{ color: '#94a3b8' }}>—</span>
                                                                    )}
                                                                </td>

                                                                {/* Per-CLO Attainment */}
                                                                {gradeClos.map((c) => {
                                                                    const cloData = st.clos?.[c.code];
                                                                    const assessed = cloData && cloData.assessed;
                                                                    const isPassed = Boolean(cloData?.isPassed);

                                                                    return (
                                                                        <td
                                                                            key={c.id}
                                                                            style={{
                                                                                textAlign: 'center',
                                                                                fontWeight: assessed ? 600 : 400,
                                                                                color: assessed ? (isPassed ? '#166534' : '#b91c1c') : '#94a3b8',
                                                                            }}
                                                                        >
                                                                            {assessed ? (
                                                                                <span>{Number(cloData.percent || 0).toFixed(0)}%</span>
                                                                            ) : (
                                                                                '—'
                                                                            )}
                                                                        </td>
                                                                    );
                                                                })}

                                                                {/* Average CLO Attainment */}
                                                                <td style={{ textAlign: 'center', fontWeight: 700, color: st.isAssessed ? '#0f766e' : '#94a3b8' }}>
                                                                    {st.isAssessed ? `${Number(st.averageCloAttainment || 0).toFixed(0)}%` : '—'}
                                                                </td>

                                                                {/* Status */}
                                                                <td style={{ textAlign: 'center' }}>
                                                                    {st.isBanned || st.enrollmentStatus === 'banned' ? (
                                                                        <span
                                                                            style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 999, padding: '2px 8px', fontSize: 11, fontWeight: 700 }}
                                                                            title={st.banReason ? `Cấm thi — Lý do: ${st.banReason}` : 'Sinh viên bị cấm thi tại lớp này'}
                                                                        >
                                                                            <Ban size={11} /> Cấm thi
                                                                        </span>
                                                                    ) : !st.isAssessed || st.status === 'unassessed' ? (
                                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#64748b', fontSize: 11 }}>
                                                                            <Clock size={12} /> Chưa thi
                                                                        </span>
                                                                    ) : st.status === 'passed' ? (
                                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#059669', fontSize: 11, fontWeight: 700 }}>
                                                                            <CheckCircle2 size={12} /> Đạt chuẩn
                                                                        </span>
                                                                    ) : st.status === 'in_progress' ? (
                                                                        <span
                                                                            style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#2563eb', fontSize: 11, fontWeight: 700 }}
                                                                            title={`Đã đạt ${st.passedClosCount || 0}/${st.totalClosCount || gradeClos.length} CLO (còn ${(st.totalClosCount || gradeClos.length) - (st.assessedCloCount || 0)} CLO chưa có bài đánh giá)`}
                                                                        >
                                                                            <Clock size={12} /> Đạt {st.passedClosCount || 0}/{st.totalClosCount || gradeClos.length} CLO
                                                                        </span>
                                                                    ) : (
                                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#dc2626', fontSize: 11, fontWeight: 700 }}>
                                                                            <AlertTriangle size={12} /> Cần cải thiện
                                                                        </span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                    {filteredGradebookStudents.length > CLASS_PAGE_SIZE && (
                                        <div className="teacher-report-pagination" style={{ marginTop: 10 }}>
                                            <span className="teacher-report-pagination__info">
                                                Hiển thị {(safeGradebookPage - 1) * CLASS_PAGE_SIZE + 1}–{Math.min(safeGradebookPage * CLASS_PAGE_SIZE, filteredGradebookStudents.length)} / {filteredGradebookStudents.length} sinh viên
                                            </span>
                                            <button
                                                type="button"
                                                disabled={safeGradebookPage <= 1}
                                                onClick={() => setGradebookPage((p) => Math.max(1, p - 1))}
                                                aria-label="Trang bảng điểm lớp trước"
                                            >
                                                <ChevronLeft size={14} />
                                            </button>
                                            <span className="is-active">{safeGradebookPage} / {gradebookTotalPages}</span>
                                            <button
                                                type="button"
                                                disabled={safeGradebookPage >= gradebookTotalPages}
                                                onClick={() => setGradebookPage((p) => Math.min(gradebookTotalPages, p + 1))}
                                                aria-label="Trang bảng điểm lớp sau"
                                            >
                                                <ChevronRight size={14} />
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}
                        </>
                    )}
                </div>

                {/* Modal Footer */}
                <div className="class-modal-footer">
                    <button type="button" className="class-btn class-btn--primary" onClick={onClose}>
                        Đóng cửa sổ
                    </button>
                </div>
            </div>

            {/* Child Modal: Import Excel */}
            <RosterImportModal
                isOpen={isImportModalOpen}
                onClose={() => setIsImportModalOpen(false)}
                classData={classData}
                onSuccess={() => {
                    loadClassDetail();
                    if (activeTab === 'gradebook') loadGradebookData();
                    if (onClassUpdated) onClassUpdated();
                }}
            />

            {/* Child Modal: Manual Student Edit / Add */}
            <ManualStudentModal
                isOpen={manualStudentModal.isOpen}
                student={manualStudentModal.student}
                classId={classId}
                defaultCohortClass={classData?.class_code || ''}
                onClose={() => setManualStudentModal({ isOpen: false, student: null })}
                onSuccess={() => {
                    loadClassDetail();
                    if (activeTab === 'gradebook') loadGradebookData();
                    if (onClassUpdated) onClassUpdated();
                }}
            />

            {/* Child Modal: Reset Student Password */}
            <ResetStudentPasswordModal
                isOpen={resetPasswordModal.isOpen}
                student={resetPasswordModal.student}
                classId={classId}
                onClose={() => setResetPasswordModal({ isOpen: false, student: null })}
                onSuccess={() => {
                    loadClassDetail();
                    if (onClassUpdated) onClassUpdated();
                }}
            />

            <ConfirmModal
                isOpen={Boolean(deleteTargetStudent)}
                title="Xác nhận xóa sinh viên khỏi lớp"
                message={
                    deleteTargetStudent
                        ? `Bạn có chắc chắn muốn xóa sinh viên ${deleteTargetStudent.full_name} (${deleteTargetStudent.student_code}) khỏi danh sách lớp học phần này?`
                        : ''
                }
                confirmText="Xóa khỏi lớp"
                cancelText="Hủy bỏ"
                variant="danger"
                loading={deletingStudent}
                onConfirm={handleConfirmDeleteStudent}
                onClose={() => !deletingStudent && setDeleteTargetStudent(null)}
            />

            {/* Quick Ban / Unban Modal (Class-Scoped) */}
            {banModalState.isOpen && banModalState.student && (() => {
                const target = banModalState.student;
                const isCurrentlyBanned = target.status === 'banned';
                return (
                    <div
                        className="qform-overlay"
                        style={{ zIndex: 1250 }}
                        onClick={(e) => {
                            if (e.target === e.currentTarget && !banModalState.saving) {
                                setBanModalState({ isOpen: false, student: null, reason: '', saving: false });
                            }
                        }}
                    >
                        <div className="class-modal" style={{ width: 460, maxWidth: 'calc(100vw - 32px)' }} role="dialog" aria-modal="true">
                            <div className="class-modal-head">
                                <div className="class-modal-head__info">
                                    <div
                                        className="class-modal-head__icon"
                                        style={isCurrentlyBanned
                                            ? { background: '#ecfdf5', color: '#059669' }
                                            : { background: '#fef2f2', color: '#dc2626' }}
                                    >
                                        {isCurrentlyBanned ? <ShieldCheck size={18} /> : <Ban size={18} />}
                                    </div>
                                    <div>
                                        <h3 style={{ fontSize: 15 }}>
                                            {isCurrentlyBanned ? 'Gỡ lệnh cấm thi' : 'Cấm thi sinh viên tại lớp này'}
                                        </h3>
                                        <p>
                                            {target.full_name} — MSSV: <strong>{target.student_code}</strong>
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="class-modal-close-btn"
                                    disabled={banModalState.saving}
                                    onClick={() => setBanModalState({ isOpen: false, student: null, reason: '', saving: false })}
                                    aria-label="Đóng"
                                >
                                    <X size={17} />
                                </button>
                            </div>

                            <form onSubmit={handleConfirmToggleBan}>
                                <div className="class-modal-body" style={{ padding: '16px 20px', gap: 12 }}>
                                    {isCurrentlyBanned ? (
                                        <div style={{ padding: '11px 13px', borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 13, lineHeight: 1.5 }}>
                                            Sinh viên sẽ được khôi phục trạng thái <strong>Đang học</strong> tại lớp{' '}
                                            <strong>{classData?.class_code || 'học phần này'}</strong> và có thể tiếp tục tham gia các ca thi của lớp.
                                            {target.ban_reason && (
                                                <div style={{ marginTop: 6, fontSize: 12, color: '#047857' }}>
                                                    Lý do cấm thi trước đó: <em>{target.ban_reason}</em>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <>
                                            <div style={{ padding: '10px 12px', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 12.5, lineHeight: 1.5 }}>
                                                <strong>Phạm vi áp dụng độc lập theo lớp:</strong> Sinh viên sẽ bị chặn vào tất cả bài thi của lớp{' '}
                                                <strong>{classData?.class_code || 'học phần này'}</strong>. Các lớp học phần khác mà sinh viên đang theo học và điểm các bài đã nộp trước đó <strong>không bị ảnh hưởng</strong>.
                                            </div>
                                            <div className="class-field">
                                                <label htmlFor="quick-ban-reason">Lý do cấm thi (không bắt buộc)</label>
                                                <textarea
                                                    id="quick-ban-reason"
                                                    className="class-input"
                                                    rows={3}
                                                    maxLength={500}
                                                    style={{ height: 'auto', minHeight: 74, padding: '9px 12px', resize: 'vertical', lineHeight: 1.45 }}
                                                    placeholder="VD: Vắng quá 20% số buổi học, chưa hoàn thành bài tập bắt buộc..."
                                                    value={banModalState.reason}
                                                    onChange={(e) => setBanModalState((prev) => ({ ...prev, reason: e.target.value }))}
                                                    autoFocus
                                                />
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                                                    {[
                                                        'Vắng quá 20% số buổi học',
                                                        'Không đủ điều kiện điểm quá trình',
                                                        'Vi phạm quy chế thi',
                                                    ].map((preset) => (
                                                        <button
                                                            key={preset}
                                                            type="button"
                                                            onClick={() => setBanModalState((prev) => ({ ...prev, reason: preset }))}
                                                            style={{
                                                                padding: '3px 9px',
                                                                borderRadius: 999,
                                                                border: banModalState.reason === preset ? '1px solid #dc2626' : '1px solid #e2e8f0',
                                                                background: banModalState.reason === preset ? '#fef2f2' : '#f8fafc',
                                                                color: banModalState.reason === preset ? '#b91c1c' : '#475569',
                                                                fontSize: 11,
                                                                fontWeight: 600,
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            {preset}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </div>

                                <div className="class-modal-footer">
                                    <button
                                        type="button"
                                        className="class-btn class-btn--cancel"
                                        disabled={banModalState.saving}
                                        onClick={() => setBanModalState({ isOpen: false, student: null, reason: '', saving: false })}
                                    >
                                        Hủy bỏ
                                    </button>
                                    <button
                                        type="submit"
                                        className="class-btn class-btn--primary"
                                        disabled={banModalState.saving}
                                        style={isCurrentlyBanned
                                            ? { background: '#059669', borderColor: '#059669', color: '#ffffff' }
                                            : { background: '#dc2626', borderColor: '#dc2626', color: '#ffffff' }}
                                    >
                                        {banModalState.saving ? (
                                            <><Loader2 size={14} className="teacher-spin" /> Đang xử lý...</>
                                        ) : isCurrentlyBanned ? (
                                            <><ShieldCheck size={14} /> Xác nhận gỡ cấm thi</>
                                        ) : (
                                            <><Ban size={14} /> Xác nhận cấm thi</>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                );
            })()}

            {/* Student Detail Modal Popup */}
            {selectedStudentDetail && (
                <div
                    className="qform-overlay"
                    style={{ zIndex: 1200 }}
                    onClick={(e) => e.target === e.currentTarget && setSelectedStudentDetail(null)}
                >
                    <div className="class-modal" style={{ width: 560, maxWidth: 'calc(100vw - 32px)' }} role="dialog" aria-modal="true">
                        <div className="class-modal-head">
                            <div className="class-modal-head__info">
                                <div className="class-modal-head__icon">
                                    <Award size={18} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: 15 }}>
                                        {selectedStudentDetail.fullName}
                                    </h3>
                                    <p>
                                        MSSV: <strong>{selectedStudentDetail.studentCode}</strong> • Lớp NC: {selectedStudentDetail.cohortClass}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="class-modal-close-btn"
                                onClick={() => setSelectedStudentDetail(null)}
                            >
                                <X size={17} />
                            </button>
                        </div>

                        <div className="class-modal-body" style={{ padding: '16px 20px', gap: 14 }}>
                            {(selectedStudentDetail.isBanned || selectedStudentDetail.enrollmentStatus === 'banned') && (
                                <div style={{ padding: '10px 12px', borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 12.5, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                    <Ban size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                                    <div>
                                        <strong>Trạng thái học vụ tại lớp này: Cấm thi</strong>
                                        {selectedStudentDetail.banReason && (
                                            <div style={{ marginTop: 2 }}>Lý do: {selectedStudentDetail.banReason}</div>
                                        )}
                                    </div>
                                </div>
                            )}
                            {/* Summary Bar */}
                            <div className="class-student-detail-kpis">
                                <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                                    <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>TB Điểm bài thi</span>
                                    <div style={{ fontSize: 18, fontWeight: 750, color: '#2563eb', marginTop: 2 }}>
                                        {selectedStudentDetail.finalGrade10 !== null ? `${Number(selectedStudentDetail.finalGrade10).toFixed(1)} / 10` : '—'}
                                    </div>
                                </div>

                                <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                                    <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>TB Mức đạt CLO</span>
                                    <div style={{ fontSize: 18, fontWeight: 750, color: '#0f766e', marginTop: 2 }}>
                                        {selectedStudentDetail.isAssessed ? `${Number(selectedStudentDetail.averageCloAttainment || 0).toFixed(1)}%` : '—'}
                                    </div>
                                </div>

                                <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                                    <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Đánh giá chung</span>
                                    <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>
                                        {selectedStudentDetail.status === 'passed' ? (
                                            <span style={{ color: '#059669' }}>✓ ĐẠT CHUẨN</span>
                                        ) : selectedStudentDetail.status === 'in_progress' ? (
                                            <span style={{ color: '#2563eb' }}>
                                                ⏳ ĐANG ĐÁNH GIÁ ({selectedStudentDetail.passedClosCount || 0}/{selectedStudentDetail.totalClosCount || gradeClos.length} CLO)
                                            </span>
                                        ) : selectedStudentDetail.status === 'needs_remediation' ? (
                                            <span style={{ color: '#dc2626' }}>⚠ CẦN CẢI THIỆN</span>
                                        ) : (
                                            <span style={{ color: '#64748b' }}>Chưa thi</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {gradeQuizzes.length > 0 && (
                                <div>
                                    <h5 style={{ margin: '0 0 6px', fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                                        Điểm từng bài thi của sinh viên ({selectedStudentDetail.completedQuizzesCount || 0}/{gradeQuizzes.length} bài)
                                    </h5>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                        {gradeQuizzes.map((q) => {
                                            const qScore = selectedStudentDetail.quizScores?.[q.id];
                                            const hasScore = Boolean(qScore && qScore.score10 !== null && qScore.score10 !== undefined);
                                            return (
                                                <div
                                                    key={q.id}
                                                    style={{
                                                        padding: '7px 11px',
                                                        borderRadius: 8,
                                                        border: '1px solid #e2e8f0',
                                                        background: hasScore ? (qScore.isPassed ? '#f0fdf4' : '#fef2f2') : '#f8fafc',
                                                        fontSize: 12,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: 8,
                                                    }}
                                                >
                                                    <span style={{ fontWeight: 600, color: '#334155' }}>{q.title}:</span>
                                                    {hasScore ? (
                                                        <strong style={{ color: qScore.isPassed ? '#15803d' : '#b91c1c' }}>
                                                            {Number(qScore.score10).toFixed(1)} / 10 ({Number(qScore.percent || 0).toFixed(0)}%)
                                                        </strong>
                                                    ) : (
                                                        <span style={{ color: '#94a3b8' }}>Chưa nộp</span>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Per-CLO Table */}
                            <div>
                                <h5 style={{ margin: '0 0 8px', fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                                    Chi tiết chuẩn đầu ra cá nhân (CLO)
                                </h5>
                                <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
                                    <table className="class-table">
                                        <thead>
                                            <tr>
                                                <th style={{ width: 80, textAlign: 'left' }}>Mã CLO</th>
                                                <th style={{ textAlign: 'left' }}>Mô tả</th>
                                                <th style={{ width: 80, textAlign: 'center' }}>% Đạt</th>
                                                <th style={{ width: 100, textAlign: 'center' }}>Kết luận</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {gradeClos.map((c) => {
                                                const sClo = selectedStudentDetail.clos?.[c.code];
                                                const isPassed = Boolean(sClo?.isPassed);
                                                const assessed = Boolean(sClo?.assessed);

                                                return (
                                                    <tr key={c.id}>
                                                        <td><strong style={{ color: '#2563eb' }}>{c.code}</strong></td>
                                                        <td style={{ fontSize: 11.5, color: '#475569' }}>{c.description}</td>
                                                        <td style={{ textAlign: 'center', fontWeight: 700, color: assessed ? (isPassed ? '#166534' : '#b91c1c') : '#94a3b8' }}>
                                                            {assessed ? `${Number(sClo.percent || 0).toFixed(0)}%` : '—'}
                                                        </td>
                                                        <td style={{ textAlign: 'center' }}>
                                                            {assessed ? (
                                                                <span className={`gradebook-clo-badge ${isPassed ? 'gradebook-clo-badge--met' : 'gradebook-clo-badge--unmet'}`}>
                                                                    {isPassed ? 'Đạt' : 'Chưa đạt'}
                                                                </span>
                                                            ) : (
                                                                <span style={{ color: '#94a3b8', fontSize: 11 }}>Chưa thi</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        <div className="class-modal-footer">
                            <button
                                type="button"
                                className="class-btn class-btn--cancel"
                                onClick={() => setSelectedStudentDetail(null)}
                            >
                                Đóng
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
