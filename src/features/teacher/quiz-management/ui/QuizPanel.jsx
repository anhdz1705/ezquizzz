import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { AlertTriangle, Archive, ClipboardList, Clock3, Edit3, Loader2, Share2, Trash2, X } from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import TeacherQuizWizard from '@/features/teacher/quiz-builder/ui/TeacherQuizWizard';
import ShareQuizModal from './ShareQuizModal';

/* ════════════════ QUIZ PANEL ════════════════ */
export default function QuizPanel({ initialQuizId = '', initialAction = '', onInitialActionHandled }) {
    const [quizzes, setQuizzes] = useState([]);
    const [categories, setCategories] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Modals state
    const [showForm, setShowForm] = useState(false);
    const [editData, setEditData] = useState(null);
    const [wizardStep, setWizardStep] = useState(0);
    const [shareQuiz, setShareQuiz] = useState(null);
    const handledInitialActionRef = useRef('');

    const loadData = useCallback(async (page = 1) => {
        setLoading(true);
        setError('');
        try {
            const [catRes, quizRes] = await Promise.all([
                api.getCategories(),
                api.getQuizzes({ page, limit: pagination.limit })
            ]);
            setCategories(catRes.data || []);
            setQuizzes(quizRes.data || []);
            setPagination(quizRes.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        } catch (e) {
            setError(e.message);
            toast.error(e.message);
        }
        finally { setLoading(false); }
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

    const handleDelete = async (quiz) => {
        const hasAttempts = Number(quiz.attemptCount || 0) > 0;
        const message = hasAttempts
            ? 'Bài thi đã có lượt làm nên dữ liệu kết quả phải được giữ lại. Bạn có muốn lưu trữ bài thi này?'
            : 'Bạn có chắc muốn xóa vĩnh viễn bài thi chưa có lượt làm này?';
        if (!window.confirm(message)) return;
        try {
            if (hasAttempts) {
                await api.updateQuiz(quiz.id, { status: 'archived' });
                toast.success('Đã lưu trữ bài thi và giữ nguyên lịch sử làm bài.');
            } else {
                await api.deleteQuiz(quiz.id);
                toast.success('Đã xóa bài thi.');
            }
            loadData(pagination.page);
        } catch (e) { toast.error(e.message); }
    };

    return (
        <div>
            <div className="teacher-heading">
                <div className="teacher-heading-text">
                    <h2>Quản lý bài thi</h2>
                    <p>Tạo và quản lý bài kiểm tra, thiết lập thời gian cho các lớp học của bạn.</p>
                </div>
                <button className="teacher-btn-primary" onClick={() => { setEditData(null); setWizardStep(0); setShowForm(true); }}>
                    + Tạo Bài Thi Mới
                </button>
            </div>

            <div className="qbank-table-container qbank-table-container--quizzes">
                <table className="qbank-table qbank-table--quizzes">
                    <thead>
                        <tr>
                            <th>Tên bài thi</th>
                            <th>Trạng thái</th>
                            <th>Thời gian</th>
                            <th>Câu hỏi</th>
                            <th className="quiz-actions-col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="5"><TeacherState icon={Loader2} title="Đang tải bài thi..." spinning /></td></tr>
                        ) : error ? (
                            <tr><td colSpan="5"><TeacherState icon={AlertTriangle} title="Không tải được danh sách bài thi" description={error} tone="danger" /></td></tr>
                        ) : quizzes.length === 0 ? (
                            <tr><td colSpan="5"><TeacherState icon={ClipboardList} title="Chưa có bài thi nào" description="Tạo bài thi mới bằng wizard để bắt đầu." /></td></tr>
                        ) : (
                            quizzes.map((q) => {
                                const isPublicPractice = q.quiz_type === 'practice' && q.access_type === 'public';
                                const isCodeQuiz = q.access_type === 'code';
                                const communityStatus = q.community_status || 'none';

                                return (
                                    <tr key={q.id}>
                                        <td className="teacher-quiz-main-cell">
                                            <div className="teacher-quiz-title">{q.title}</div>
                                            <div className="teacher-quiz-category">Danh mục: {q.categoryName || 'Chưa phân loại'}</div>
                                            <div className="teacher-quiz-chips">
                                                {communityStatus === 'pending' ? (
                                                    <span className="teacher-quiz-chip is-pending">Đang chờ duyệt cộng đồng</span>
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
                                            </div>
                                            {q.join_code && (
                                                <div className={`teacher-join-chip ${q.join_enabled ? 'is-on' : 'is-off'}`}>
                                                    {q.join_enabled ? 'Mã đang bật' : 'Mã đã tắt'} · {q.join_code}
                                                </div>
                                            )}
                                        </td>
                                        <td className="teacher-quiz-status-cell">
                                            <span className={`teacher-status teacher-status--${q.status}`}>
                                                {q.status === 'published' ? 'Đang mở' : q.status === 'draft' ? 'Nháp' : 'Đã đóng'}
                                            </span>
                                            <small>{Number(q.attempts || 0)} lượt nộp</small>
                                        </td>
                                        <td className="teacher-quiz-info-cell">
                                            <span><Clock3 size={14} /> {q.duration || 0} phút</span>
                                        </td>
                                        <td className="teacher-quiz-count-cell">
                                            <span><ClipboardList size={15} /> {q.question_count || 0}</span>
                                            <small>câu hỏi</small>
                                        </td>
                                        <td className="quiz-actions-col">
                                            <div className="qbank-actions qbank-actions--quiz">
                                                <button className="quiz-action quiz-action--primary" onClick={() => setShareQuiz(q)}>
                                                    <Share2 size={14} />
                                                    Mã
                                                </button>
                                                <button className="quiz-action" onClick={() => { setEditData(q); setWizardStep(0); setShowForm(true); }}>
                                                    <Edit3 size={14} />
                                                    Sửa
                                                </button>
                                                <button className="quiz-action is-danger" onClick={() => handleDelete(q)}>
                                                    {Number(q.attemptCount || 0) > 0 ? <Archive size={14} /> : <Trash2 size={14} />}
                                                    {Number(q.attemptCount || 0) > 0 ? 'Lưu trữ' : 'Xóa'}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
                <div className="qbank-pagination">
                    <span>Đang hiển thị {quizzes.length} / {pagination.total} bài thi</span>
                    <div>
                        <button disabled={pagination.page <= 1} onClick={() => loadData(pagination.page - 1)}>Trước</button>
                        <span style={{ padding: '6px 12px', fontSize: 14, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center' }}>{pagination.page} / {pagination.totalPages}</span>
                        <button disabled={pagination.page >= pagination.totalPages} onClick={() => loadData(pagination.page + 1)}>Sau</button>
                    </div>
                </div>
            </div>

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

        </div>
    );
}
