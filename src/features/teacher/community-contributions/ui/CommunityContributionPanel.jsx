import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
    AlertCircle,
    AlertTriangle,
    Check,
    Clock3,
    FolderOpen,
    Globe2,
    Info,
    Loader2,
    Power,
    RotateCcw,
    Search,
    Send,
    SlidersHorizontal,
    Sparkles,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { diffLabel } from '@/features/teacher/shared/lib/labels';
import { formatDateTime, formatNumber } from '@/features/teacher/shared/lib/format';
import { contributionStatusMeta } from '../lib/contributionMeta';
import ConfirmModal from '@/shared/ui/ConfirmModal';

export default function CommunityContributionPanel() {
    const [items, setItems] = useState([]);
    const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
    const [minimumQuestions, setMinimumQuestions] = useState(3);
    const [approvalRewardCredits, setApprovalRewardCredits] = useState(5);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedQuiz, setSelectedQuiz] = useState(null);
    const [submissionNote, setSubmissionNote] = useState('');
    const [savingId, setSavingId] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [withdrawTarget, setWithdrawTarget] = useState(null);

    const loadContributions = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await api.getCommunityContributions();
            setItems(result.data || []);
            setStats(result.stats || {});
            setMinimumQuestions(Number(result.minimumQuestions || 3));
            setApprovalRewardCredits(Number(result.approvalRewardCredits || 5));
        } catch (loadError) {
            setError(loadError.message || 'Không tải được danh sách quiz đóng góp.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadContributions();
    }, [loadContributions]);

    const openSubmission = (quiz) => {
        if (Number(quiz.questionCount || 0) < minimumQuestions) {
            toast.error(`Quiz cần ít nhất ${minimumQuestions} câu hỏi trước khi gửi duyệt.`);
            return;
        }
        setSelectedQuiz(quiz);
        setSubmissionNote(quiz.submissionNote || '');
    };

    const submitContribution = async (event) => {
        event.preventDefault();
        if (!selectedQuiz) return;
        setSavingId(selectedQuiz.id);
        try {
            const result = await api.submitCommunityContribution(selectedQuiz.id, submissionNote.trim());
            toast.success(result.message || 'Đã gửi quiz cho Admin kiểm duyệt.');
            setSelectedQuiz(null);
            setSubmissionNote('');
            await loadContributions();
        } catch (submitError) {
            toast.error(submitError.message);
        } finally {
            setSavingId(null);
        }
    };

    const withdrawContribution = (quiz) => {
        setWithdrawTarget(quiz);
    };

    const handleConfirmWithdraw = async () => {
        if (!withdrawTarget) return;
        setSavingId(withdrawTarget.id);
        try {
            const result = await api.withdrawCommunityContribution(withdrawTarget.id);
            toast.success(result.message || 'Đã rút quiz khỏi luồng đóng góp.');
            setWithdrawTarget(null);
            await loadContributions();
        } catch (withdrawError) {
            toast.error(withdrawError.message);
        } finally {
            setSavingId(null);
        }
    };

    const filteredItems = useMemo(() => {
        const normalizedSearch = searchTerm.trim().toLocaleLowerCase('vi');
        return items.filter((quiz) => {
            const status = quiz.communityStatus || 'none';
            if (statusFilter !== 'all' && status !== statusFilter) return false;
            if (!normalizedSearch) return true;
            return [quiz.title, quiz.categoryName, quiz.adminNote]
                .filter(Boolean)
                .some((value) => String(value).toLocaleLowerCase('vi').includes(normalizedSearch));
        });
    }, [items, searchTerm, statusFilter]);

    const statCards = [
        { label: 'Quiz của bạn', value: stats.total, tone: 'total', icon: FolderOpen },
        { label: 'Chờ duyệt', value: stats.pending, tone: 'pending', icon: Clock3 },
        { label: 'Đang công khai', value: stats.approved, tone: 'approved', icon: Globe2 },
        { label: 'Cần chỉnh sửa', value: stats.rejected, tone: 'rejected', icon: AlertCircle },
    ];

    return (
        <div className="teacher-community-view">
            <div className="teacher-heading teacher-heading--community">
                <div className="teacher-heading-text teacher-heading-text--portal-page">
                    <h2>Đóng góp quiz miễn phí</h2>
                    <p>Chọn quiz chất lượng để gửi Admin kiểm duyệt. Quiz được duyệt lần đầu nhận thưởng và mở miễn phí cho cộng đồng.</p>
                </div>
                <button type="button" className="teacher-btn-secondary" onClick={loadContributions} disabled={loading}>
                    <RotateCcw size={15} /> Làm mới
                </button>
            </div>

            <div className="teacher-community-stats">
                {statCards.map(({ label, value, tone, icon }) => (
                    <div className={`teacher-community-stat teacher-community-stat--${tone}`} key={tone}>
                        <div className="teacher-community-stat__copy">
                            <span>{label}</span>
                            <strong>{formatNumber(value)}</strong>
                        </div>
                        <span className="teacher-community-stat__icon" aria-hidden="true">{createElement(icon, { size: 21 })}</span>
                    </div>
                ))}
            </div>

            <div className="teacher-community-guidelines">
                <div className="teacher-community-guideline">
                    <Check size={18} />
                    <div>
                        <strong>Tiêu chuẩn tối thiểu</strong>
                        <span>Từ {minimumQuestions} câu hỏi, mỗi câu có đáp án hợp lệ theo từng loại câu hỏi (trắc nghiệm, đúng/sai, điền từ...). Nội dung sửa sau khi duyệt sẽ tự động chuyển về chờ duyệt lại.</span>
                    </div>
                </div>
                <div className="teacher-community-guideline teacher-community-guideline--reward">
                    <Sparkles size={18} />
                    <div>
                        <strong>Thưởng {formatNumber(approvalRewardCredits)} AI Credits</strong>
                        <span>Mỗi quiz được thưởng một lần ở lần duyệt đầu. Học viên xem kết quả và bảng xếp hạng ngay sau khi nộp bài.</span>
                    </div>
                </div>
            </div>

            <div className="teacher-community-toolbar" role="search" aria-label="Tìm kiếm và lọc quiz đóng góp">
                <div className="teacher-community-toolbar__intro">
                    <span className="teacher-community-toolbar__icon" aria-hidden="true"><SlidersHorizontal size={17} /></span>
                    <div>
                        <strong>Danh sách đóng góp</strong>
                        <span>{formatNumber(filteredItems.length)}/{formatNumber(items.length)} quiz</span>
                    </div>
                </div>
                <div className="teacher-community-toolbar__controls">
                    <label className="teacher-community-filter-field teacher-community-filter-field--search">
                        <span>Tìm kiếm</span>
                        <span className="teacher-community-search">
                            <Search size={16} aria-hidden="true" />
                            <input
                                type="search"
                                value={searchTerm}
                                onChange={(event) => setSearchTerm(event.target.value)}
                                placeholder="Tìm theo tên quiz hoặc danh mục..."
                                aria-label="Tìm quiz đóng góp"
                            />
                        </span>
                    </label>
                    <label className="teacher-community-filter-field">
                        <span>Trạng thái duyệt</span>
                        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Lọc theo trạng thái duyệt">
                            <option value="all">Tất cả trạng thái</option>
                            <option value="none">Chưa gửi</option>
                            <option value="pending">Chờ Admin duyệt</option>
                            <option value="approved">Đang công khai</option>
                            <option value="rejected">Cần chỉnh sửa</option>
                            <option value="withdrawn">Đã rút</option>
                        </select>
                    </label>
                </div>
            </div>

            <div className="qbank-table-container teacher-community-table-wrap">
                <table className="qbank-table teacher-community-table" aria-label="Danh sách quiz đóng góp cộng đồng">
                    <thead>
                        <tr>
                            <th>Quiz đóng góp</th>
                            <th>Nội dung</th>
                            <th>Trạng thái duyệt</th>
                            <th>Phản hồi Admin</th>
                            <th>Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="5"><TeacherState icon={Loader2} title="Đang tải danh sách đóng góp..." spinning /></td></tr>
                        ) : error ? (
                            <tr><td colSpan="5"><TeacherState icon={AlertTriangle} title="Không tải được dữ liệu" description={error} tone="danger" /></td></tr>
                        ) : items.length === 0 ? (
                            <tr><td colSpan="5"><TeacherState icon={Globe2} title="Chưa có quiz để đóng góp" description="Tạo quiz và thêm câu hỏi trong mục Quản lý bài thi trước." /></td></tr>
                        ) : filteredItems.length === 0 ? (
                            <tr><td colSpan="5"><TeacherState icon={Search} title="Không tìm thấy quiz phù hợp" description="Thử thay đổi từ khóa hoặc trạng thái duyệt." /></td></tr>
                        ) : filteredItems.map((quiz) => {
                            const status = quiz.communityStatus || 'none';
                            const meta = contributionStatusMeta[status] || contributionStatusMeta.none;
                            const isSaving = savingId === quiz.id;
                            const canSubmit = ['none', 'rejected', 'withdrawn'].includes(status);
                            const adminFeedback = quiz.adminNote || (status === 'pending' ? 'Admin đang kiểm tra nội dung.' : 'Chưa có phản hồi.');
                            return (
                                <tr key={quiz.id}>
                                    <td>
                                        <div className="teacher-community-quiz">
                                            <strong>{quiz.title}</strong>
                                            <span>{quiz.categoryName || 'Chưa phân loại'} · {diffLabel[quiz.difficulty] || 'Trung bình'}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div className="teacher-community-quality">
                                            <strong>{formatNumber(quiz.questionCount)} câu</strong>
                                            <span>{formatNumber(quiz.attemptCount)} lượt làm · {formatNumber(quiz.duration)} phút</span>
                                        </div>
                                    </td>
                                    <td>
                                        <span className={`teacher-community-status teacher-community-status--${meta.tone}`}>{meta.label}</span>
                                        {Number(quiz.rewardCredits || 0) > 0 && quiz.rewardGrantedAt && (
                                            <small className="teacher-community-reward"><Sparkles size={12} /> +{formatNumber(quiz.rewardCredits)} AI Credits đã nhận</small>
                                        )}
                                        {quiz.submittedAt && <small className="teacher-community-date">{formatDateTime(quiz.submittedAt)}</small>}
                                    </td>
                                    <td>
                                        <div className="teacher-community-note-wrap" title={adminFeedback}>
                                            <p className={`teacher-community-note ${quiz.adminNote ? 'has-note' : ''}`}>{adminFeedback}</p>
                                            {quiz.adminNote && <Info size={13} aria-label="Di chuột để xem đầy đủ phản hồi Admin" />}
                                        </div>
                                    </td>
                                    <td>
                                        <div className="teacher-community-actions">
                                            {canSubmit && (
                                                <button type="button" className="teacher-btn-secondary teacher-community-submit" onClick={() => openSubmission(quiz)} disabled={isSaving}>
                                                    <Send size={14} /> {status === 'rejected' ? 'Gửi duyệt lại' : 'Gửi duyệt'}
                                                </button>
                                            )}
                                            {['pending', 'approved'].includes(status) && (
                                                <button type="button" className="teacher-btn-secondary" onClick={() => withdrawContribution(quiz)} disabled={isSaving}>
                                                    {isSaving ? <Loader2 className="teacher-spin" size={14} /> : <Power size={14} />}
                                                    {status === 'approved' ? 'Gỡ công khai' : 'Rút yêu cầu'}
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {selectedQuiz && (
                <div className="teacher-community-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSelectedQuiz(null)}>
                    <form className="teacher-community-modal" onSubmit={submitContribution}>
                        <div className="teacher-community-modal__head">
                            <div>
                                <span>Gửi kiểm duyệt</span>
                                <h3>{selectedQuiz.title}</h3>
                            </div>
                            <button type="button" onClick={() => setSelectedQuiz(null)} aria-label="Đóng"><X size={18} /></button>
                        </div>
                        <div className="teacher-community-modal__body">
                            <div className="teacher-community-review-summary">
                                <div><strong>{selectedQuiz.questionCount}</strong><span>Câu hỏi</span></div>
                                <div><strong>{diffLabel[selectedQuiz.difficulty] || 'Trung bình'}</strong><span>Độ khó</span></div>
                                <div><strong>{selectedQuiz.duration || 0}</strong><span>Phút</span></div>
                            </div>
                            <label>
                                Lời nhắn cho Admin <span>(không bắt buộc)</span>
                                <textarea
                                    value={submissionNote}
                                    onChange={(event) => setSubmissionNote(event.target.value.slice(0, 500))}
                                    placeholder="Mô tả đối tượng học, chủ đề hoặc điểm thú vị của quiz..."
                                    rows="4"
                                />
                                <small>{submissionNote.length}/500</small>
                            </label>
                            <p className="teacher-community-reward-policy">
                                <Sparkles size={15} />
                                {selectedQuiz.rewardGrantedAt
                                    ? 'Quiz này đã nhận thưởng ở lần duyệt đầu; gửi duyệt lại không cộng thêm credits.'
                                    : `Nếu được duyệt, bạn nhận một lần +${formatNumber(approvalRewardCredits)} AI Credits.`}
                            </p>
                            <p><AlertTriangle size={15} /> Trong thời gian chờ duyệt, quiz chưa xuất hiện trong thư viện công khai.</p>
                        </div>
                        <div className="teacher-community-modal__footer">
                            <button type="button" className="teacher-btn-secondary" onClick={() => setSelectedQuiz(null)}>Hủy</button>
                            <button type="submit" className="teacher-btn-primary" disabled={savingId === selectedQuiz.id}>
                                {savingId === selectedQuiz.id ? <Loader2 className="teacher-spin" size={15} /> : <Send size={15} />}
                                Gửi Admin duyệt
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Confirm Withdraw Modal */}
            <ConfirmModal
                isOpen={Boolean(withdrawTarget)}
                title={withdrawTarget?.communityStatus === 'approved' ? 'Gỡ khỏi Thư viện cộng đồng' : 'Rút yêu cầu đóng góp'}
                message={
                    withdrawTarget && (
                        <div>
                            <p style={{ margin: 0, color: '#334155' }}>
                                {withdrawTarget.communityStatus === 'approved' ? (
                                    <>
                                        Bạn có chắc muốn gỡ bài thi <strong style={{ color: '#0f172a' }}>"{withdrawTarget.title}"</strong> khỏi Thư viện cộng đồng?
                                    </>
                                ) : (
                                    <>
                                        Bạn có chắc muốn rút yêu cầu đóng góp cho bài thi <strong style={{ color: '#0f172a' }}>"{withdrawTarget.title}"</strong>?
                                    </>
                                )}
                            </p>
                            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#64748b' }}>
                                {withdrawTarget.communityStatus === 'approved'
                                    ? 'Học viên sẽ không còn nhìn thấy bài thi này trong mục Ôn tập cộng đồng nữa.'
                                    : 'Bài thi sẽ quay về trạng thái chưa đóng góp và bạn có thể gửi lại bất cứ lúc nào.'}
                            </p>
                        </div>
                    )
                }
                confirmText={withdrawTarget?.communityStatus === 'approved' ? 'Gỡ khỏi cộng đồng' : 'Rút yêu cầu'}
                cancelText="Hủy bỏ"
                variant="warning"
                loading={Boolean(savingId)}
                onConfirm={handleConfirmWithdraw}
                onClose={() => setWithdrawTarget(null)}
            />
        </div>
    );
}
