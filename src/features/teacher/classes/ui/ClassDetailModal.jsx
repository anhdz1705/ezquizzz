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
    RefreshCw,
    UserX,
    Info,
    Check,
    KeyRound,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
    getClassById,
    getClassStudents,
    removeClassStudent,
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

    // Gradebook & OBE State
    const [gradebookData, setGradebookData] = useState(null);
    const [gradebookLoading, setGradebookLoading] = useState(false);
    const [gradebookSearch, setGradebookSearch] = useState('');
    const [gradebookFilter, setGradebookFilter] = useState('all'); // 'all', 'passed', 'at_risk', 'unassessed'
    const [downloadingGradebook, setDownloadingGradebook] = useState(false);
    const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);

    const loadClassDetail = useCallback(async () => {
        if (!classId) return;
        setLoading(true);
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
        }

        return list;
    }, [gradebookData, gradebookSearch, gradebookFilter]);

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
                        <span>Bảng điểm & Đạt chuẩn CLO</span>
                        {gradeSummary.overallAttainmentRate !== undefined && (
                            <span
                                className="class-modal-tab-badge"
                                style={{
                                    color: gradeSummary.overallAttainmentRate >= 70 ? '#059669' : '#d97706',
                                    background: gradeSummary.overallAttainmentRate >= 70 ? '#ecfdf5' : '#fffbeb',
                                }}
                            >
                                {gradeSummary.overallAttainmentRate}% CLO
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
                                        <option value="dropped">Rút học phần</option>
                                        <option value="exempted">Miễn học</option>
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
                                            <th style={{ width: '100px', textAlign: 'center' }}>Trạng thái</th>
                                            <th style={{ width: '120px', textAlign: 'center' }}>Tài khoản thi</th>
                                            <th style={{ width: '80px', textAlign: 'center' }}>Thao tác</th>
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
                                            students.map((st, idx) => (
                                                <tr key={st.id}>
                                                    <td style={{ textAlign: 'center', color: '#64748b', fontSize: 11.5 }}>{idx + 1}</td>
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
                                                        <span className={`class-status-badge ${st.status === 'enrolled' ? 'class-status-badge--active' : 'class-status-badge--completed'}`}>
                                                            {st.status === 'enrolled' ? 'Đang học' : (st.status === 'dropped' ? 'Rút HP' : 'Miễn')}
                                                        </span>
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
                        </>
                    )}

                    {/* TAB 2: BẢNG ĐIỂM & ĐẠT CHUẨN CLO (OBE) */}
                    {activeTab === 'gradebook' && (
                        <>
                            {/* Gradebook Header Actions Bar */}
                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
                                <div>
                                    <h4 style={{ margin: 0, fontSize: 14.5, fontWeight: 750, color: '#0f172a' }}>
                                        Bảng Điểm Khảo Thí & Chuẩn Đầu Ra (OBE)
                                    </h4>
                                    <p style={{ margin: '1px 0 0', fontSize: 11.5, color: '#64748b' }}>
                                        Đo lường năng lực và mức độ đạt chuẩn đầu ra thực tế từ các bài kiểm tra trực tuyến đã nộp.
                                    </p>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
                                        title="Tải về file Excel bảng điểm khảo thí theo mẫu chuẩn đại học"
                                    >
                                        {downloadingGradebook ? (
                                            <Loader2 size={14} className="spinning" />
                                        ) : (
                                            <FileSpreadsheet size={14} />
                                        )}
                                        <span>{downloadingGradebook ? 'Đang xuất Excel...' : 'Xuất Bảng điểm & CLO Lớp (.xlsx)'}</span>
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
                                    {/* 4 KPI Summary Cards */}
                                    <div className="gradebook-summary-grid">
                                        <div className="gradebook-stat-card">
                                            <div className="gradebook-stat-card__title">
                                                <span>Sĩ số & Dự thi</span>
                                                <Users size={14} />
                                            </div>
                                            <div className="gradebook-stat-card__value">
                                                {gradeSummary.totalAssessed || 0} / {gradeSummary.totalEnrolled || 0}
                                            </div>
                                            <div className="gradebook-stat-card__subtitle">
                                                {gradeSummary.totalEnrolled > 0
                                                    ? `${Math.round(((gradeSummary.totalAssessed || 0) / gradeSummary.totalEnrolled) * 100)}% sinh viên đã nộp bài`
                                                    : 'Chưa có sinh viên'}
                                            </div>
                                        </div>

                                        <div className="gradebook-stat-card">
                                            <div className="gradebook-stat-card__title">
                                                <span>Điểm TB Bài Thi Lớp</span>
                                                <TrendingUp size={14} />
                                            </div>
                                            <div className="gradebook-stat-card__value" style={{ color: '#2563eb' }}>
                                                {Number(gradeSummary.averageScore10 || 0).toFixed(1)}
                                            </div>
                                            <div className="gradebook-stat-card__subtitle">
                                                Tỷ lệ đạt (≥ 4.0đ): <strong style={{ color: '#059669' }}>{gradeSummary.coursePassRate || 0}%</strong>
                                            </div>
                                        </div>

                                        <div className="gradebook-stat-card">
                                            <div className="gradebook-stat-card__title">
                                                <span>Tỷ lệ Đạt Chuẩn CLO</span>
                                                <Award size={14} />
                                            </div>
                                            <div
                                                className="gradebook-stat-card__value"
                                                style={{ color: (gradeSummary.overallAttainmentRate || 0) >= 70 ? '#059669' : '#d97706' }}
                                            >
                                                {gradeSummary.metClosCount || 0} / {gradeSummary.totalClos || gradeClos.length}
                                            </div>
                                            <div className="gradebook-stat-card__subtitle">
                                                {(gradeSummary.overallAttainmentRate || 0)}% CLO đạt chỉ tiêu lớp (τ)
                                            </div>
                                        </div>

                                        <div className="gradebook-stat-card">
                                            <div className="gradebook-stat-card__title">
                                                <span>Bài Thi Thuộc Lớp HP</span>
                                                <Info size={14} />
                                            </div>
                                            <div className="gradebook-stat-card__value" style={{ color: '#0f172a' }}>
                                                {gradeQuizzes.length}
                                            </div>
                                            <div className="gradebook-stat-card__subtitle" style={{ marginTop: 2 }}>
                                                {gradeQuizzes.length > 0
                                                    ? `Đã có ${gradeQuizzes.filter((q) => (q.attemptCount || 0) > 0).length}/${gradeQuizzes.length} bài ghi nhận điểm`
                                                    : 'Chưa có bài thi nào'}
                                            </div>
                                        </div>
                                    </div>

                                    {/* CLO Attainment Cards Grid */}
                                    {gradeClos.length > 0 && (
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                                <span style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                                    Mức độ đạt từng Chuẩn đầu ra (CLO)
                                                </span>
                                                <span style={{ fontSize: 11, color: '#64748b' }}>
                                                    Vạch đen biểu thị chỉ tiêu cần đạt (τ)
                                                </span>
                                            </div>

                                            <div className="gradebook-clos-grid">
                                                {gradeClos.map((clo) => {
                                                    const passRate = Number(clo.passRate || 0);
                                                    const target = Number(clo.target || 70);
                                                    const isMet = Boolean(clo.isMet);

                                                    return (
                                                        <div key={clo.id} className="gradebook-clo-card">
                                                            <div className="gradebook-clo-card__header">
                                                                <span className="gradebook-clo-code">{clo.code}</span>
                                                                <span className="gradebook-clo-bloom">{clo.bloomLevel || 'Bloom'}</span>
                                                                <span className={`gradebook-clo-badge ${isMet ? 'gradebook-clo-badge--met' : 'gradebook-clo-badge--unmet'}`}>
                                                                    {isMet ? '✓ ĐẠT' : '✗ CHƯA ĐẠT'}
                                                                </span>
                                                            </div>

                                                            <div className="gradebook-clo-desc" title={clo.description}>
                                                                {clo.description || 'Chưa có mô tả chuẩn đầu ra.'}
                                                            </div>

                                                            <div className="gradebook-clo-progress" title={`Đạt: ${passRate}% / Chỉ tiêu: ${target}%`}>
                                                                <div
                                                                    className="gradebook-clo-progress__bar"
                                                                    style={{
                                                                        width: `${Math.min(100, passRate)}%`,
                                                                        background: isMet ? '#10b981' : '#ef4444',
                                                                    }}
                                                                />
                                                                <div
                                                                    className="gradebook-clo-target-mark"
                                                                    style={{ left: `${Math.min(99, target)}%` }}
                                                                    title={`Chỉ tiêu τ = ${target}%`}
                                                                />
                                                            </div>

                                                            <div className="gradebook-clo-footer">
                                                                <span>Đạt: <strong style={{ color: isMet ? '#166534' : '#991b1b' }}>{passRate}%</strong> / τ {target}%</span>
                                                                <span>Điểm TB: <strong>{Number(clo.averageAttainment || 0).toFixed(1)}%</strong></span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {/* At-risk Remediation Alert */}
                                    {gradebookData.atRiskStudents && gradebookData.atRiskStudents.length > 0 && (
                                        <div className="class-gradebook-alert">
                                            <div className="class-gradebook-alert__copy">
                                                <AlertTriangle size={15} style={{ color: '#d97706', flexShrink: 0, marginTop: 1 }} />
                                                <span>
                                                    <strong>Cảnh báo học vụ:</strong> Có <strong>{gradebookData.atRiskStudents.length} sinh viên</strong> chưa đạt ngưỡng Chuẩn đầu ra (CLO) hoặc bài thi cần hỗ trợ ôn tập.
                                                </span>
                                            </div>

                                            <button
                                                type="button"
                                                className="class-btn class-gradebook-alert__btn"
                                                onClick={() => setGradebookFilter('at_risk')}
                                            >
                                                Lọc sinh viên yếu
                                            </button>
                                        </div>
                                    )}

                                    {/* Filter & Search Bar */}
                                    <div className="class-detail-toolbar class-detail-toolbar--gradebook">
                                        <div className="class-detail-toolbar__filters">
                                            <label className="qbank-search class-detail-toolbar__search">
                                                <span className="sr-only">Tìm kiếm bảng điểm</span>
                                                <Search size={14} />
                                                <input
                                                    type="search"
                                                    placeholder="Tìm MSSV, họ tên, email..."
                                                    value={gradebookSearch}
                                                    onChange={(e) => setGradebookSearch(e.target.value)}
                                                />
                                            </label>

                                            <select
                                                className="class-select class-detail-toolbar__select"
                                                value={gradebookFilter}
                                                onChange={(e) => setGradebookFilter(e.target.value)}
                                            >
                                                <option value="all">Tất cả sinh viên</option>
                                                <option value="passed">Đạt chuẩn toàn bộ</option>
                                                <option value="in_progress">Đang đánh giá (Chưa đủ CLO)</option>
                                                <option value="at_risk">Cần hỗ trợ (Chưa đạt CLO)</option>
                                                <option value="unassessed">Chưa làm bài thi</option>
                                            </select>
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
                                                    <th style={{ width: 75, color: '#1e40af' }}>TB Bài thi<br /><small>(Hệ 10)</small></th>
                                                    {gradeClos.map((c) => (
                                                        <th key={c.id} style={{ minWidth: 65 }} title={`${c.code}: ${c.description}`}>
                                                            {c.code}
                                                            <div style={{ fontSize: 9.5, fontWeight: 500, color: '#64748b' }}>% Đạt</div>
                                                        </th>
                                                    ))}
                                                    <th style={{ width: 75, color: '#0f766e' }}>TB CLO<br /><small>(%)</small></th>
                                                    <th style={{ width: 95 }}>Kết luận OBE</th>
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
                                                    filteredGradebookStudents.map((st) => {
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
                                                                    {!st.isAssessed || st.status === 'unassessed' ? (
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
                            {/* Summary Bar */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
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
                                    <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Kết luận OBE</span>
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
