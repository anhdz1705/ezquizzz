import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
    AlertTriangle, Archive, CalendarPlus, ClipboardList, Clock3, Copy,
    Edit3, GraduationCap, Link2, Loader2, Plus, School, Search, Share2, ShieldCheck, Trash2, SlidersHorizontal
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import TeacherQuizWizard from '@/features/teacher/quiz-builder/ui/TeacherQuizWizard';
import ShareQuizModal from './ShareQuizModal';
import ScheduleCommonQuizModal from './ScheduleCommonQuizModal';
import ConfirmModal from '@/shared/ui/ConfirmModal';

/* ════════════════ helpers ════════════════ */
const STATUS_OPTIONS = [
    { value: '', label: 'Tất cả' },
    { value: 'published', label: 'Đang mở' },
    { value: 'draft', label: 'Nháp' },
    { value: 'archived', label: 'Đã đóng' },
];

const statusLabel = (s) =>
    s === 'published' ? 'Đang mở' : s === 'draft' ? 'Nháp' : 'Đã đóng';

const isQuizExpired = (quiz) => {
    if (!quiz?.close_at) return false;
    return new Date(quiz.close_at).getTime() <= Date.now();
};

const getEffectiveQuizStatus = (quiz) => {
    if (!quiz) return 'draft';
    if (quiz.status === 'archived') return 'archived';
    if (quiz.status === 'draft') return 'draft';
    if (quiz.status === 'published' && isQuizExpired(quiz)) {
        return 'archived';
    }
    return quiz.status;
};

const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(
        () => toast.success('Đã sao chép!'),
        () => toast.error('Không thể sao chép.'),
    );
};

const generateQuizCode = (quiz) => {
    if (quiz.join_code) return quiz.join_code;
    const id = quiz.id;
    const raw = typeof id === 'number' ? id.toString(36) : String(id).slice(0, 6);
    return raw.toUpperCase().padStart(4, '0');
};

/* ════════════════ QUIZ PANEL ════════════════ */
export default function QuizPanel({ initialQuizId = '', initialAction = '', onInitialActionHandled }) {
    const [quizzes, setQuizzes] = useState([]);
    const [categories, setCategories] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    /* ── Toolbar filters ── */
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterCategory, setFilterCategory] = useState('');
    const [filterScope, setFilterScope] = useState('all');

    /* ── Modals state ── */
    const [showForm, setShowForm] = useState(false);
    const [editData, setEditData] = useState(null);
    const [wizardStep, setWizardStep] = useState(0);
    const [shareQuiz, setShareQuiz] = useState(null);
    const [scheduleTargetQuiz, setScheduleTargetQuiz] = useState(null);
    const [deleteTargetQuiz, setDeleteTargetQuiz] = useState(null);
    const [deletingQuiz, setDeletingQuiz] = useState(false);
    const handledInitialActionRef = useRef('');

    /* ── Data loading ── */
    const loadData = useCallback(async (page = 1) => {
        setLoading(true);
        setError('');
        try {
            const [catRes, quizRes] = await Promise.all([
                api.getCategories(),
                api.getQuizzes({ page, limit: pagination.limit }),
            ]);
            setCategories(catRes.data || []);
            setQuizzes(quizRes.data || []);
            setPagination(quizRes.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        } catch (e) {
            setError(e.message);
            toast.error(e.message);
        } finally {
            setLoading(false);
        }
    }, [pagination.limit]);

    useEffect(() => { loadData(1); }, []); // eslint-disable-line

    useEffect(() => {
        if (loading || initialAction !== 'edit' || !initialQuizId) return;
        const actionKey = `${initialAction}:${initialQuizId}`;
        if (handledInitialActionRef.current === actionKey) return;
        handledInitialActionRef.current = actionKey;

        const openQuiz = (quiz) => {
            setEditData(quiz);
            setWizardStep(0);
            setShowForm(true);
            onInitialActionHandled?.();
        };
        const quizFromList = quizzes.find((quiz) => String(quiz.id) === String(initialQuizId));
        if (quizFromList) {
            openQuiz(quizFromList);
            return;
        }

        api.getQuiz(initialQuizId)
            .then((response) => openQuiz(response.data || response))
            .catch((error) => {
                toast.error(error.message || 'Không thể mở bài thi cần chỉnh sửa.');
                onInitialActionHandled?.();
            });
    }, [initialAction, initialQuizId, loading, onInitialActionHandled, quizzes]);

    /* ── Delete / archive ── */
    const handleDelete = (quiz) => {
        setDeleteTargetQuiz(quiz);
    };

    const handleConfirmDeleteQuiz = async () => {
        if (!deleteTargetQuiz) return;
        const hasAttempts = Number(deleteTargetQuiz.attemptCount || 0) > 0;
        setDeletingQuiz(true);
        try {
            if (hasAttempts) {
                await api.updateQuiz(deleteTargetQuiz.id, { status: 'archived' });
                toast.success('Đã lưu trữ bài thi và giữ nguyên lịch sử làm bài.');
            } else {
                await api.deleteQuiz(deleteTargetQuiz.id);
                toast.success('Đã xóa bài thi thành công.');
            }
            setDeleteTargetQuiz(null);
            loadData(pagination.page);
        } catch (e) {
            toast.error(e.message || 'Lỗi thao tác với bài thi.');
        } finally {
            setDeletingQuiz(false);
        }
    };

    /* ── Client-side filtering ── */
    const filteredQuizzes = useMemo(() => {
        let list = quizzes;
        if (searchTerm.trim()) {
            const q = searchTerm.toLowerCase();
            list = list.filter((quiz) =>
                quiz.title?.toLowerCase().includes(q) ||
                generateQuizCode(quiz).toLowerCase().includes(q),
            );
        }
        if (filterStatus) {
            list = list.filter((quiz) => getEffectiveQuizStatus(quiz) === filterStatus);
        }
        if (filterCategory) {
            list = list.filter((quiz) => String(quiz.category_id) === filterCategory);
        }
        if (filterScope === 'common') {
            list = list.filter((quiz) => quiz.scope === 'common');
        } else if (filterScope === 'class') {
            list = list.filter((quiz) => quiz.scope !== 'common');
        }
        return list;
    }, [quizzes, searchTerm, filterStatus, filterCategory, filterScope]);

    /* ════════════════ RENDER ════════════════ */
    return (
        <>
            <div className="qm-panel teacher-question-bank">
            {/* ── Section heading ── */}
            <div className="teacher-heading teacher-heading--question-bank">
                <div className="teacher-heading-text teacher-heading-text--portal-page">
                    <h2>Quản lý bài thi</h2>
                    <p>Tạo và quản lý bài kiểm tra, thiết lập thời gian cho các lớp học của bạn.</p>
                </div>
                <div className="teacher-question-actions">
                    <button
                        type="button"
                        className="teacher-btn-primary"
                        onClick={() => { setEditData(null); setWizardStep(0); setShowForm(true); }}
                        id="quiz-create-btn"
                    >
                        <Plus size={17} />
                        Tạo bài thi mới
                    </button>
                </div>
            </div>

            {/* ── Toolbar ── */}
            <header className="qbank-toolbar qbank-toolbar--inline">
                <div className="qbank-toolbar__intro">
                    <span className="qbank-toolbar__icon" aria-hidden="true"><SlidersHorizontal size={17} /></span>
                    <div className="qbank-toolbar__title-wrap">
                        <strong>Danh sách bài thi</strong>
                        <span className="qbank-count-pill">{pagination.total} kết quả</span>
                    </div>
                </div>
                <div className="qbank-toolbar__controls">
                    <label className="qbank-search" style={{ width: '260px' }}>
                        <span className="sr-only">Tìm kiếm</span>
                        <Search size={16} aria-hidden="true" />
                        <input
                            type="search"
                            placeholder="Tìm kiếm bài thi..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            id="quiz-search-input"
                            aria-label="Tìm kiếm"
                        />
                    </label>

                    <label className="qbank-filter-field" style={{ minWidth: '150px' }}>
                        <select
                            className="qbank-select"
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            id="quiz-filter-status"
                            aria-label="Trạng thái"
                        >
                            {STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </label>

                    <label className="qbank-filter-field" style={{ minWidth: '170px' }}>
                        <select
                            className="qbank-select"
                            value={filterScope}
                            onChange={(e) => setFilterScope(e.target.value)}
                            id="quiz-filter-scope"
                            aria-label="Phạm vi bài thi"
                        >
                            <option value="all">Tất cả phạm vi</option>
                            <option value="common">⭐ Đề thi chung của môn</option>
                            <option value="class">Đề thi lớp học phần</option>
                        </select>
                    </label>

                    <label className="qbank-filter-field" style={{ minWidth: '160px' }}>
                        <select
                            className="qbank-select"
                            value={filterCategory}
                            onChange={(e) => setFilterCategory(e.target.value)}
                            id="quiz-filter-category"
                            aria-label="Danh mục"
                        >
                            <option value="">Tất cả danh mục</option>
                            {categories.map((cat) => (
                                <option key={cat.id} value={String(cat.id)}>{cat.name}</option>
                            ))}
                        </select>
                    </label>
                </div>
            </header>

            {/* ── Data Table ── */}
            <div className="qm-table-wrap">
                <table className="qm-table">
                    <thead>
                        <tr>
                            <th>Tên bài thi</th>
                            <th style={{ textAlign: 'center' }}>Trạng thái</th>
                            <th style={{ textAlign: 'center' }}>Thời gian</th>
                            <th style={{ textAlign: 'center' }}>Câu hỏi</th>
                            <th style={{ textAlign: 'center' }}>Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="5"><TeacherState icon={Loader2} title="Đang tải bài thi..." spinning /></td></tr>
                        ) : error ? (
                            <tr><td colSpan="5"><TeacherState icon={AlertTriangle} title="Không tải được danh sách bài thi" description={error} tone="danger" /></td></tr>
                        ) : filteredQuizzes.length === 0 ? (
                            <tr><td colSpan="5"><TeacherState icon={ClipboardList} title="Chưa có bài thi nào" description="Tạo bài thi mới bằng wizard để bắt đầu." /></td></tr>
                        ) : (
                            filteredQuizzes.map((q) => {
                                const isPublicPractice = q.quiz_type === 'practice' && q.access_type === 'public';
                                const isCodeQuiz = q.access_type === 'code';
                                const communityStatus = q.community_status || 'none';
                                const quizCode = generateQuizCode(q);

                                return (
                                    <tr key={q.id}>
                                        {/* ── Tên bài thi ── */}
                                        <td className="qm-cell-name">
                                            <div className="qm-cell-name__title">{q.title}</div>
                                            <div className="qm-cell-name__id">
                                                <span>ID: {quizCode}</span>
                                                <button
                                                    className="qm-copy-id-btn"
                                                    onClick={() => copyToClipboard(quizCode)}
                                                    title="Sao chép mã"
                                                >
                                                    <Copy size={10} />
                                                </button>
                                            </div>
                                            <div className="qm-cell-name__tags">
                                                <span className="qm-cell-name__category-tag">
                                                    {q.categoryName || 'Chưa phân loại'}
                                                </span>
                                                {q.scope === 'common' && (
                                                    <span className="teacher-quiz-chip" style={{ background: '#ede9fe', color: '#6d28d9', borderColor: '#ddd6fe', fontWeight: 650 }}>
                                                        ⭐ Đề chung của môn
                                                    </span>
                                                )}
                                                {q.parent_quiz_id && (
                                                    <span className="teacher-quiz-chip" style={{ background: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0' }}>
                                                        Lớp thi từ đề chung
                                                    </span>
                                                )}
                                                {q.scope === 'common' && (
                                                    <span className="teacher-quiz-chip" style={{ background: '#f8fafc', color: '#475569', borderColor: '#e2e8f0', fontSize: '11px' }}>
                                                        {Number(q.scheduled_classes_count || 0) > 0
                                                            ? `${q.scheduled_classes_count} lớp đã xếp lịch`
                                                            : 'Chưa xếp lịch'}
                                                    </span>
                                                )}
                                                {q.courseCode && (
                                                    <span className="teacher-quiz-chip is-course" title={`Học phần: ${q.courseName || q.courseCode}`}>
                                                        <GraduationCap size={10} /> {q.courseCode}
                                                    </span>
                                                )}
                                                {q.classCode && (
                                                    <span className="teacher-quiz-chip is-academic" title={`Lớp: ${q.className || q.classCode}`}>
                                                        <School size={10} /> {q.classCode}
                                                    </span>
                                                )}
                                                {q.assessmentComponentName ? (
                                                    <span className="teacher-quiz-chip is-exam-type" title={`Thành phần đánh giá: ${q.assessmentComponentName}`}>
                                                        {q.assessmentComponentName}
                                                    </span>
                                                ) : q.exam_type && q.exam_type !== 'quiz' ? (
                                                    <span className="teacher-quiz-chip is-exam-type">
                                                        {q.exam_type === 'midterm' ? 'Giữa kỳ' : q.exam_type === 'final' ? 'Cuối kỳ' : 'Ôn tập'}
                                                    </span>
                                                ) : null}
                                                {q.is_strict_roster && q.class_id && (
                                                    <span className="teacher-quiz-chip is-strict" title="Kiểm soát danh sách lớp nghiêm ngặt">
                                                        <ShieldCheck size={10} /> Roster
                                                    </span>
                                                )}
                                                {communityStatus === 'pending' ? (
                                                    <span className="teacher-quiz-chip is-pending">Đang chờ duyệt</span>
                                                ) : communityStatus === 'rejected' ? (
                                                    <span className="teacher-quiz-chip is-rejected">Cần chỉnh sửa</span>
                                                ) : isPublicPractice ? (
                                                    <span className="teacher-quiz-chip is-practice">Ôn tập công khai</span>
                                                ) : isCodeQuiz ? (
                                                    <span className="teacher-quiz-chip is-code">Thi bằng mã</span>
                                                ) : q.quiz_type === 'practice' ? (
                                                    <span className="teacher-quiz-chip is-private">Ôn tập riêng tư</span>
                                                ) : (
                                                    <span className="teacher-quiz-chip is-private">Bài kiểm tra</span>
                                                )}
                                                {q.join_code && (
                                                    <span className={`teacher-join-chip ${q.join_enabled ? 'is-on' : 'is-off'}`}>
                                                        {q.join_enabled ? 'Mã bật' : 'Mã tắt'} · {q.join_code}
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        {/* ── Trạng thái ── */}
                                        <td className="qm-cell-status">
                                            {(() => {
                                                const effectiveStatus = getEffectiveQuizStatus(q);
                                                const expired = isQuizExpired(q);
                                                return (
                                                    <>
                                                        <span className={`qm-badge qm-badge--${effectiveStatus}`}>
                                                            {statusLabel(effectiveStatus)}
                                                        </span>
                                                        {expired && q.status === 'published' ? (
                                                            <small style={{ color: '#dc2626', fontWeight: 600 }}>Hết hạn làm bài</small>
                                                        ) : (
                                                            <small>{Number(q.attempts || 0)} lượt nộp</small>
                                                        )}
                                                    </>
                                                );
                                            })()}
                                        </td>

                                        {/* ── Thời gian ── */}
                                        <td className="qm-cell-info">
                                            <span><Clock3 size={14} /> {q.duration || 0} phút</span>
                                        </td>

                                        {/* ── Câu hỏi ── */}
                                        <td className="qm-cell-count">
                                            <span><ClipboardList size={15} /> {q.question_count || 0}</span>
                                            <small>câu hỏi</small>
                                        </td>

                                        {/* ── Thao tác (Icon Buttons) ── */}
                                        <td className="qm-col-actions">
                                            <div className="qm-actions">
                                                {q.scope === 'common' && (
                                                    <button
                                                        className="qm-icon-btn"
                                                        style={{ color: '#6d28d9', background: '#f5f3ff', borderColor: '#ddd6fe' }}
                                                        onClick={() => setScheduleTargetQuiz(q)}
                                                        title="Lên lịch thi cho Lớp học phần"
                                                    >
                                                        <CalendarPlus size={14} />
                                                    </button>
                                                )}
                                                <button
                                                    className="qm-icon-btn qm-icon-btn--link"
                                                    onClick={() => setShareQuiz(q)}
                                                    title="Chia sẻ / Mã tham gia"
                                                >
                                                    <Link2 size={14} />
                                                </button>
                                                <button
                                                    className="qm-icon-btn qm-icon-btn--edit"
                                                    onClick={() => { setEditData(q); setWizardStep(0); setShowForm(true); }}
                                                    title="Chỉnh sửa"
                                                >
                                                    <Edit3 size={14} />
                                                </button>
                                                <button
                                                    className="qm-icon-btn qm-icon-btn--danger"
                                                    onClick={() => handleDelete(q)}
                                                    title={Number(q.attemptCount || 0) > 0 ? 'Lưu trữ' : 'Xóa'}
                                                >
                                                    {Number(q.attemptCount || 0) > 0 ? <Archive size={14} /> : <Trash2 size={14} />}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>

                {/* ── Pagination ── */}
                <div className="qm-pagination">
                    <span>Đang hiển thị {filteredQuizzes.length} / {pagination.total} bài thi</span>
                    <div>
                        <button disabled={pagination.page <= 1} onClick={() => loadData(pagination.page - 1)}>Trước</button>
                        <span className="qm-pagination__current">{pagination.page} / {pagination.totalPages}</span>
                        <button disabled={pagination.page >= pagination.totalPages} onClick={() => loadData(pagination.page + 1)}>Sau</button>
                    </div>
                </div>
            </div>
            </div>

            {/* ── Modals ── */}
            {showForm && (
                <TeacherQuizWizard
                    editData={editData}
                    categories={categories}
                    initialStep={wizardStep}
                    onClose={() => setShowForm(false)}
                    onSaved={() => { setShowForm(false); setEditData(null); loadData(pagination.page); }}
                />
            )}

            {shareQuiz && (
                <ShareQuizModal
                    quiz={shareQuiz}
                    onClose={() => setShareQuiz(null)}
                    onChanged={() => loadData(pagination.page)}
                />
            )}

            {scheduleTargetQuiz && (
                <ScheduleCommonQuizModal
                    quiz={scheduleTargetQuiz}
                    onClose={() => setScheduleTargetQuiz(null)}
                    onScheduled={() => loadData(pagination.page)}
                />
            )}

            <ConfirmModal
                isOpen={Boolean(deleteTargetQuiz)}
                title={Number(deleteTargetQuiz?.attemptCount || 0) > 0 ? "Lưu trữ bài thi" : "Xác nhận xóa bài thi"}
                message={
                    deleteTargetQuiz && (
                        <div>
                            <p style={{ margin: 0, color: '#334155' }}>
                                {Number(deleteTargetQuiz.attemptCount || 0) > 0 ? (
                                    <>
                                        Bài thi <strong style={{ color: '#0f172a' }}>"{deleteTargetQuiz.title}"</strong> đã có <strong>{deleteTargetQuiz.attemptCount}</strong> lượt làm bài.
                                    </>
                                ) : (
                                    <>
                                        Bạn có chắc muốn xóa vĩnh viễn bài thi <strong style={{ color: '#0f172a' }}>"{deleteTargetQuiz.title}"</strong>?
                                    </>
                                )}
                            </p>
                            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#64748b' }}>
                                {Number(deleteTargetQuiz.attemptCount || 0) > 0
                                    ? 'Hệ thống sẽ chuyển trạng thái sang "Đã đóng" để bảo toàn kết quả và lịch sử làm bài của học viên.'
                                    : 'Bài thi chưa có lượt làm bài nào nên sẽ được xóa hoàn toàn khỏi hệ thống.'}
                            </p>
                        </div>
                    )
                }
                confirmText={Number(deleteTargetQuiz?.attemptCount || 0) > 0 ? "Lưu trữ" : "Xóa vĩnh viễn"}
                cancelText="Hủy bỏ"
                variant={Number(deleteTargetQuiz?.attemptCount || 0) > 0 ? "warning" : "danger"}
                loading={deletingQuiz}
                onConfirm={handleConfirmDeleteQuiz}
                onClose={() => setDeleteTargetQuiz(null)}
            />
        </>
    );
}
