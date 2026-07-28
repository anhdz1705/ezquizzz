import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { AlertTriangle, Copy, FileSpreadsheet, Loader2, Sparkles, UploadCloud, X } from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { diffLabel, getCategoryLabel } from '@/features/teacher/shared/lib/labels';
import {
    buildImportPayload,
    detectCsvDelimiter,
    getHeaderMap,
    normalizeImportKey,
    parseCsvLine,
    readCsvFileText,
} from '../lib/csvImport';
import QuestionFormModal from './QuestionFormModal';
import TeacherCategoryModal from './TeacherCategoryModal';
import AiQuestionModalV2 from './AiQuestionModalV2';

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
    const [importing, setImporting] = useState(false);
    const [cloningId, setCloningId] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [showAiForm, setShowAiForm] = useState(false);
    const [showCategoryForm, setShowCategoryForm] = useState(false);
    const [editData, setEditData] = useState(null);
    const importInputRef = useRef(null);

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

    const resolveCategoryId = useCallback((value) => {
        if (!categories.length) return '';
        const raw = String(value || '').trim().toLowerCase();
        const normalizedRaw = normalizeImportKey(value);
        if (!raw) return categories[0].id;
        return categories.find((category) => (
            String(category.id) === raw ||
            String(category.slug || '').toLowerCase() === raw ||
            String(category.name || '').toLowerCase() === raw ||
            normalizeImportKey(category.slug) === normalizedRaw ||
            normalizeImportKey(category.name) === normalizedRaw
        ))?.id || null;
    }, [categories]);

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

    const handleImportFile = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!categories.length) {
            toast.error('Cần có danh mục trước khi import câu hỏi.');
            event.target.value = '';
            return;
        }

        setImporting(true);
        try {
            const text = await readCsvFileText(file);
            const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
            if (!lines.length) throw new Error('File import đang trống.');

            const delimiter = detectCsvDelimiter(lines);
            const headerMap = getHeaderMap(parseCsvLine(lines[0], delimiter));
            const dataLines = headerMap ? lines.slice(1) : lines;
            let created = 0;
            let skipped = 0;
            const errors = [];

            for (const [index, line] of dataLines.entries()) {
                const rowNumber = index + (headerMap ? 2 : 1);
                const cells = parseCsvLine(line, delimiter);
                const payload = buildImportPayload(cells, headerMap, resolveCategoryId);

                if (!payload.content || payload.options.length < 2) {
                    skipped += 1;
                    errors.push(`Dòng ${rowNumber}: thiếu nội dung hoặc cần ít nhất 2 đáp án.`);
                    continue;
                }

                if (!payload.category_id) {
                    skipped += 1;
                    errors.push(`Dòng ${rowNumber}: không tìm thấy danh mục "${headerMap ? cells[headerMap.category] || '' : cells[6] || ''}".`);
                    continue;
                }

                try {
                    await api.createQuestion(payload);
                    created += 1;
                } catch (error) {
                    skipped += 1;
                    errors.push(`Dòng ${rowNumber}: ${error.message}`);
                }
            }

            if (created === 0) {
                throw new Error(errors.slice(0, 3).join(' ') || 'Không import được câu hỏi nào. Vui lòng kiểm tra định dạng file CSV.');
            }

            toast.success(`Đã import ${created} câu hỏi${skipped ? `, bỏ qua ${skipped} dòng lỗi` : ''}.`);
            if (errors.length) {
                toast.info(errors.slice(0, 3).join(' '), { autoClose: 9000 });
            }
            loadQuestions(1);
        } catch (e) {
            toast.error(e.message || 'Import thất bại.');
        } finally {
            setImporting(false);
            event.target.value = '';
        }
    };

    return (
        <div>
            <div className="teacher-heading teacher-heading--question-bank">
                <div className="teacher-heading-text">
                    <h2>Ngân hàng câu hỏi</h2>
                    <p>Quản lý và tổ chức kho câu hỏi trắc nghiệm của bạn.</p>
                </div>
                <input ref={importInputRef} type="file" accept=".csv,.txt,text/csv" onChange={handleImportFile} hidden />
                <div className="teacher-question-actions">
                    <div className="teacher-question-actions__secondary">
                        <button className="teacher-btn-secondary" onClick={() => setShowAiForm(true)}>
                            <Sparkles size={16} />
                            AI sinh câu hỏi
                        </button>
                        <button className="teacher-btn-secondary" onClick={() => importInputRef.current?.click()} disabled={importing}>
                            {importing ? <Loader2 size={16} className="teacher-spin" /> : <UploadCloud size={16} />}
                            Import CSV
                        </button>
                        <button className="teacher-btn-secondary" onClick={() => setShowCategoryForm(true)}>
                            + Danh mục cá nhân
                        </button>
                    </div>
                    <button className="teacher-btn-primary" onClick={() => { setEditData(null); setShowForm(true); }}>
                        + Thêm Câu Hỏi
                    </button>
                </div>
            </div>

            <div className="teacher-stats teacher-stats--question-bank">
                <div className="teacher-stat-card">
                    <div className="teacher-stat-card__info">
                        <div className="teacher-stat-card__label">TỔNG SỐ CÂU HỎI</div>
                        <div className="teacher-stat-card__value">{pagination.total}</div>
                    </div>
                    <div className="teacher-stat-card__icon icon-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" /></svg></div>
                </div>
                <div className="teacher-stat-card">
                    <div className="teacher-stat-card__info">
                        <div className="teacher-stat-card__label">DANH MỤC</div>
                        <div className="teacher-stat-card__value">{questionStats.categoryCount}</div>
                    </div>
                    <div className="teacher-stat-card__icon icon-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7a2 2 0 012-2h5l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" /></svg></div>
                </div>
                <div className="teacher-stat-card">
                    <div className="teacher-stat-card__info">
                        <div className="teacher-stat-card__label">CẦN BỔ SUNG</div>
                        <div className="teacher-stat-card__value">{questionStats.needsCompletion}</div>
                    </div>
                    <div className="teacher-stat-card__icon icon-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg></div>
                </div>
            </div>

            <div className="qbank-filters qbank-filters--compact">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                <span className="qbank-filters__label">Bộ lọc</span>
                <div className="qbank-search qbank-search--question">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
                    <input type="search" placeholder="Tìm kiếm câu hỏi..." value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} />
                </div>
                <select className="qbank-select" value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}>
                    <option value="all">Mọi danh mục</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{getCategoryLabel(c)}</option>)}
                </select>
                <select className="qbank-select" value={filters.difficulty} onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}>
                    <option value="all">Mọi độ khó</option>
                    <option value="easy">Dễ</option>
                    <option value="medium">Trung bình</option>
                    <option value="hard">Khó</option>
                </select>
            </div>

            <div className="qbank-table-container">
                <table className="qbank-table">
                    <thead>
                        <tr>
                            <th>Nội dung câu hỏi</th>
                            <th>Danh mục</th>
                            <th>Độ khó</th>
                            <th>Loại</th>
                            <th>Thao tác</th>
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
                            questions.map((q) => (
                                <tr key={q.id}>
                                    <td>
                                        <div className="qbank-table__content" title={q.content}>{q.content}</div>
                                        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4, fontWeight: 500 }}>ID: Q-{q.id.toString().padStart(4, '0')}</div>
                                    </td>
                                    <td className="qbank-table__cat">{q.categoryName}</td>
                                    <td>
                                        <span className={`qbank-diff qbank-diff--${q.difficulty}`}>
                                            {diffLabel[q.difficulty] || q.difficulty}
                                        </span>
                                    </td>
                                    <td style={{ color: '#64748b' }}>Trắc nghiệm</td>
                                    <td>
                                        <div className="qbank-actions">
                                            <button onClick={() => handleEdit(q.id)}>Sửa</button>
                                            <button onClick={() => handleClone(q.id)} disabled={cloningId === q.id}>
                                                <Copy size={13} />
                                                {cloningId === q.id ? 'Đang nhân bản...' : 'Nhân bản'}
                                            </button>
                                            <button className="is-danger" onClick={() => handleDelete(q)}>Xóa</button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
                <div className="qbank-pagination">
                    <span>Đang hiển thị {questions.length} / {pagination.total} câu hỏi</span>
                    <div>
                        <button disabled={pagination.page <= 1} onClick={() => loadQuestions(pagination.page - 1)}>Trước</button>
                        <span style={{ padding: '6px 12px', fontSize: 14, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center' }}>{pagination.page} / {pagination.totalPages}</span>
                        <button disabled={pagination.page >= pagination.totalPages} onClick={() => loadQuestions(pagination.page + 1)}>Sau</button>
                    </div>
                </div>
            </div>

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
        </div>
    );
}
