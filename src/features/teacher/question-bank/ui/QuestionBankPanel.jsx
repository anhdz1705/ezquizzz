import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import {
    AlertTriangle,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    CircleHelp,
    Copy,
    FileSpreadsheet,
    FolderTree,
    Loader2,
    Pencil,
    Plus,
    Search,
    SlidersHorizontal,
    Sparkles,
    Tags,
    Trash2,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { diffLabel, getCategoryLabel } from '@/features/teacher/shared/lib/labels';
import QuestionFormModal from './QuestionFormModal';
import TeacherCategoryModal from './TeacherCategoryModal';
import AiQuestionModalV2 from './AiQuestionModalV2';
import CsvImportModal from './CsvImportModal';
import MathRenderer from '@/shared/ui/MathRenderer';

const questionTypeLabels = {
    single_choice: 'Một đáp án',
    multiple_choice: 'Nhiều đáp án',
    true_false: 'Đúng / Sai',
    fill_blank: 'Điền khuyết',
};

function questionNeedsCompletion(question) {
    const optionCount = Number(question.optionCount || 0);
    const correctCount = Number(question.correctCount || 0);

    if (question.question_type === 'fill_blank') return correctCount < 1;
    if (question.question_type === 'multiple_choice') return optionCount < 2 || correctCount < 2;
    return optionCount < 2 || correctCount !== 1;
}

export default function QuestionBankPanel({
    subscription,
    subscriptionLoading,
    subscriptionError,
    onOpenBilling,
    onSubscriptionChange,
    onRefreshSubscription,
}) {
    const [questions, setQuestions] = useState([]);
    const [categories, setCategories] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [questionStats, setQuestionStats] = useState({ categoryCount: 0, needsCompletion: 0 });
    const [filters, setFilters] = useState({ search: '', category: 'all', difficulty: 'all' });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [cloningId, setCloningId] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [showAiForm, setShowAiForm] = useState(false);
    const [showImportForm, setShowImportForm] = useState(false);
    const [showCategoryForm, setShowCategoryForm] = useState(false);
    const [editData, setEditData] = useState(null);
    const [questionPreview, setQuestionPreview] = useState(null);

    const loadCategories = useCallback(async () => {
        try { const res = await api.getCategories(); setCategories(res.data || []); } catch (e) { console.error(e); }
    }, []);

    const loadQuestions = useCallback(async (page = 1) => {
        setLoading(true);
        setError('');
        try {
            const res = await api.getQuestions({ ...filters, page, limit: pagination.limit });
            setQuestions(res.data || []);
            setPagination(res.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
            setQuestionStats({
                categoryCount: Number(res.stats?.categoryCount || 0),
                needsCompletion: Number(res.stats?.needsCompletion || 0),
            });
        } catch (e) {
            setError(e.message);
            toast.error(e.message);
        }
        finally { setLoading(false); }
    }, [filters, pagination.limit]);

    useEffect(() => { loadCategories(); }, [loadCategories]);
    useEffect(() => { loadQuestions(1); }, [filters]); // eslint-disable-line
    useEffect(() => {
        if (!questionPreview) return undefined;
        const dismissPreview = () => setQuestionPreview(null);
        window.addEventListener('scroll', dismissPreview, true);
        window.addEventListener('resize', dismissPreview);
        return () => {
            window.removeEventListener('scroll', dismissPreview, true);
            window.removeEventListener('resize', dismissPreview);
        };
    }, [questionPreview]);

    const handleEdit = async (id) => {
        try {
            const res = await api.getQuestion(id);
            setEditData(res.data);
            setShowForm(true);
        } catch (e) { toast.error(e.message); }
    };

    const handleDelete = async (question) => {
        const publishedQuizCount = Number(question.publishedQuizCount || 0);
        const warning = publishedQuizCount > 0
            ? `Câu hỏi đang được dùng trong ${publishedQuizCount} bài thi đã xuất bản. `
                + 'Xóa sẽ ngừng đưa câu này vào các lượt làm mới, nhưng không làm thay đổi lượt thi đã bắt đầu. Tiếp tục?'
            : 'Bạn có chắc muốn xóa câu hỏi này?';
        if (!window.confirm(warning)) return;
        try {
            await api.deleteQuestion(question.id);
            toast.success('Đã xóa câu hỏi.');
            loadQuestions(pagination.page);
        } catch (e) { toast.error(e.message); }
    };

    const handleFormSaved = () => {
        setShowForm(false);
        setEditData(null);
        loadQuestions(pagination.page);
    };

    const handleAiSaved = () => {
        setShowAiForm(false);
        loadQuestions(1);
    };

    const handleCategoryCreated = (category) => {
        setShowCategoryForm(false);
        if (category) setCategories((current) => [...current, category]);
        loadCategories();
    };

    const handleClone = async (id) => {
        setCloningId(id);
        try {
            const res = await api.getQuestion(id);
            const source = res.data;
            await api.createQuestion({
                content: `${source.content} (bản sao)`,
                category_id: source.category_id,
                topic: source.topic || '',
                difficulty: source.difficulty || 'medium',
                question_type: source.question_type || 'single_choice',
                explanation: source.explanation || '',
                options: (source.options || []).map((option) => ({
                    option_text: option.option_text,
                    is_correct: !!option.is_correct,
                })),
            });
            toast.success('Đã nhân bản câu hỏi.');
            loadQuestions(pagination.page);
        } catch (e) {
            toast.error(e.message);
        } finally {
            setCloningId(null);
        }
    };

    const hasActiveFilters = filters.search.trim() || filters.category !== 'all' || filters.difficulty !== 'all';
    const readyQuestionCount = Math.max(0, pagination.total - questionStats.needsCompletion);
    const readyPercentage = pagination.total ? Math.round((readyQuestionCount / pagination.total) * 100) : 0;

    const showQuestionPreview = (event, question) => {
        const target = event.currentTarget;
        const hasMeasuredLayout = target.clientHeight > 0;
        const isTruncated = target.scrollHeight > target.clientHeight + 1;
        if (hasMeasuredLayout && !isTruncated) return;

        const rect = target.getBoundingClientRect();
        const viewportPadding = 12;
        const width = Math.min(520, Math.max(240, rect.width), window.innerWidth - (viewportPadding * 2));
        const left = Math.min(
            Math.max(viewportPadding, rect.left),
            Math.max(viewportPadding, window.innerWidth - width - viewportPadding)
        );
        const placeAbove = window.innerHeight - rect.bottom < 180 && rect.top > 180;

        setQuestionPreview({
            id: question.id,
            text: question.content,
            style: placeAbove
                ? { bottom: window.innerHeight - rect.top + 6, left, width }
                : { top: rect.bottom + 6, left, width },
        });
    };

    return (
        <section className="teacher-question-bank">
            <div className="teacher-heading teacher-heading--question-bank">
                <div className="teacher-heading-text teacher-heading-text--portal-page">
                    <h2>Ngân hàng câu hỏi</h2>
                    <p>Tổ chức, kiểm tra chất lượng và tái sử dụng câu hỏi cho các bài thi.</p>
                </div>
                <div className="teacher-question-actions">
                    <div className="teacher-question-actions__secondary">
                        <button type="button" className="teacher-btn-secondary" onClick={() => setShowAiForm(true)}>
                            <Sparkles size={16} />
                            AI sinh câu hỏi
                        </button>
                        <button
                            type="button"
                            className="teacher-btn-secondary"
                            onClick={() => {
                                if (!categories.length) {
                                    toast.error('Cần có danh mục trước khi import câu hỏi.');
                                    return;
                                }
                                setShowImportForm(true);
                            }}
                        >
                            <FileSpreadsheet size={16} />
                            Import CSV
                        </button>
                        <button type="button" className="teacher-btn-secondary" onClick={() => setShowCategoryForm(true)}>
                            <Tags size={16} />
                            Danh mục
                        </button>
                    </div>
                    <button type="button" className="teacher-btn-primary" onClick={() => { setEditData(null); setShowForm(true); }}>
                        <Plus size={17} />
                        Thêm câu hỏi
                    </button>
                </div>
            </div>

            <section className="qbank-summary" aria-label="Tóm tắt ngân hàng câu hỏi">
                <article className="qbank-summary__metric qbank-summary__metric--blue">
                    <span className="qbank-summary__icon" aria-hidden="true"><CircleHelp size={18} /></span>
                    <div><span>Tổng câu hỏi</span><strong>{pagination.total}</strong></div>
                </article>
                <article className="qbank-summary__metric qbank-summary__metric--green">
                    <span className="qbank-summary__icon" aria-hidden="true"><FolderTree size={18} /></span>
                    <div><span>Danh mục đang dùng</span><strong>{questionStats.categoryCount}</strong></div>
                </article>
                <article className="qbank-summary__metric qbank-summary__metric--amber">
                    <span className="qbank-summary__icon" aria-hidden="true"><AlertTriangle size={18} /></span>
                    <div><span>Cần bổ sung đáp án</span><strong>{questionStats.needsCompletion}</strong></div>
                </article>
                <div className="qbank-summary__readiness">
                    <div>
                        <span><CheckCircle2 size={14} /> Sẵn sàng sử dụng</span>
                        <strong>{readyPercentage}%</strong>
                    </div>
                    <div className="qbank-summary__track" role="progressbar" aria-label="Tỷ lệ câu hỏi sẵn sàng sử dụng" aria-valuemin="0" aria-valuemax="100" aria-valuenow={readyPercentage}>
                        <span style={{ width: `${readyPercentage}%` }} />
                    </div>
                    <small>{readyQuestionCount}/{pagination.total} câu hỏi đạt yêu cầu</small>
                </div>
            </section>

            <section className="qbank-workspace" aria-label="Danh sách và bộ lọc câu hỏi">
                <header className="qbank-toolbar">
                    <div className="qbank-toolbar__intro">
                        <span className="qbank-toolbar__icon" aria-hidden="true"><SlidersHorizontal size={17} /></span>
                        <div>
                            <strong>Danh sách câu hỏi</strong>
                            <span>{pagination.total} kết quả</span>
                        </div>
                    </div>
                    <div className="qbank-toolbar__controls">
                        <label className="qbank-filter-field qbank-filter-field--search">
                            <span>Tìm kiếm</span>
                            <span className="qbank-search qbank-search--question">
                                <Search size={17} aria-hidden="true" />
                                <input type="search" placeholder="Nhập nội dung câu hỏi..." value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} />
                            </span>
                        </label>
                        <label className="qbank-filter-field">
                            <span>Danh mục</span>
                            <select className="qbank-select" value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}>
                                <option value="all">Tất cả danh mục</option>
                                {categories.map((c) => <option key={c.id} value={c.id}>{getCategoryLabel(c)}</option>)}
                            </select>
                        </label>
                        <label className="qbank-filter-field">
                            <span>Độ khó</span>
                            <select className="qbank-select" value={filters.difficulty} onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}>
                                <option value="all">Tất cả độ khó</option>
                                <option value="easy">Dễ</option>
                                <option value="medium">Trung bình</option>
                                <option value="hard">Khó</option>
                            </select>
                        </label>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                className="qbank-clear-filters"
                                onClick={() => setFilters({ search: '', category: 'all', difficulty: 'all' })}
                            >
                                <X size={15} />
                                Xóa lọc
                            </button>
                        )}
                    </div>
                </header>

                <div className="qbank-table-container qbank-table-container--questions">
                    <table className="qbank-table qbank-table--questions" aria-label="Danh sách câu hỏi">
                    <thead>
                        <tr>
                            <th>Câu hỏi</th>
                            <th>Danh mục</th>
                            <th>Độ khó</th>
                            <th>Loại</th>
                            <th className="qbank-actions-col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="5"><TeacherState icon={Loader2} title="Đang tải câu hỏi..." spinning /></td></tr>
                        ) : error ? (
                            <tr><td colSpan="5"><TeacherState icon={AlertTriangle} title="Không tải được dữ liệu" description={error} tone="danger" /></td></tr>
                        ) : questions.length === 0 ? (
                            <tr><td colSpan="5"><TeacherState icon={FileSpreadsheet} title="Chưa có câu hỏi phù hợp" description="Thử đổi bộ lọc hoặc import nhanh từ file CSV." /></td></tr>
                        ) : (
                            questions.map((q) => {
                                const needsCompletion = questionNeedsCompletion(q);
                                const questionId = `Q-${String(q.id).padStart(4, '0')}`;
                                return (
                                <tr key={q.id} className="qbank-question-row">
                                    <td data-label="Câu hỏi">
                                        <div className="qbank-question-main">
                                            <div
                                                className="qbank-question-main__title"
                                                tabIndex={0}
                                                aria-label={q.content}
                                                aria-describedby={questionPreview?.id === q.id ? `qbank-question-tooltip-${q.id}` : undefined}
                                                onMouseEnter={(event) => showQuestionPreview(event, q)}
                                                onMouseLeave={() => setQuestionPreview(null)}
                                                onFocus={(event) => showQuestionPreview(event, q)}
                                                onBlur={() => setQuestionPreview(null)}
                                            >
                                                <MathRenderer content={q.content} inline />
                                            </div>
                                            <div className="qbank-question-main__meta">
                                                <span>{questionId}</span>
                                                <span>{Number(q.optionCount || 0)} lựa chọn</span>
                                                {Number(q.publishedQuizCount || 0) > 0 && <span>{q.publishedQuizCount} bài thi đang dùng</span>}
                                                {needsCompletion && <span className="is-warning">Cần bổ sung</span>}
                                            </div>
                                        </div>
                                    </td>
                                    <td data-label="Danh mục">
                                        <span className="qbank-category" style={{ '--qbank-category-accent': q.categoryColor || '#2563eb' }}>
                                            {q.categoryName || 'Chưa phân loại'}
                                        </span>
                                    </td>
                                    <td data-label="Độ khó">
                                        <span className={`qbank-diff qbank-diff--${q.difficulty}`}>
                                            {diffLabel[q.difficulty] || q.difficulty}
                                        </span>
                                    </td>
                                    <td data-label="Loại">
                                        <span className="qbank-question-type">{questionTypeLabels[q.question_type] || 'Trắc nghiệm'}</span>
                                    </td>
                                    <td data-label="Thao tác">
                                        <div className="qbank-actions qbank-actions--questions">
                                            <button type="button" aria-label={`Sửa ${questionId}`} title="Sửa câu hỏi" onClick={() => handleEdit(q.id)}>
                                                <Pencil size={15} />
                                            </button>
                                            <button type="button" aria-label={`Nhân bản ${questionId}`} title="Nhân bản câu hỏi" onClick={() => handleClone(q.id)} disabled={cloningId === q.id}>
                                                {cloningId === q.id ? <Loader2 size={15} className="teacher-spin" /> : <Copy size={15} />}
                                            </button>
                                            <button type="button" className="is-danger" aria-label={`Xóa ${questionId}`} title="Xóa câu hỏi" onClick={() => handleDelete(q)}>
                                                <Trash2 size={15} />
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
                    <span>Hiển thị <strong>{questions.length}</strong> trên <strong>{pagination.total}</strong> câu hỏi</span>
                    <div>
                        <button type="button" disabled={pagination.page <= 1} onClick={() => loadQuestions(pagination.page - 1)}><ChevronLeft size={15} /> Trước</button>
                        <span className="qbank-pagination__page">Trang {pagination.page} / {pagination.totalPages}</span>
                        <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => loadQuestions(pagination.page + 1)}>Sau <ChevronRight size={15} /></button>
                    </div>
                </div>
                </div>
            </section>

            {questionPreview && createPortal(
                <div
                    id={`qbank-question-tooltip-${questionPreview.id}`}
                    role="tooltip"
                    className="qbank-question-tooltip"
                    style={questionPreview.style}
                >
                    <MathRenderer content={questionPreview.text} />
                </div>,
                document.body
            )}

            {showForm && (
                <QuestionFormModal
                    editData={editData}
                    categories={categories}
                    onClose={() => { setShowForm(false); setEditData(null); }}
                    onSaved={handleFormSaved}
                />
            )}
            {showAiForm && (
                <AiQuestionModalV2
                    categories={categories}
                    subscription={subscription}
                    subscriptionLoading={subscriptionLoading}
                    subscriptionError={subscriptionError}
                    onOpenBilling={onOpenBilling}
                    onSubscriptionChange={onSubscriptionChange}
                    onRefreshSubscription={onRefreshSubscription}
                    onClose={() => setShowAiForm(false)}
                    onSaved={handleAiSaved}
                />
            )}
            {showCategoryForm && (
                <TeacherCategoryModal
                    onClose={() => setShowCategoryForm(false)}
                    onCreated={handleCategoryCreated}
                />
            )}
            {showImportForm && (
                <CsvImportModal
                    categories={categories}
                    onClose={() => setShowImportForm(false)}
                    onImported={() => {
                        setShowImportForm(false);
                        loadQuestions(1);
                    }}
                />
            )}
        </section>
    );
}
