import { CheckCircle2, Clock3, Eye, LibraryBig, ListChecks, Loader2, Play, Search, Star, Tag, Users } from 'lucide-react';
import { safeNumber } from '@/features/student/shared/lib/utils';
import { difficultyLabel } from '@/features/student/shared/lib/labels';
import EmptyState from '@/features/student/shared/ui/EmptyState';
import { difficultyFilters, practiceSortFilters } from '../lib/filters';

export default function PracticePanel({ data, categories, filters, setFilters, loading, onStartQuiz, onOpenDetail, pagination }) {
    const categoryOptions = categories?.length ? categories : [{ id: 'all', label: 'Tất cả' }];
    const totalPractice = pagination?.total ?? data.length;

    return (
        <div className="student-view">
            <header className="student-page-head">
                <div>
                    <h1>Ôn tập miễn phí</h1>
                    <p>Quiz công khai để luyện tập tự do, không cần mã tham gia.</p>
                </div>
                <span className="student-practice-count">{safeNumber(totalPractice)} quiz công khai</span>
            </header>
            <div className="student-practice-toolbar">
                <label className="student-practice-field student-practice-field--search">
                    <span className="student-practice-field__label">Tìm kiếm</span>
                    <span className="student-search">
                        <Search size={16} />
                        <input
                            aria-label="Tìm quiz ôn tập"
                            value={filters.keyword}
                            onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))}
                            placeholder="Tên quiz, nội dung..."
                        />
                    </span>
                </label>
                <label className="student-practice-field">
                    <span className="student-practice-field__label">Chủ đề</span>
                    <select aria-label="Danh mục quiz" value={filters.categoryId} onChange={(event) => setFilters((current) => ({ ...current, categoryId: event.target.value }))}>
                        {categoryOptions.map((category) => (
                            <option key={category.id} value={category.id}>{category.label}</option>
                        ))}
                    </select>
                </label>
                <label className="student-practice-field">
                    <span className="student-practice-field__label">Độ khó</span>
                    <select aria-label="Độ khó" value={filters.difficulty} onChange={(event) => setFilters((current) => ({ ...current, difficulty: event.target.value }))}>
                        {difficultyFilters.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                </label>
                <label className="student-practice-field">
                    <span className="student-practice-field__label">Sắp xếp theo</span>
                    <select aria-label="Sắp xếp quiz" value={filters.sort} onChange={(event) => setFilters((current) => ({ ...current, sort: event.target.value }))}>
                        {practiceSortFilters.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                </label>
            </div>
            {loading ? (
                <EmptyState icon={Loader2} title="Đang tải thư viện ôn tập" description="Hệ thống đang tìm quiz practice công khai." />
            ) : data.length ? (
                <div className="student-practice-grid">
                    {data.map((quiz) => {
                        const questions = safeNumber(quiz.totalQuestions ?? quiz.questions);
                        const duration = safeNumber(quiz.durationMinutes ?? quiz.duration);
                        const attempts = safeNumber(quiz.attemptCount ?? quiz.participants);
                        const rating = safeNumber(quiz.rating);
                        const reviewCount = safeNumber(quiz.reviewCount);
                        const isCompleted = quiz.learningStatus === 'completed';
                        const isInProgress = quiz.learningStatus === 'in_progress';
                        const actionLabel = isCompleted ? 'Ôn lại' : isInProgress ? 'Tiếp tục' : 'Làm quiz';

                        return (
                            <article
                                className="student-practice-card"
                                key={quiz.id}
                                style={{ '--practice-accent': quiz.accent || '#2563eb' }}
                            >
                                <div className="student-practice-card__head">
                                    <span className="student-practice-chip">
                                        <Tag size={13} />
                                        {quiz.categoryName || 'Ôn tập'}
                                    </span>
                                    <span className="student-practice-card__badges">
                                        {(isCompleted || isInProgress) && (
                                            <span className={`student-practice-state ${isCompleted ? 'is-completed' : 'is-progress'}`}>
                                                {isCompleted && <CheckCircle2 size={11} />}
                                                {isCompleted ? 'Đã ôn tập' : 'Đang làm dở'}
                                            </span>
                                        )}
                                        <span className={`student-practice-level student-practice-level--${quiz.difficulty || 'medium'}`}>
                                            {difficultyLabel[quiz.difficulty] || 'Trung bình'}
                                        </span>
                                    </span>
                                </div>
                                <div className="student-practice-title-block">
                                    <h3>{quiz.title || 'Quiz ôn tập'}</h3>
                                    <p>{quiz.description || 'Quiz công khai để luyện tập nhanh trên trình duyệt.'}</p>
                                </div>
                                <div className="student-practice-facts" aria-label="Thông tin quiz">
                                    <span><ListChecks size={13} /> {questions} câu hỏi</span>
                                    <span><Clock3 size={13} /> {duration} phút</span>
                                    <span><Users size={13} /> {attempts} lượt làm</span>
                                </div>
                                <div className="student-practice-foot">
                                    <span><Users size={14} /> {quiz.teacherName || 'Cộng đồng'}</span>
                                    <span>
                                        <Star size={14} fill={reviewCount ? 'currentColor' : 'none'} />
                                        {reviewCount ? `${rating.toFixed(1)} (${reviewCount})` : 'Chưa có đánh giá'}
                                    </span>
                                </div>
                                <div className="student-practice-actions">
                                    <button type="button" className="student-practice-secondary" onClick={() => onOpenDetail(quiz)}>
                                        <Eye size={15} />
                                        Chi tiết
                                    </button>
                                    <button type="button" onClick={() => onStartQuiz(quiz)}>
                                        <Play size={15} />
                                        {actionLabel}
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <EmptyState
                    icon={LibraryBig}
                    title="Chưa có quiz ôn tập công khai"
                    description="Khi giảng viên công khai quiz dạng ôn tập, danh sách sẽ xuất hiện tại đây."
                />
            )}
        </div>
    );
}
