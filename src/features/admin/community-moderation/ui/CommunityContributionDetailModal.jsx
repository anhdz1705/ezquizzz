import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { CheckCircle2, Loader2, Sparkles, X, XCircle } from 'lucide-react';
import { formatNumber, formatDate } from '@/features/admin/shared/lib/format';
import { CommunityStatusBadge } from '@/features/admin/shared/ui/badges';
import { LoadingBlock } from '@/features/admin/shared/ui/blocks';

const QUESTION_TYPE_LABELS = {
    single_choice: 'Trắc nghiệm đơn',
    multiple_choice: 'Nhiều đáp án',
    true_false: 'Đúng / Sai',
    fill_blank: 'Điền từ khuyết',
};

export default function CommunityContributionDetailModal({ detail, loading, saving, onClose, onReview }) {
    const [adminNote, setAdminNote] = useState('');

    useEffect(() => {
        setAdminNote(detail?.community_admin_note || detail?.adminNote || '');
    }, [detail?.id, detail?.community_admin_note, detail?.adminNote]);

    if (!detail && !loading) return null;
    const status = detail?.community_status || detail?.communityStatus;
    const questions = detail?.questions || [];
    const rewardCredits = Number(detail?.approvalRewardCredits || 5);
    const rewardGrantedAt = detail?.community_reward_granted_at || detail?.rewardGrantedAt;
    const rewardAlreadyGranted = Boolean(rewardGrantedAt);

    const review = (action) => {
        if (action === 'reject' && !adminNote.trim()) {
            toast.error('Vui lòng nhập lý do từ chối để Giảng viên có thể chỉnh sửa.');
            return;
        }
        onReview(action, adminNote.trim());
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <section className="admin-modal admin-community-detail-modal" aria-modal="true" role="dialog" aria-labelledby="community-detail-title">
                <div className="admin-modal__head">
                    <div>
                        <span className="admin-community-kicker">Kiểm duyệt nội dung</span>
                        <h3 id="community-detail-title">{detail?.title || 'Quiz cộng đồng'}</h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng"><X size={17} /></button>
                </div>

                {loading ? (
                    <div className="admin-modal__body"><LoadingBlock label="Đang tải nội dung quiz..." /></div>
                ) : (
                    <div className="admin-community-detail-body">
                        <div className="admin-community-summary">
                            <div><span>Giảng viên</span><strong>{detail.teacherName}</strong><small>{detail.teacherEmail}</small></div>
                            <div><span>Danh mục</span><strong>{detail.categoryName || 'Chưa phân loại'}</strong><small>{detail.difficulty || 'medium'}</small></div>
                            <div><span>Cấu trúc</span><strong>{questions.length} câu hỏi</strong><small>{detail.duration || 0} phút</small></div>
                            <div><span>Trạng thái</span><CommunityStatusBadge status={status} /><small>{formatDate(detail.community_submitted_at || detail.submittedAt)}</small></div>
                        </div>

                        <section className="admin-community-description">
                            <h4>Mô tả quiz</h4>
                            <p>{detail.description || 'Giảng viên chưa thêm mô tả.'}</p>
                            {(detail.community_submission_note || detail.submissionNote) && (
                                <div><strong>Lời nhắn của Giảng viên:</strong> {detail.community_submission_note || detail.submissionNote}</div>
                            )}
                        </section>

                        <section className="admin-community-question-section">
                            <div className="admin-community-section-head">
                                <h4>Nội dung câu hỏi</h4>
                                <span>{questions.length} câu</span>
                            </div>
                            <div className="admin-community-question-list">
                                {questions.map((question, index) => (
                                    <article key={question.id} className="admin-community-question">
                                        <div className="admin-community-question__title">
                                            <span>{String(index + 1).padStart(2, '0')}</span>
                                            <div>
                                                <strong>{question.content}</strong>
                                                <small>
                                                    {QUESTION_TYPE_LABELS[question.questionType || question.question_type] || 'Trắc nghiệm đơn'} · {question.topic || 'Chưa có chủ đề'} · {question.difficulty || 'medium'}
                                                </small>
                                            </div>
                                        </div>
                                        <div className="admin-community-options">
                                            {(question.options || []).map((option, optionIndex) => (
                                                <div key={option.id || optionIndex} className={option.isCorrect ? 'is-correct' : ''}>
                                                    {option.isCorrect ? <CheckCircle2 size={15} /> : <span>{String.fromCharCode(65 + optionIndex)}</span>}
                                                    <p>{option.optionText}</p>
                                                </div>
                                            ))}
                                        </div>
                                        {question.explanation && <p className="admin-community-explanation"><strong>Giải thích:</strong> {question.explanation}</p>}
                                    </article>
                                ))}
                            </div>
                        </section>

                        {status === 'pending' && (
                            <section className="admin-community-review-box">
                                <div className={`admin-community-approval-policy${rewardAlreadyGranted ? ' is-repeat' : ''}`}>
                                    <Sparkles size={17} />
                                    <div>
                                        <strong>
                                            {rewardAlreadyGranted
                                                ? 'Quiz đã nhận thưởng ở lần duyệt đầu'
                                                : `Duyệt lần đầu sẽ thưởng +${formatNumber(rewardCredits)} AI Credits`}
                                        </strong>
                                        <span>
                                            Sau khi duyệt, Học viên được xem ngay kết quả, lời giải và bảng xếp hạng. Duyệt lại không cộng thêm credits.
                                        </span>
                                    </div>
                                </div>
                                <label htmlFor="community-admin-note">Nhận xét kiểm duyệt</label>
                                <textarea
                                    id="community-admin-note"
                                    value={adminNote}
                                    onChange={(event) => setAdminNote(event.target.value.slice(0, 1000))}
                                    placeholder="Ghi chú khi duyệt hoặc nhập rõ lý do cần chỉnh sửa khi từ chối..."
                                    rows="4"
                                />
                                <small>{adminNote.length}/1000 · Lý do là bắt buộc khi từ chối.</small>
                            </section>
                        )}
                    </div>
                )}

                <div className="admin-modal__footer admin-community-detail-footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose}>Đóng</button>
                    {!loading && status === 'pending' && (
                        <>
                            <button type="button" className="admin-btn admin-btn--danger" disabled={saving} onClick={() => review('reject')}>
                                <XCircle size={15} /> Từ chối
                            </button>
                             <button type="button" className="admin-btn admin-btn--success" disabled={saving} onClick={() => review('approve')}>
                                 {saving ? <Loader2 className="admin-spin" size={15} /> : <CheckCircle2 size={15} />}
                                 {rewardAlreadyGranted
                                     ? 'Duyệt lại nội dung'
                                     : `Duyệt & thưởng ${formatNumber(rewardCredits)} credits`}
                             </button>
                        </>
                    )}
                </div>
            </section>
        </div>
    );
}
