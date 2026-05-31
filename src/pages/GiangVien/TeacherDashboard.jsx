import Joi from 'joi';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { AlertTriangle, BarChart3, ClipboardList, Copy, Eye, FileSpreadsheet, Loader2, Search, ShieldAlert, Sparkles, Target, TrendingUp, UploadCloud, Users, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { toBackendUrl } from '../../services/apiConfig';
import * as api from '../../services/teacherService';
import TeacherQuizWizard from './TeacherQuizWizard';
import './TeacherDashboard.css';

const tabs = [
    { id: 'overview', label: 'Tổng quan', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0h4' },
    { id: 'questions', label: 'Ngân hàng câu hỏi', icon: 'M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
    { id: 'quizzes', label: 'Quản lý bài thi', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
    { id: 'results', label: 'Báo cáo thống kê', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6m14 0v-10a2 2 0 00-2-2h-2a2 2 0 00-2 2v10m-6 0h12' },
    { id: 'profile', label: 'Hồ sơ', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
];

const diffLabel = { easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' };
const TEACHER_DEFAULT_PASSWORD = 'Teacher@123';
const violationMeta = {
    none: { label: 'Không có', className: 'none' },
    low: { label: 'Thấp', className: 'low' },
    medium: { label: 'Trung bình', className: 'medium' },
    high: { label: 'Cao', className: 'high' },
};
const securityEventLabel = {
    tab_switch: 'Rời tab',
    copy: 'Copy',
    paste: 'Paste',
    blocked_shortcut: 'Phím tắt',
    right_click: 'Chuột phải',
    fullscreen_exit: 'Thoát fullscreen',
    window_blur: 'Rời cửa sổ',
    window_focus: 'Quay lại cửa sổ',
};

function formatDuration(seconds = 0) {
    const safeSeconds = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(safeSeconds / 60);
    const rest = safeSeconds % 60;
    return `${minutes}p ${rest}s`;
}

function formatDateTime(value) {
    if (!value) return '--';
    return new Date(value).toLocaleString('vi-VN');
}

function ViolationBadge({ level = 'none' }) {
    const meta = violationMeta[level] || violationMeta.none;
    return <span className={`teacher-violation-badge teacher-violation-badge--${meta.className}`}>{meta.label}</span>;
}

const teacherProfileSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100).required().messages({
        'string.empty': 'Vui lòng nhập họ và tên.',
        'string.min': 'Họ và tên phải có ít nhất 2 ký tự.',
        'string.max': 'Họ và tên không được vượt quá 100 ký tự.',
        'any.required': 'Vui lòng nhập họ và tên.',
    }),
    phone: Joi.string().trim().pattern(/^0(3|5|7|8|9)\d{8}$/).allow('').messages({
        'string.pattern.base': 'Số điện thoại không hợp lệ. Vui lòng nhập 10 chữ số bắt đầu bằng 03, 05, 07, 08 hoặc 09.',
    }),
    bio: Joi.string().trim().max(500).allow('').messages({
        'string.max': 'Giới thiệu không được vượt quá 500 ký tự.',
    }),
    password: Joi.string().allow(''),
    newPassword: Joi.string().min(8).max(72).allow('').messages({
        'string.min': 'Mật khẩu mới cần tối thiểu 8 ký tự.',
        'string.max': 'Mật khẩu mới không được vượt quá 72 ký tự.',
    }),
    confirmPassword: Joi.any().valid(Joi.ref('newPassword')).when('newPassword', {
        is: Joi.string().min(1),
        then: Joi.required(),
        otherwise: Joi.allow(''),
    }).messages({
        'any.only': 'Mật khẩu xác nhận không khớp.',
        'any.required': 'Vui lòng xác nhận mật khẩu mới.',
    }),
});

function NavIcon({ d }) {
    return (
        <span className="teacher-sidebar__nav-icon">
            <svg viewBox="0 0 24 24"><path d={d} /></svg>
        </span>
    );
}

function TeacherState({ icon: Icon = Loader2, title, description, tone = 'neutral', spinning = false }) {
    return (
        <div className={`teacher-state teacher-state--${tone}`}>
            <Icon size={28} className={spinning ? 'teacher-spin' : ''} />
            <strong>{title}</strong>
            {description && <span>{description}</span>}
        </div>
    );
}

function removeVietnameseMarks(value = '') {
    return String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D');
}

function normalizeImportKey(value = '') {
    return removeVietnameseMarks(value)
        .replace(/^\uFEFF/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function countDelimiter(line, delimiter) {
    let count = 0;
    let quoted = false;

    for (let i = 0; i < line.length; i += 1) {
        const char = line[i];
        const next = line[i + 1];
        if (char === '"' && quoted && next === '"') {
            i += 1;
        } else if (char === '"') {
            quoted = !quoted;
        } else if (char === delimiter && !quoted) {
            count += 1;
        }
    }

    return count;
}

function detectCsvDelimiter(lines = []) {
    const sample = lines.slice(0, 5).join('\n');
    const candidates = [',', ';', '\t'];
    return candidates
        .map((delimiter) => ({ delimiter, count: countDelimiter(sample, delimiter) }))
        .sort((a, b) => b.count - a.count)[0]?.delimiter || ',';
}

function parseCsvLine(line, delimiter = ',') {
    const cells = [];
    let current = '';
    let quoted = false;

    for (let i = 0; i < line.length; i += 1) {
        const char = line[i];
        const next = line[i + 1];
        if (char === '"' && quoted && next === '"') {
            current += '"';
            i += 1;
        } else if (char === '"') {
            quoted = !quoted;
        } else if (char === delimiter && !quoted) {
            cells.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }

    cells.push(current.trim());
    return cells.map((cell, index) => (index === 0 ? cell.replace(/^\uFEFF/, '') : cell));
}

function getCorrectOptionIndexes(rawValue) {
    const tokens = String(rawValue || '1').split(/[|;,\s]+/).map((item) => item.trim().toUpperCase()).filter(Boolean);
    const indexes = tokens
        .map((token) => {
            if (/^[A-H]$/.test(token)) return token.charCodeAt(0) - 65;
            const numeric = Number(token);
            return Number.isFinite(numeric) ? numeric - 1 : -1;
        })
        .filter((index) => index >= 0);

    return indexes.length ? indexes : [0];
}

const importHeaderAliases = {
    content: ['content', 'question', 'question_text', 'question_content', 'noi_dung', 'cau_hoi', 'noi_dung_cau_hoi'],
    category: ['category', 'category_id', 'category_name', 'category_slug', 'danh_muc', 'mon_hoc', 'hoc_phan'],
    difficulty: ['difficulty', 'do_kho', 'muc_do'],
    topic: ['topic', 'chu_de'],
    correct: ['correct', 'correct_option', 'correct_answer', 'answer', 'dap_an_dung', 'dap_an', 'ket_qua'],
    explanation: ['explanation', 'explain', 'giai_thich', 'loi_giai', 'ghi_chu'],
};

function getHeaderMap(headerCells = []) {
    const normalized = headerCells.map(normalizeImportKey);
    const hasHeader = normalized.some((cell) => (
        importHeaderAliases.content.includes(cell) ||
        importHeaderAliases.correct.includes(cell) ||
        /^option_[a-h]$/.test(cell) ||
        /^dap_an_[a-h]$/.test(cell)
    ));

    if (!hasHeader) return null;

    const findAlias = (aliases) => normalized.findIndex((cell) => aliases.includes(cell));
    const optionIndexes = normalized
        .map((cell, index) => ({ cell, index }))
        .filter(({ cell }) => (
            /^option_?[a-h1-8]$/.test(cell) ||
            /^answer_?[a-h1-8]$/.test(cell) ||
            /^dap_an_?[a-h1-8]$/.test(cell) ||
            /^lua_chon_?[a-h1-8]$/.test(cell)
        ))
        .map(({ cell, index }) => {
            const suffix = cell.match(/(?:option|answer|dap_an|lua_chon)_?([a-h1-8])$/)?.[1] || '1';
            const originalIndex = /^[a-h]$/.test(suffix) ? suffix.charCodeAt(0) - 97 : Number(suffix) - 1;
            return { index, originalIndex };
        });

    return {
        content: findAlias(importHeaderAliases.content),
        category: findAlias(importHeaderAliases.category),
        difficulty: findAlias(importHeaderAliases.difficulty),
        topic: findAlias(importHeaderAliases.topic),
        correct: findAlias(importHeaderAliases.correct),
        explanation: findAlias(importHeaderAliases.explanation),
        optionIndexes,
    };
}

function normalizeDifficulty(value = '') {
    const raw = normalizeImportKey(value);
    if (['easy', 'de', 'dễ'].includes(raw)) return 'easy';
    if (['hard', 'kho', 'khó'].includes(raw)) return 'hard';
    return 'medium';
}

function buildImportPayload(cells, headerMap, resolveCategoryId) {
    const cell = (index) => (index >= 0 ? cells[index] : '');
    const content = headerMap ? cell(headerMap.content) : cells[0];
    const optionColumns = headerMap?.optionIndexes?.length
        ? headerMap.optionIndexes
        : [1, 2, 3, 4].map((index) => ({ index, originalIndex: index - 1 }));
    const optionEntries = optionColumns.map(({ index, originalIndex }) => ({
        text: cell(index),
        originalIndex,
    })).filter((option) => option.text);

    const correctRaw = headerMap ? cell(headerMap.correct) : cells[5];
    const correctIndexes = getCorrectOptionIndexes(correctRaw);
    const categoryId = resolveCategoryId(headerMap ? cell(headerMap.category) : cells[6]);
    const options = optionEntries.map((option) => ({
        option_text: option.text,
        is_correct: correctIndexes.includes(option.originalIndex),
    }));

    if (!options.some((option) => option.is_correct) && options.length) {
        options[0].is_correct = true;
    }

    return {
        content,
        category_id: categoryId,
        topic: headerMap ? cell(headerMap.topic) : '',
        difficulty: normalizeDifficulty(headerMap ? cell(headerMap.difficulty) : cells[7]),
        explanation: headerMap ? cell(headerMap.explanation) : cells.slice(8).join(', '),
        options,
    };
}

async function readCsvFileText(file) {
    const buffer = await file.arrayBuffer();
    const utf8Text = new TextDecoder('utf-8').decode(buffer);

    if (!utf8Text.includes('�')) return utf8Text;

    try {
        const legacyText = new TextDecoder('windows-1258').decode(buffer);
        return legacyText.includes('�') ? utf8Text : legacyText;
    } catch {
        return utf8Text;
    }
}

function getCategoryLabel(category) {
    const suffix = category.scope === 'teacher' || category.isPersonal ? ' (cá nhân)' : ' (hệ thống)';
    return `${category.name}${suffix}`;
}

/* ════════════════ OVERVIEW ════════════════ */
function OverviewPanel({ stats, recentQuizzes, onNavigate }) {
    const s = stats || {};
    const cards = [
        { label: 'TỔNG SỐ BÀI THI', value: s.quizzes, icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', tone: 'blue' },
        { label: 'HỌC VIÊN THAM GIA', value: s.students || 0, icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z', tone: 'green' },
        { label: 'NGÂN HÀNG CÂU HỎI', value: s.questions, icon: 'M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', tone: 'amber' },
        { label: 'ĐIỂM TRUNG BÌNH', value: `${s.avgScore || 0}%`, icon: 'M13 7h8m0 0v8m0-8l-8 8-4-4-6 6', tone: 'purple' },
    ];

    return (
        <div>
            <div className="teacher-heading">
                <div className="teacher-heading-text">
                    <h2>Tổng quan Dashboard</h2>
                    <p>Theo dõi hoạt động, quản lý bài thi và kết quả học viên của bạn.</p>
                </div>
                <button className="teacher-btn-primary" onClick={() => onNavigate('quizzes')}>
                    ➡ Chuyển tới Quản lý bài thi
                </button>
            </div>

            <div className="teacher-stats">
                {cards.map((c) => (
                    <div key={c.label} className="teacher-stat-card">
                        <div className="teacher-stat-card__info">
                            <div className="teacher-stat-card__label">{c.label}</div>
                            <div className="teacher-stat-card__value">{c.value ?? 0}</div>
                        </div>
                        <div className={`teacher-stat-card__icon icon-${c.tone}`}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={c.icon} /></svg>
                        </div>
                    </div>
                ))}
            </div>

            <div className="teacher-overview-grid">
                <div className="teacher-panel">
                    <div className="teacher-panel__head">
                        <h3>Bài thi gần đây</h3>
                        <a href="#viewall" style={{ fontSize: 13, color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}>Xem tất cả</a>
                    </div>
                    <div>
                        {(recentQuizzes || []).length === 0 ? (
                            <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', fontSize: 14 }}>Chưa có bài thi nào.</div>
                        ) : (recentQuizzes || []).map((q) => (
                            <div className="teacher-recent__row" key={q.id}>
                                <div className="teacher-recent__info">
                                    <strong>{q.title}</strong>
                                    <small>{q.categoryName} • {q.question_count} Câu hỏi • {q.attempts || 0} Lượt nộp</small>
                                </div>
                                <span className={`teacher-status teacher-status--${q.status}`}>
                                    {q.status === 'published' ? 'Đang mở' : q.status === 'draft' ? 'Nháp' : 'Đã đóng'}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
                
                <div className="teacher-panel" style={{ background: '#2563eb', color: '#fff', border: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 32 }}>
                    <div>
                        <h3 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 12px', color: '#fff' }}>Ngân hàng đề mẫu</h3>
                        <p style={{ fontSize: 14, opacity: 0.9, lineHeight: 1.5, margin: 0, color: '#e2e8f0' }}>Khám phá hơn 500+ câu hỏi trắc nghiệm đã được kiểm duyệt cho bài kiểm tra tiếp theo của bạn.</p>
                    </div>
                    <button style={{ alignSelf: 'flex-start', marginTop: 24, padding: '10px 24px', background: '#fff', color: '#2563eb', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer' }}>
                        Khám phá ngay
                    </button>
                </div>
            </div>
        </div>
    );
}

/* ════════════════ QUESTION FORM MODAL ════════════════ */
function QuestionFormModal({ editData, categories, onClose, onSaved }) {
    const isEdit = !!editData?.id;
    const [form, setForm] = useState({
        content: editData?.content || '',
        category_id: editData?.category_id || (categories[0]?.id || ''),
        topic: editData?.topic || '',
        difficulty: editData?.difficulty || 'medium',
        explanation: editData?.explanation || '',
    });
    const [options, setOptions] = useState(
        editData?.options?.length
            ? editData.options.map((o) => ({ text: o.option_text, correct: !!o.is_correct }))
            : [{ text: '', correct: true }, { text: '', correct: false }, { text: '', correct: false }, { text: '', correct: false }]
    );
    const [saving, setSaving] = useState(false);

    const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    const setOptionText = (i, text) => setOptions((arr) => arr.map((o, idx) => (idx === i ? { ...o, text } : o)));
    const toggleCorrect = (i) => setOptions((arr) => arr.map((o, idx) => (idx === i ? { ...o, correct: !o.correct } : o)));
    const removeOption = (i) => setOptions((arr) => arr.filter((_, idx) => idx !== i));
    const addOption = () => setOptions((arr) => [...arr, { text: '', correct: false }]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.content.trim()) { toast.error('Nội dung câu hỏi không được để trống.'); return; }
        const validOpts = options.filter((o) => o.text.trim());
        if (validOpts.length < 2) { toast.error('Cần ít nhất 2 đáp án.'); return; }
        if (!validOpts.some((o) => o.correct)) { toast.error('Phải chọn ít nhất 1 đáp án đúng.'); return; }

        setSaving(true);
        try {
            const payload = { ...form, options: validOpts.map((o) => ({ option_text: o.text.trim(), is_correct: o.correct })) };
            if (isEdit) {
                await api.updateQuestion(editData.id, payload);
                toast.success('Cập nhật thành công!');
            } else {
                await api.createQuestion(payload);
                toast.success('Thêm mới thành công!');
            }
            onSaved();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="qform-modal">
                <div className="qform-modal__head">
                    <h2>{isEdit ? 'Sửa Câu Hỏi' : 'Thêm Câu Hỏi Mới'}</h2>
                    <button onClick={onClose} aria-label="Đóng">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                    </button>
                </div>
                <form className="qform-modal__body" onSubmit={handleSubmit}>
                    <div className="qform-field">
                        <label>Nội dung câu hỏi *</label>
                        <textarea name="content" value={form.content} onChange={handleChange} placeholder="Nhập nội dung câu hỏi..." />
                    </div>
                    <div className="qform-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                        <div className="qform-field">
                            <label>Danh mục *</label>
                            <select name="category_id" value={form.category_id} onChange={handleChange}>
                                {categories.map((c) => <option key={c.id} value={c.id}>{getCategoryLabel(c)}</option>)}
                            </select>
                        </div>
                        <div className="qform-field">
                            <label>Độ khó</label>
                            <select name="difficulty" value={form.difficulty} onChange={handleChange}>
                                <option value="easy">Dễ</option>
                                <option value="medium">Trung bình</option>
                                <option value="hard">Khó</option>
                            </select>
                        </div>
                    </div>
                    
                    <div className="qform-field" style={{ marginTop: 12 }}>
                        <label>Đáp án * <span style={{ fontWeight: 400, color: '#64748b', fontSize: 12 }}>(Tick vào đáp án đúng)</span></label>
                        {options.map((opt, i) => (
                            <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
                                <input type="checkbox" checked={opt.correct} onChange={() => toggleCorrect(i)} style={{ width: 22, height: 22, accentColor: '#2563eb' }} title="Đánh dấu đáp án đúng" />
                                <input type="text" value={opt.text} onChange={(e) => setOptionText(i, e.target.value)} placeholder={`Đáp án ${i + 1}`} style={{ flex: 1, padding: '12px 16px', border: '1px solid #e2e8f0', borderRadius: 10 }} />
                                {options.length > 2 && (
                                    <button type="button" onClick={() => removeOption(i)} style={{ padding: 10, background: '#f1f5f9', border: 'none', borderRadius: 8, color: '#64748b', cursor: 'pointer' }} title="Xóa">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                                    </button>
                                )}
                            </div>
                        ))}
                        {options.length < 8 && (
                            <button type="button" onClick={addOption} style={{ marginTop: 8, padding: '10px 16px', background: 'transparent', border: '2px dashed #cbd5e1', borderRadius: 8, color: '#64748b', cursor: 'pointer', fontWeight: 600 }}>+ Thêm đáp án</button>
                        )}
                    </div>
                    
                    <div className="qform-actions">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Hủy</button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu Câu Hỏi'}</button>
                    </div>
                </form>
            </div>
        </div>
    );
}

function TeacherCategoryModal({ onClose, onCreated }) {
    const [form, setForm] = useState({ name: '', description: '', icon: '', color: '#059669' });
    const [saving, setSaving] = useState(false);

    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!form.name.trim()) {
            toast.error('Vui lòng nhập tên danh mục.');
            return;
        }

        setSaving(true);
        try {
            const result = await api.createCategory(form);
            toast.success(result.message || 'Đã tạo danh mục cá nhân.');
            onCreated(result.data);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="qform-modal" style={{ maxWidth: 560 }}>
                <div className="qform-modal__head">
                    <h2>Tạo danh mục cá nhân</h2>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                    </button>
                </div>
                <form className="qform-modal__body" onSubmit={handleSubmit}>
                    <div className="qform-field">
                        <label>Tên danh mục *</label>
                        <input value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="VD: Triết học Mác-Lênin" />
                    </div>
                    <div className="qform-field">
                        <label>Mô tả</label>
                        <textarea value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Mô tả ngắn về học phần hoặc nhóm kiến thức..." />
                    </div>
                    <div className="qform-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                        <div className="qform-field">
                            <label>Ký hiệu</label>
                            <input value={form.icon} onChange={(event) => update('icon', event.target.value)} placeholder="VD: TH" maxLength={12} />
                        </div>
                        <div className="qform-field">
                            <label>Màu</label>
                            <input type="color" value={form.color} onChange={(event) => update('color', event.target.value)} />
                        </div>
                    </div>
                    <div className="qform-actions">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Hủy</button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={saving}>{saving ? 'Đang tạo...' : 'Tạo danh mục'}</button>
                    </div>
                </form>
            </div>
        </div>
    );
}

function AiQuestionModal({ categories, onClose, onSaved }) {
    const [form, setForm] = useState({
        category_id: categories[0]?.id || '',
        difficulty: 'medium',
        count: 5,
        sourceText: '',
    });
    const [drafts, setDrafts] = useState([]);
    const [generating, setGenerating] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!form.category_id && categories[0]?.id) {
            setForm((current) => ({ ...current, category_id: categories[0].id }));
        }
    }, [categories, form.category_id]);

    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    const handleGenerate = async (event) => {
        event.preventDefault();
        if (!form.category_id) {
            toast.error('Vui lòng chọn danh mục trước khi sinh câu hỏi.');
            return;
        }
        if (form.sourceText.trim().length < 80) {
            toast.error('Nội dung đầu vào cần tối thiểu 80 ký tự.');
            return;
        }

        setGenerating(true);
        try {
            const result = await api.generateQuestionsWithAI({
                ...form,
                category_id: Number(form.category_id),
                count: Number(form.count) || 5,
                sourceText: form.sourceText.trim(),
            });
            setDrafts(result.data || []);
            toast.success(result.message || 'Đã sinh câu hỏi nháp.');
        } catch (error) {
            toast.error(error.message);
        } finally {
            setGenerating(false);
        }
    };

    const handleSaveDrafts = async () => {
        if (!drafts.length) {
            toast.error('Chưa có câu hỏi nháp để lưu.');
            return;
        }

        setSaving(true);
        try {
            for (const draft of drafts) {
                await api.createQuestion({
                    content: draft.content,
                    category_id: Number(form.category_id),
                    topic: draft.topic || '',
                    difficulty: draft.difficulty || form.difficulty,
                    explanation: draft.explanation || '',
                    options: (draft.options || []).map((option) => ({
                        option_text: option.option_text || option.text,
                        is_correct: !!option.is_correct,
                    })),
                });
            }
            toast.success(`Đã lưu ${drafts.length} câu hỏi vào ngân hàng.`);
            onSaved();
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="qform-modal aiq-modal">
                <div className="qform-modal__head">
                    <h2>AI sinh câu hỏi</h2>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                    </button>
                </div>
                <form className="qform-modal__body" onSubmit={handleGenerate}>
                    <div className="qform-row aiq-form-grid">
                        <div className="qform-field">
                            <label>Danh mục *</label>
                            <select value={form.category_id} onChange={(event) => update('category_id', event.target.value)}>
                                {categories.map((category) => (
                                    <option key={category.id} value={category.id}>{getCategoryLabel(category)}</option>
                                ))}
                            </select>
                        </div>
                        <div className="qform-field">
                            <label>Số câu</label>
                            <input type="number" min="1" max="10" value={form.count} onChange={(event) => update('count', event.target.value)} />
                        </div>
                        <div className="qform-field">
                            <label>Độ khó</label>
                            <select value={form.difficulty} onChange={(event) => update('difficulty', event.target.value)}>
                                <option value="easy">Dễ</option>
                                <option value="medium">Trung bình</option>
                                <option value="hard">Khó</option>
                            </select>
                        </div>
                    </div>

                    <div className="qform-field">
                        <label>Nội dung tài liệu / bài giảng *</label>
                        <textarea
                            value={form.sourceText}
                            onChange={(event) => update('sourceText', event.target.value)}
                            rows="7"
                            placeholder="Dán đoạn giáo trình, ghi chú bài giảng hoặc nội dung cần tạo câu hỏi..."
                        />
                    </div>

                    <div className="aiq-actions">
                        <button type="submit" className="qform-btn qform-btn--save" disabled={generating}>
                            {generating ? <Loader2 size={16} className="teacher-spin" /> : <Sparkles size={16} />}
                            {generating ? 'Đang sinh...' : 'Sinh câu hỏi nháp'}
                        </button>
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={handleSaveDrafts} disabled={saving || !drafts.length}>
                            {saving ? 'Đang lưu...' : 'Lưu vào ngân hàng'}
                        </button>
                    </div>

                    {drafts.length > 0 && (
                        <div className="aiq-draft-list">
                            {drafts.map((draft, index) => (
                                <div className="aiq-draft-card" key={`${draft.content}-${index}`}>
                                    <div className="aiq-draft-card__head">
                                        <span>Câu {index + 1}</span>
                                        <small>{diffLabel[draft.difficulty] || draft.difficulty}</small>
                                    </div>
                                    <strong>{draft.content}</strong>
                                    <ol>
                                        {(draft.options || []).map((option, optionIndex) => (
                                            <li key={`${option.option_text}-${optionIndex}`} className={option.is_correct ? 'is-correct' : ''}>
                                                {option.option_text}
                                            </li>
                                        ))}
                                    </ol>
                                    {draft.explanation && <p>{draft.explanation}</p>}
                                </div>
                            ))}
                        </div>
                    )}
                </form>
            </div>
        </div>
    );
}

/* ════════════════ QUESTION BANK ════════════════ */
const AI_CONTENT_LIMIT = 8000;
const AI_QUESTION_MAX = 10;

function cleanAIText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

function normalizeAIDraft(question = {}, index = 0, fallbackDifficulty = 'medium') {
    const sourceOptions = Array.isArray(question.options) ? question.options.slice(0, 4) : [];
    while (sourceOptions.length < 4) {
        sourceOptions.push({ optionText: '' });
    }

    const firstCorrect = sourceOptions.findIndex((option) => Boolean(option.isCorrect ?? option.is_correct ?? option.correct));
    const correctIndex = firstCorrect >= 0 ? firstCorrect : 0;

    return {
        tempId: question.tempId || `ai-${Date.now()}-${index}`,
        selected: true,
        questionText: question.questionText || question.content || '',
        difficulty: ['easy', 'medium', 'hard'].includes(question.difficulty) ? question.difficulty : fallbackDifficulty,
        explanation: question.explanation || '',
        options: sourceOptions.map((option, optionIndex) => ({
            optionText: option.optionText || option.option_text || option.text || '',
            isCorrect: optionIndex === correctIndex,
        })),
    };
}

function validateAIDraft(draft) {
    if (!cleanAIText(draft.questionText)) return 'Câu hỏi chưa có nội dung.';
    if (!['easy', 'medium', 'hard'].includes(draft.difficulty)) return 'Độ khó không hợp lệ.';
    if (!Array.isArray(draft.options) || draft.options.length !== 4) return 'Mỗi câu cần đúng 4 lựa chọn.';
    if (draft.options.some((option) => !cleanAIText(option.optionText))) return 'Không được để trống lựa chọn.';
    if (draft.options.filter((option) => option.isCorrect).length !== 1) return 'Cần chọn đúng 1 đáp án đúng.';
    return '';
}

function AiQuestionModalV2({ categories, onClose, onSaved }) {
    const [form, setForm] = useState({
        category_id: categories[0]?.id || '',
        topic: '',
        difficulty: 'medium',
        count: 5,
        sourceText: '',
    });
    const [drafts, setDrafts] = useState([]);
    const [providerInfo, setProviderInfo] = useState(null);
    const [generating, setGenerating] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!form.category_id && categories[0]?.id) {
            setForm((current) => ({ ...current, category_id: categories[0].id }));
        }
    }, [categories, form.category_id]);

    const selectedCount = drafts.filter((draft) => draft.selected).length;
    const draftErrors = useMemo(() => {
        const errors = {};
        drafts.forEach((draft) => {
            const error = validateAIDraft(draft);
            if (error) errors[draft.tempId] = error;
        });
        return errors;
    }, [drafts]);

    const canGenerate = Boolean(form.category_id && form.sourceText.trim().length >= 80 && !generating);
    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
    const updateDraft = (tempId, patch) => setDrafts((current) => current.map((draft) => (draft.tempId === tempId ? { ...draft, ...patch } : draft)));
    const updateDraftOption = (tempId, optionIndex, optionText) => {
        setDrafts((current) => current.map((draft) => {
            if (draft.tempId !== tempId) return draft;
            return {
                ...draft,
                options: draft.options.map((option, index) => (index === optionIndex ? { ...option, optionText } : option)),
            };
        }));
    };
    const setCorrectOption = (tempId, optionIndex) => {
        setDrafts((current) => current.map((draft) => {
            if (draft.tempId !== tempId) return draft;
            return {
                ...draft,
                options: draft.options.map((option, index) => ({ ...option, isCorrect: index === optionIndex })),
            };
        }));
    };

    const handleGenerate = async (event) => {
        event?.preventDefault();
        if (!form.category_id) {
            toast.error('Vui lòng chọn danh mục trước khi sinh câu hỏi.');
            return;
        }
        if (form.sourceText.trim().length < 80) {
            toast.error('Nội dung bài học quá ngắn. Vui lòng cung cấp thêm thông tin để AI tạo câu hỏi chất lượng hơn.');
            return;
        }

        setGenerating(true);
        setProviderInfo(null);
        try {
            const result = await api.generateQuestionsWithAI({
                categoryId: Number(form.category_id),
                topic: form.topic.trim(),
                difficulty: form.difficulty,
                questionCount: Number(form.count) || 5,
                content: form.sourceText.trim(),
            });
            const generated = result.questions || result.data || [];
            setDrafts(generated.map((question, index) => normalizeAIDraft(question, index, form.difficulty)));
            setProviderInfo({ provider: result.provider || result.meta?.provider, warning: result.warning });
            if (result.provider === 'local-draft' || result.warning) {
                toast.warning(result.warning || 'Hệ thống đang dùng bộ tạo câu hỏi nháp cục bộ.');
            } else {
                toast.success(result.message || 'Đã sinh câu hỏi nháp.');
            }
        } catch (error) {
            toast.error(error.message || 'Không thể sinh câu hỏi bằng AI lúc này. Vui lòng thử lại sau.');
        } finally {
            setGenerating(false);
        }
    };

    const handleSaveDrafts = async () => {
        const selectedDrafts = drafts.filter((draft) => draft.selected);
        if (!selectedDrafts.length) {
            toast.error('Vui lòng chọn ít nhất 1 câu hỏi để lưu.');
            return;
        }

        const firstInvalid = selectedDrafts.find((draft) => validateAIDraft(draft));
        if (firstInvalid) {
            toast.error(validateAIDraft(firstInvalid));
            return;
        }

        setSaving(true);
        try {
            const result = await api.bulkCreateQuestions({
                categoryId: Number(form.category_id),
                topic: form.topic.trim(),
                questions: selectedDrafts.map((draft) => ({
                    questionText: draft.questionText.trim(),
                    difficulty: draft.difficulty,
                    explanation: draft.explanation.trim(),
                    options: draft.options.map((option) => ({
                        optionText: option.optionText.trim(),
                        isCorrect: !!option.isCorrect,
                    })),
                })),
            });
            toast.success(result.message || `Đã lưu ${selectedDrafts.length} câu hỏi vào ngân hàng.`);
            onSaved();
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="qform-modal aiq-modal aiq-modal--v2">
                <div className="qform-modal__head aiq-head">
                    <div>
                        <h2>AI sinh câu hỏi</h2>
                        <p>Tạo câu hỏi nháp từ nội dung bài học, giảng viên kiểm tra trước khi lưu.</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={20} />
                    </button>
                </div>

                <form className="qform-modal__body aiq-body" onSubmit={handleGenerate}>
                    <div className="aiq-helper">
                        Dán nội dung bài giảng, giáo trình hoặc ghi chú. AI sẽ tạo câu hỏi nháp để giảng viên kiểm tra trước khi lưu.
                    </div>

                    <div className="aiq-form-grid aiq-form-grid--v2">
                        <div className="qform-field">
                            <label>Danh mục câu hỏi *</label>
                            <select value={form.category_id} onChange={(event) => update('category_id', event.target.value)}>
                                {categories.map((category) => (
                                    <option key={category.id} value={category.id}>{getCategoryLabel(category)}</option>
                                ))}
                            </select>
                        </div>
                        <div className="qform-field">
                            <label>Số câu *</label>
                            <input type="number" min="1" max={AI_QUESTION_MAX} value={form.count} onChange={(event) => update('count', event.target.value)} />
                        </div>
                        <div className="qform-field">
                            <label>Độ khó *</label>
                            <select value={form.difficulty} onChange={(event) => update('difficulty', event.target.value)}>
                                <option value="easy">Dễ</option>
                                <option value="medium">Trung bình</option>
                                <option value="hard">Khó</option>
                            </select>
                        </div>
                    </div>

                    <div className="qform-field">
                        <label>Chủ đề / tiêu đề bài học</label>
                        <input value={form.topic} onChange={(event) => update('topic', event.target.value)} placeholder="VD: SQL JOIN, Chủ nghĩa duy vật biện chứng..." />
                    </div>

                    <div className="qform-field aiq-source-field">
                        <div className="aiq-label-row">
                            <label>Nội dung tài liệu / bài giảng *</label>
                            <span>{form.sourceText.length}/{AI_CONTENT_LIMIT}</span>
                        </div>
                        <textarea
                            value={form.sourceText}
                            onChange={(event) => update('sourceText', event.target.value.slice(0, AI_CONTENT_LIMIT))}
                            rows="8"
                            placeholder="Dán đoạn giáo trình, ghi chú bài giảng hoặc nội dung cần tạo câu hỏi..."
                        />
                    </div>

                    <div className="aiq-actions aiq-actions--inline">
                        <button type="submit" className="qform-btn qform-btn--save" disabled={!canGenerate}>
                            {generating ? <Loader2 size={16} className="teacher-spin" /> : <Sparkles size={16} />}
                            {generating ? 'Đang sinh câu hỏi...' : 'Sinh câu hỏi nháp'}
                        </button>
                        {providerInfo?.provider && (
                            <span className={`aiq-provider aiq-provider--${providerInfo.provider === 'gemini' ? 'gemini' : 'fallback'}`}>
                                {providerInfo.provider === 'gemini' ? 'Gemini' : 'Local draft'}
                            </span>
                        )}
                    </div>

                    {providerInfo?.warning && (
                        <div className="aiq-warning">
                            {providerInfo.warning} Vui lòng kiểm tra lại nội dung trước khi lưu.
                        </div>
                    )}

                    {drafts.length > 0 && (
                        <div className="aiq-draft-list aiq-draft-list--editable">
                            <div className="aiq-draft-summary">
                                <strong>{drafts.length} câu hỏi nháp</strong>
                                <span>Đã chọn {selectedCount} câu để lưu</span>
                            </div>
                            {drafts.map((draft, index) => (
                                <div className={`aiq-draft-card aiq-draft-card--edit ${!draft.selected ? 'is-muted' : ''}`} key={draft.tempId}>
                                    <div className="aiq-draft-card__head">
                                        <label className="aiq-check">
                                            <input
                                                type="checkbox"
                                                checked={draft.selected}
                                                onChange={(event) => updateDraft(draft.tempId, { selected: event.target.checked })}
                                            />
                                            <span>Câu {index + 1}</span>
                                        </label>
                                        <div>
                                            <select value={draft.difficulty} onChange={(event) => updateDraft(draft.tempId, { difficulty: event.target.value })}>
                                                <option value="easy">Dễ</option>
                                                <option value="medium">Trung bình</option>
                                                <option value="hard">Khó</option>
                                            </select>
                                            <button type="button" onClick={() => setDrafts((current) => current.filter((item) => item.tempId !== draft.tempId))} aria-label="Xóa câu">
                                                <X size={15} />
                                            </button>
                                        </div>
                                    </div>

                                    <textarea
                                        className="aiq-question-input"
                                        value={draft.questionText}
                                        onChange={(event) => updateDraft(draft.tempId, { questionText: event.target.value })}
                                        rows="2"
                                    />

                                    <div className="aiq-options-edit">
                                        {draft.options.map((option, optionIndex) => (
                                            <label key={`${draft.tempId}-${optionIndex}`}>
                                                <input
                                                    type="radio"
                                                    name={`correct-${draft.tempId}`}
                                                    checked={option.isCorrect}
                                                    onChange={() => setCorrectOption(draft.tempId, optionIndex)}
                                                />
                                                <span>{String.fromCharCode(65 + optionIndex)}</span>
                                                <input
                                                    value={option.optionText}
                                                    onChange={(event) => updateDraftOption(draft.tempId, optionIndex, event.target.value)}
                                                    placeholder={`Lựa chọn ${optionIndex + 1}`}
                                                />
                                            </label>
                                        ))}
                                    </div>

                                    <textarea
                                        className="aiq-explain-input"
                                        value={draft.explanation}
                                        onChange={(event) => updateDraft(draft.tempId, { explanation: event.target.value })}
                                        rows="2"
                                        placeholder="Giải thích ngắn cho đáp án đúng..."
                                    />

                                    {draftErrors[draft.tempId] && <div className="aiq-card-error">{draftErrors[draft.tempId]}</div>}
                                </div>
                            ))}
                        </div>
                    )}
                </form>

                <div className="qform-actions aiq-footer">
                    <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Đóng</button>
                    <button type="button" className="qform-btn qform-btn--cancel" onClick={handleGenerate} disabled={!canGenerate}>
                        Sinh lại
                    </button>
                    <button type="button" className="qform-btn qform-btn--save" onClick={handleSaveDrafts} disabled={saving || selectedCount === 0}>
                        {saving ? 'Đang lưu...' : `Lưu câu đã chọn (${selectedCount})`}
                    </button>
                </div>
            </div>
        </div>
    );
}

function QuestionBankPanel() {
    const [questions, setQuestions] = useState([]);
    const [categories, setCategories] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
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

    const handleDelete = async (id) => {
        if (!window.confirm('Bạn có chắc muốn xóa câu hỏi này?')) return;
        try {
            await api.deleteQuestion(id);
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
            <div className="teacher-heading">
                <div className="teacher-heading-text">
                    <h2>Ngân hàng câu hỏi</h2>
                    <p>Quản lý và tổ chức kho câu hỏi trắc nghiệm của bạn.</p>
                </div>
                <input ref={importInputRef} type="file" accept=".csv,.txt,text/csv" onChange={handleImportFile} hidden />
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
                <button className="teacher-btn-primary" onClick={() => { setEditData(null); setShowForm(true); }}>
                    + Thêm Câu Hỏi
                </button>
            </div>

            <div className="teacher-stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 24 }}>
                <div className="teacher-stat-card">
                    <div className="teacher-stat-card__info">
                        <div className="teacher-stat-card__label">TỔNG SỐ CÂU HỎI</div>
                        <div className="teacher-stat-card__value">{pagination.total}</div>
                    </div>
                    <div className="teacher-stat-card__icon icon-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" /></svg></div>
                </div>
                <div className="teacher-stat-card">
                    <div className="teacher-stat-card__info">
                        <div className="teacher-stat-card__label">ĐÃ KIỂM DUYỆT</div>
                        <div className="teacher-stat-card__value">{Math.floor(pagination.total * 0.8)}</div>
                    </div>
                    <div className="teacher-stat-card__icon icon-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div>
                </div>
                <div className="teacher-stat-card">
                    <div className="teacher-stat-card__info">
                        <div className="teacher-stat-card__label">CẦN XEM LẠI</div>
                        <div className="teacher-stat-card__value">{Math.floor(pagination.total * 0.2)}</div>
                    </div>
                    <div className="teacher-stat-card__icon icon-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div>
                </div>
            </div>

            <div className="qbank-filters">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                <span style={{ fontSize: 14, fontWeight: 600, color: '#334155' }}>Bộ lọc</span>
                <div className="qbank-search" style={{ marginLeft: 'auto', flex: 0, minWidth: 250 }}>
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
                                            <button className="is-danger" onClick={() => handleDelete(q.id)}>Xóa</button>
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
/* ════════════════ QUIZ FORM MODAL ════════════════ */
function QuizFormModal({ editData, categories, onClose, onSaved }) {
    const isEdit = !!editData?.id;
    const [form, setForm] = useState({
        title: editData?.title || '',
        description: editData?.description || '',
        category_id: editData?.category_id || (categories[0]?.id || ''),
        difficulty: editData?.difficulty || 'medium',
        duration: editData?.duration || 20,
        passing_score: editData?.passing_score || 60,
        status: editData?.status || 'draft',
    });
    
    // Settings state
    const initialSettings = editData?.settings || {};
    const [settings, setSettings] = useState({
        shuffle_questions: initialSettings.shuffle_questions !== undefined ? !!initialSettings.shuffle_questions : false,
        shuffle_options: initialSettings.shuffle_options !== undefined ? !!initialSettings.shuffle_options : false,
        max_attempts: initialSettings.max_attempts || 0,
        show_explanation: initialSettings.show_explanation !== undefined ? !!initialSettings.show_explanation : true,
    });

    const [saving, setSaving] = useState(false);

    const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    const handleSettingsChange = (e) => {
        const value = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
        setSettings((s) => ({ ...s, [e.target.name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.title.trim()) { toast.error('Tên bài thi không được để trống.'); return; }
        
        const payload = { ...form, settings };

        setSaving(true);
        try {
            if (isEdit) {
                await api.updateQuiz(editData.id, payload);
                toast.success('Cập nhật thành công!');
            } else {
                await api.createQuiz(payload);
                toast.success('Tạo bài thi thành công!');
            }
            onSaved();
        } catch (err) { toast.error(err.message); }
        finally { setSaving(false); }
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="qform-modal">
                <div className="qform-modal__head">
                    <h2>{isEdit ? 'Sửa Bài Thi' : 'Thêm Bài Thi Mới'}</h2>
                    <button onClick={onClose}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg></button>
                </div>
                <form className="qform-modal__body" onSubmit={handleSubmit}>
                    <div className="qform-field">
                        <label>Tên bài thi *</label>
                        <input type="text" name="title" value={form.title} onChange={handleChange} placeholder="VD: Kiểm tra cuối kỳ môn Toán" />
                    </div>
                    <div className="qform-field">
                        <label>Mô tả ngắn</label>
                        <textarea name="description" value={form.description} onChange={handleChange} placeholder="Mô tả về bài thi..." rows="2" />
                    </div>
                    <div className="qform-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                        <div className="qform-field">
                            <label>Danh mục *</label>
                            <select name="category_id" value={form.category_id} onChange={handleChange}>
                                {categories.map((c) => <option key={c.id} value={c.id}>{getCategoryLabel(c)}</option>)}
                            </select>
                        </div>
                        <div className="qform-field">
                            <label>Trạng thái</label>
                            <select name="status" value={form.status} onChange={handleChange}>
                                <option value="draft">Bản nháp</option>
                                <option value="published">Công khai (Đang mở)</option>
                                <option value="archived">Đã đóng</option>
                            </select>
                        </div>
                    </div>
                    <div className="qform-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20 }}>
                        <div className="qform-field">
                            <label>Độ khó</label>
                            <select name="difficulty" value={form.difficulty} onChange={handleChange}>
                                <option value="easy">Dễ</option>
                                <option value="medium">Trung bình</option>
                                <option value="hard">Khó</option>
                            </select>
                        </div>
                        <div className="qform-field">
                            <label>Thời gian (phút)</label>
                            <input type="number" name="duration" value={form.duration} onChange={handleChange} min="1" max="180" />
                        </div>
                        <div className="qform-field">
                            <label>Điểm đỗ (%)</label>
                            <input type="number" name="passing_score" value={form.passing_score} onChange={handleChange} min="1" max="100" />
                        </div>
                    </div>
                    
                    <div style={{ marginTop: 24, borderTop: '1px solid #e2e8f0', paddingTop: 20 }}>
                        <h3 style={{ fontSize: 14, fontWeight: 700, color: '#1e293b', marginBottom: 16 }}>⚙️ Cài đặt bài thi</h3>
                        <div className="qform-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
                                <input type="checkbox" name="shuffle_questions" checked={settings.shuffle_questions} onChange={handleSettingsChange} style={{ width: 16, height: 16 }} />
                                Trộn thứ tự câu hỏi
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
                                <input type="checkbox" name="shuffle_options" checked={settings.shuffle_options} onChange={handleSettingsChange} style={{ width: 16, height: 16 }} />
                                Trộn thứ tự đáp án
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
                                <input type="checkbox" name="show_explanation" checked={settings.show_explanation} onChange={handleSettingsChange} style={{ width: 16, height: 16 }} />
                                Cho phép học viên xem giải thích
                            </label>
                            <div className="qform-field" style={{ marginBottom: 0 }}>
                                <label>Giới hạn số lượt thi (0 = Không giới hạn)</label>
                                <input type="number" name="max_attempts" value={settings.max_attempts} onChange={handleSettingsChange} min="0" />
                            </div>
                        </div>
                    </div>

                    <div className="qform-actions" style={{ marginTop: 32 }}>
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Hủy</button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={saving}>
                            {saving ? 'Đang lưu...' : 'Lưu Bài Thi'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

/* ════════════════ QUIZ QUESTIONS MODAL (SELECT FROM BANK) ════════════════ */
function QuizQuestionsModal({ quiz, onClose }) {
    const [allQuestions, setAllQuestions] = useState([]);
    const [selectedIds, setSelectedIds] = useState(new Set());
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const fetchAll = async () => {
            try {
                // Fetch all questions for teacher (using a large limit for UI simplicity)
                const qRes = await api.getQuestions({ limit: 1000 });
                setAllQuestions(qRes.data || []);
                // Fetch current quiz questions
                const quizRes = await api.getQuiz(quiz.id);
                const currentQIds = (quizRes.data.questions || []).map(q => q.id);
                setSelectedIds(new Set(currentQIds));
            } catch (e) { toast.error(e.message); }
            finally { setLoading(false); }
        };
        fetchAll();
    }, [quiz.id]);

    const handleToggle = (id) => {
        const next = new Set(selectedIds);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setSelectedIds(next);
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await api.updateQuizQuestions(quiz.id, Array.from(selectedIds));
            toast.success('Đã cập nhật câu hỏi cho bài thi!');
            onClose(true); // pass true to indicate reload needed
        } catch (e) { toast.error(e.message); }
        finally { setSaving(false); }
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="qform-modal" style={{ maxWidth: 800 }}>
                <div className="qform-modal__head">
                    <div>
                        <h2>Chọn Câu Hỏi Vào Đề Thi</h2>
                        <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>Đề thi: {quiz.title}</p>
                    </div>
                    <button onClick={() => onClose()}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg></button>
                </div>
                <div className="qform-modal__body" style={{ padding: 0 }}>
                    {loading ? (
                        <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>Đang tải danh sách câu hỏi...</div>
                    ) : (
                        <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
                            <table className="qbank-table">
                                <thead>
                                    <tr>
                                        <th style={{ width: 40, textAlign: 'center' }}></th>
                                        <th>Nội dung</th>
                                        <th>Danh mục</th>
                                        <th>Độ khó</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {allQuestions.map(q => (
                                        <tr key={q.id} style={{ cursor: 'pointer', background: selectedIds.has(q.id) ? '#eff6ff' : '' }} onClick={() => handleToggle(q.id)}>
                                            <td style={{ textAlign: 'center' }}>
                                                <input type="checkbox" checked={selectedIds.has(q.id)} readOnly style={{ width: 16, height: 16, accentColor: '#2563eb' }} />
                                            </td>
                                            <td>
                                                <div className="qbank-table__content" style={{ maxWidth: 400 }}>{q.content}</div>
                                            </td>
                                            <td className="qbank-table__cat" style={{ fontSize: 13 }}>{q.categoryName}</td>
                                            <td>
                                                <span className={`qbank-diff qbank-diff--${q.difficulty}`} style={{ fontSize: 12 }}>
                                                    {diffLabel[q.difficulty] || q.difficulty}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                    {allQuestions.length === 0 && <tr><td colSpan="4" style={{ textAlign: 'center', padding: 20 }}>Chưa có câu hỏi nào trong ngân hàng.</td></tr>}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
                <div className="qform-actions" style={{ padding: '20px 32px', margin: 0, background: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                    <div style={{ flex: 1, fontSize: 14, fontWeight: 600, color: '#334155', display: 'flex', alignItems: 'center' }}>
                        Đã chọn: <span style={{ color: '#2563eb', marginLeft: 6, fontSize: 16 }}>{selectedIds.size}</span> câu hỏi
                    </div>
                    <button type="button" className="qform-btn qform-btn--cancel" onClick={() => onClose()}>Hủy</button>
                    <button type="button" className="qform-btn qform-btn--save" onClick={handleSave} disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu Vào Đề'}</button>
                </div>
            </div>
        </div>
    );
}

/* ════════════════ QUIZ PANEL ════════════════ */
function QuizPanel() {
    const [quizzes, setQuizzes] = useState([]);
    const [categories, setCategories] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    
    // Modals state
    const [showForm, setShowForm] = useState(false);
    const [editData, setEditData] = useState(null);
    const [wizardStep, setWizardStep] = useState(0);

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

    const handleDelete = async (id) => {
        if (!window.confirm('Bạn có chắc muốn xóa bài thi này? Mọi kết quả của học viên sẽ bị mất.')) return;
        try {
            await api.deleteQuiz(id);
            toast.success('Đã xóa bài thi.');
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

            <div className="qbank-table-container">
                <table className="qbank-table">
                    <thead>
                        <tr>
                            <th>Tên bài thi</th>
                            <th>Trạng thái</th>
                            <th>Thông tin</th>
                            <th>Câu hỏi</th>
                            <th>Thao tác</th>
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
                            quizzes.map((q) => (
                                <tr key={q.id}>
                                    <td>
                                        <div style={{ fontWeight: 700, color: '#0f172a', fontSize: 15, marginBottom: 4 }}>{q.title}</div>
                                        <div style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>Danh mục: {q.categoryName}</div>
                                    </td>
                                    <td>
                                        <span className={`teacher-status teacher-status--${q.status}`}>
                                            {q.status === 'published' ? 'Đang mở' : q.status === 'draft' ? 'Nháp' : 'Đã đóng'}
                                        </span>
                                    </td>
                                    <td>
                                        <div style={{ fontSize: 13, color: '#475569', display: 'flex', flexDirection: 'column', gap: 4 }}>
                                            <span>⏱ {q.duration} phút</span>
                                            <span>🎯 Đỗ: {q.passing_score}%</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div style={{ fontSize: 14, fontWeight: 700, color: '#2563eb' }}>{q.question_count} câu</div>
                                    </td>
                                    <td>
                                        <div className="qbank-actions">
                                            <button onClick={() => { setEditData(q); setWizardStep(1); setShowForm(true); }} style={{ color: '#059669' }}>Soạn câu hỏi</button>
                                            <button onClick={() => { setEditData(q); setWizardStep(3); setShowForm(true); }}>
                                                <Eye size={13} />
                                                Preview
                                            </button>
                                            <button onClick={() => { setEditData(q); setWizardStep(0); setShowForm(true); }}>Sửa</button>
                                            <button className="is-danger" onClick={() => handleDelete(q.id)}>Xóa</button>
                                        </div>
                                    </td>
                                </tr>
                            ))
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

        </div>
    );
}

/* ════════════════ PROFILE PANEL ════════════════ */
function ProfilePanel() {
    const { user, updateUser } = useAuth();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    
    const [form, setForm] = useState({
        name: '',
        phone: '',
        bio: '',
        password: '',
        newPassword: '',
        confirmPassword: ''
    });

    useEffect(() => {
        api.getTeacherProfile()
            .then(res => {
                setProfile(res.data);
                setForm(f => ({
                    ...f,
                    name: res.data.name || '',
                    phone: res.data.phone || '',
                    bio: res.data.bio || '',
                    password: res.data.isDefaultPassword ? TEACHER_DEFAULT_PASSWORD : ''
                }));
                if (res.data.isDefaultPassword && !user?.isDefaultPassword) {
                    toast.warning('Tài khoản giảng viên của bạn đang dùng mật khẩu mặc định. Hãy đổi mật khẩu ngay để bảo vệ thông tin!', {
                        autoClose: 10000,
                        position: 'top-center'
                    });
                }
            })
            .catch(e => toast.error('Lỗi tải hồ sơ: ' + e.message))
            .finally(() => setLoading(false));
    }, [user?.isDefaultPassword]);

    const handleChange = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        const { error, value } = teacherProfileSchema.validate(form, {
            abortEarly: true,
            stripUnknown: true,
        });
        if (error) {
            return toast.error(error.details[0].message);
        }
        if (value.newPassword && !value.password) {
            return toast.error('Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu.');
        }

        setSaving(true);
        try {
            const result = await api.updateTeacherProfile({
                name: value.name,
                phone: value.phone,
                bio: value.bio,
                password: value.newPassword && profile?.isDefaultPassword ? TEACHER_DEFAULT_PASSWORD : value.password,
                newPassword: value.newPassword
            });
            const updatedProfile = result.data || result.profile || {
                ...(profile || {}),
                name: value.name,
                phone: value.phone,
                bio: value.bio,
                isDefaultPassword: value.newPassword ? false : profile?.isDefaultPassword
            };
            setProfile(updatedProfile);
            toast.success('Đã lưu hồ sơ thành công!');
            updateUser({ name: updatedProfile.name, isDefaultPassword: updatedProfile.isDefaultPassword });
            setForm(f => ({
                ...f,
                name: updatedProfile.name || '',
                phone: updatedProfile.phone || '',
                bio: updatedProfile.bio || '',
                password: updatedProfile.isDefaultPassword ? TEACHER_DEFAULT_PASSWORD : '',
                newPassword: '',
                confirmPassword: ''
            }));
        } catch (e) {
            toast.error(e.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>Đang tải...</div>;

    const getInitials = (name = '') => name.trim().split(/\s+/).slice(-2).map((p) => p[0]).join('').toUpperCase() || 'GV';
    const avatarSrc = profile?.avatar?.startsWith('/uploads') ? toBackendUrl(profile.avatar) : profile?.avatar;

    return (
        <div>
            <div className="teacher-heading">
                <div className="teacher-heading-text">
                    <h2>Hồ sơ giảng viên</h2>
                    <p>Quản lý thông tin cá nhân và cài đặt tài khoản của bạn.</p>
                </div>
            </div>

            {profile?.isDefaultPassword && (
                <div className="tprofile-warning">
                    <strong>Đang dùng mật khẩu mặc định</strong>
                    <span>Vui lòng thiết lập mật khẩu mới trong phần Bảo mật để bảo vệ tài khoản giảng viên.</span>
                </div>
            )}

            <div className="teacher-profile-wrap">
                <div className="tprofile-card">
                    <div className="tprofile-avatar">
                        {avatarSrc ? <img src={avatarSrc} alt="Avatar" /> : <span>{getInitials(profile?.name || user?.name)}</span>}
                    </div>
                    <h3>{profile?.name || user?.name || 'Chưa cập nhật'}</h3>
                    <p>{profile?.email || user?.email}</p>
                    <p style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>{profile?.institution || 'Chưa cập nhật trường'}</p>
                    <span className="teacher-status teacher-status--published">Giảng viên Active</span>
                </div>

                <div className="tprofile-form-wrap">
                    <div className="tprofile-form-head">
                        <h3>Thông tin cơ bản</h3>
                        <p>Cập nhật họ tên, liên hệ và giới thiệu.</p>
                    </div>
                    <form className="tprofile-form" onSubmit={handleSubmit}>
                        <div className="tprofile-grid">
                            <div className="tprofile-field">
                                <label>Họ và tên</label>
                                <input type="text" name="name" value={form.name} onChange={handleChange} placeholder="VD: Trần Văn A" />
                            </div>
                            <div className="tprofile-field">
                                <label>Số điện thoại</label>
                                <input type="text" name="phone" value={form.phone} onChange={handleChange} placeholder="09xxxxxxx" />
                            </div>
                            <div className="tprofile-field tprofile-full">
                                <label>Tiểu sử / Giới thiệu</label>
                                <textarea name="bio" value={form.bio} onChange={handleChange} rows="3" placeholder="Viết vài dòng giới thiệu về bạn..."></textarea>
                            </div>
                        </div>
                        
                        <div className="tprofile-form-head" style={{ padding: '24px 0', borderTop: '1px solid #f1f5f9', marginTop: 32 }}>
                            <h3>Bảo mật</h3>
                            <p>Thay đổi mật khẩu đăng nhập của bạn.</p>
                        </div>
                        <div className="tprofile-grid">
                            <div className="tprofile-field tprofile-full">
                                <label>Mật khẩu hiện tại</label>
                                <input
                                    type="password"
                                    name="password"
                                    value={form.password}
                                    onChange={handleChange}
                                    placeholder={profile?.isDefaultPassword ? 'Sử dụng mật khẩu mặc định' : 'Nhập để xác thực đổi mật khẩu...'}
                                    disabled={profile?.isDefaultPassword}
                                />
                            </div>
                            <div className="tprofile-field">
                                <label>Mật khẩu mới</label>
                                <input type="password" name="newPassword" value={form.newPassword} onChange={handleChange} placeholder="Nhập mật khẩu mới..." />
                            </div>
                            <div className="tprofile-field">
                                <label>Xác nhận mật khẩu</label>
                                <input type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} placeholder="Nhập lại mật khẩu mới..." />
                            </div>
                        </div>

                        <div style={{ marginTop: 32, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                            <button type="submit" className="qform-btn qform-btn--save" disabled={saving}>
                                {saving ? 'Đang lưu...' : 'Lưu hồ sơ'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}

/* ════════════════ REPORT PANEL ════════════════ */
function SecurityMetricCard({ label, value, hint, tone = 'default' }) {
    return (
        <div className={`teacher-security-card teacher-security-card--${tone}`}>
            <span>{label}</span>
            <strong>{value}</strong>
            {hint && <small>{hint}</small>}
        </div>
    );
}

function SecurityReportSection({ report, loading, filter, setFilter, keyword, setKeyword, onOpenEvents }) {
    const attempts = report?.attempts || [];
    const summary = report?.summary || {};
    const filteredAttempts = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLowerCase();
        return attempts.filter((attempt) => {
            const matchesLevel = filter === 'all' || attempt.violationLevel === filter;
            const haystack = `${attempt.studentName || ''} ${attempt.studentEmail || ''}`.toLowerCase();
            return matchesLevel && (!normalizedKeyword || haystack.includes(normalizedKeyword));
        });
    }, [attempts, filter, keyword]);

    if (loading) {
        return <TeacherState icon={Loader2} title="Đang tải báo cáo chống gian lận..." spinning />;
    }

    return (
        <div className="teacher-security-section">
            <div className="teacher-security-grid">
                <SecurityMetricCard label="Tổng lượt nộp" value={summary.totalAttempts || 0} hint="Phiên đã hoàn thành" />
                <SecurityMetricCard label="Có vi phạm" value={summary.attemptsWithViolations || 0} hint="Cần rà soát" tone="warning" />
                <SecurityMetricCard label="Mức cao" value={summary.highCount || 0} hint="Ưu tiên kiểm tra" tone="danger" />
                <SecurityMetricCard label="Tự nộp" value={summary.autoSubmittedCount || 0} hint="Hiện chưa tự động nộp" />
            </div>

            <div className="teacher-security-toolbar">
                <label className="teacher-security-search">
                    <Search size={15} />
                    <input
                        value={keyword}
                        onChange={(event) => setKeyword(event.target.value)}
                        placeholder="Tìm học viên hoặc email..."
                    />
                </label>
                <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                    <option value="all">Tất cả mức</option>
                    <option value="none">Không có</option>
                    <option value="low">Thấp</option>
                    <option value="medium">Trung bình</option>
                    <option value="high">Cao</option>
                </select>
            </div>

            <div className="teacher-security-note">
                Mức vi phạm được tính từ số lần rời tab, copy/paste/phím tắt, chuột phải và thoát toàn màn hình. Hệ thống chỉ cảnh báo, không tự động nộp bài trong giai đoạn này.
            </div>

            <div className="qbank-table-container teacher-security-table-wrap">
                <table className="qbank-table teacher-security-table">
                    <thead>
                        <tr>
                            <th>Học viên</th>
                            <th>Điểm</th>
                            <th>Thời gian</th>
                            <th>Rời tab</th>
                            <th>Copy</th>
                            <th>Chuột phải</th>
                            <th>Fullscreen</th>
                            <th>Mức vi phạm</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredAttempts.map((attempt) => (
                            <tr key={attempt.attemptId}>
                                <td>
                                    <strong>{attempt.studentName}</strong>
                                    <small>{attempt.studentEmail}</small>
                                </td>
                                <td>{attempt.score}%</td>
                                <td>{formatDuration(attempt.timeSpent)}</td>
                                <td>{attempt.tabSwitchCount}</td>
                                <td>{attempt.copyCount}</td>
                                <td>{attempt.rightClickCount}</td>
                                <td>{attempt.fullscreenExits}</td>
                                <td><ViolationBadge level={attempt.violationLevel} /></td>
                                <td style={{ textAlign: 'right' }}>
                                    <button type="button" className="teacher-security-link" onClick={() => onOpenEvents(attempt)}>
                                        <Eye size={14} />
                                        Chi tiết
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {filteredAttempts.length === 0 && (
                            <tr>
                                <td colSpan="9">
                                    <TeacherState icon={ShieldAlert} title="Chưa có dữ liệu phù hợp" description="Thử đổi bộ lọc hoặc chờ học viên nộp bài." />
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function SecurityEventsModal({ detail, loading, onClose }) {
    if (!detail) return null;
    const attempt = detail.attempt || detail;
    const events = detail.events || [];
    const summary = attempt.securitySummary || {};

    return (
        <div className="qform-overlay">
            <div className="qform-modal teacher-security-modal">
                <div className="qform-modal__head">
                    <div>
                        <h2>Nhật ký chống gian lận</h2>
                        <p>{attempt.studentName} • {attempt.studentEmail}</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={20} />
                    </button>
                </div>
                <div className="qform-modal__body">
                    <div className="teacher-security-modal-summary">
                        <div><span>Điểm</span><strong>{attempt.score ?? '--'}%</strong></div>
                        <div><span>Rời tab</span><strong>{summary.tabSwitchCount || 0}</strong></div>
                        <div><span>Copy</span><strong>{summary.copyCount || 0}</strong></div>
                        <div><span>Chuột phải</span><strong>{summary.rightClickCount || 0}</strong></div>
                        <div><span>Fullscreen</span><strong>{summary.fullscreenExits || 0}</strong></div>
                        <div><span>Mức</span><ViolationBadge level={attempt.violationLevel} /></div>
                    </div>

                    {loading ? (
                        <TeacherState icon={Loader2} title="Đang tải timeline..." spinning />
                    ) : events.length === 0 ? (
                        <TeacherState icon={ShieldAlert} title="Chưa có sự kiện được ghi nhận" />
                    ) : (
                        <div className="teacher-security-timeline">
                            {events.map((event) => (
                                <div key={event.id}>
                                    <span>{event.id}</span>
                                    <div>
                                        <strong>{securityEventLabel[event.eventType] || event.eventType}</strong>
                                        <small>{formatDateTime(event.eventTime)}</small>
                                        {event.metadata && Object.keys(event.metadata).length > 0 && (
                                            <code>{JSON.stringify(event.metadata)}</code>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function ReportPanel() {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedQuiz, setSelectedQuiz] = useState(null);
    const [attempts, setAttempts] = useState([]);
    const [loadingAttempts, setLoadingAttempts] = useState(false);
    const [questionStats, setQuestionStats] = useState([]);
    const [loadingQuestionStats, setLoadingQuestionStats] = useState(false);
    const [reportView, setReportView] = useState('results');
    const [securityReport, setSecurityReport] = useState(null);
    const [loadingSecurity, setLoadingSecurity] = useState(false);
    const [securityFilter, setSecurityFilter] = useState('all');
    const [securityKeyword, setSecurityKeyword] = useState('');
    const [securityDetail, setSecurityDetail] = useState(null);
    const [loadingSecurityDetail, setLoadingSecurityDetail] = useState(false);

    const reportSummary = useMemo(() => {
        const attemptsCount = reports.reduce((sum, item) => sum + Number(item.total_attempts || 0), 0);
        const studentsCount = reports.reduce((sum, item) => sum + Number(item.unique_students || 0), 0);
        const weightedScore = reports.reduce((sum, item) => sum + (Number(item.average_score || 0) * Number(item.total_attempts || 0)), 0);
        const passed = reports.reduce((sum, item) => sum + Number(item.passed_attempts || 0), 0);
        return {
            attemptsCount,
            studentsCount,
            averageScore: attemptsCount ? Math.round((weightedScore / attemptsCount) * 10) / 10 : 0,
            passRate: attemptsCount ? Math.round((passed / attemptsCount) * 100) : 0,
        };
    }, [reports]);

    useEffect(() => {
        api.getReports()
            .then(res => setReports(res.data))
            .catch(e => toast.error('Lỗi tải báo cáo: ' + e.message))
            .finally(() => setLoading(false));
    }, []);

    const loadSecurityReport = (quizId) => {
        setLoadingSecurity(true);
        api.getQuizSecurityReport(quizId)
            .then(res => setSecurityReport(res))
            .catch(e => {
                setSecurityReport(null);
                toast.error('Lỗi tải báo cáo chống gian lận: ' + e.message);
            })
            .finally(() => setLoadingSecurity(false));
    };

    const loadAttempts = (quizId) => {
        setLoadingAttempts(true);
        setLoadingQuestionStats(true);
        setReportView('results');
        setSecurityFilter('all');
        setSecurityKeyword('');
        setSecurityDetail(null);
        api.getQuizAttempts(quizId)
            .then(res => setAttempts(res.data))
            .catch(e => toast.error(e.message))
            .finally(() => setLoadingAttempts(false));
        api.getQuizQuestionStats(quizId)
            .then(res => setQuestionStats(res.data || []))
            .catch(() => setQuestionStats([]))
            .finally(() => setLoadingQuestionStats(false));
        loadSecurityReport(quizId);
    };

    const openSecurityEvents = (attempt) => {
        if (!selectedQuiz?.id || !attempt?.attemptId) return;
        setSecurityDetail({ attempt, events: [] });
        setLoadingSecurityDetail(true);
        api.getQuizSecurityEvents(selectedQuiz.id, attempt.attemptId)
            .then(res => setSecurityDetail(res))
            .catch(e => toast.error(e.message))
            .finally(() => setLoadingSecurityDetail(false));
    };

    if (loading) return <TeacherState icon={Loader2} title="Đang tải báo cáo..." spinning />;

    if (selectedQuiz) {
        const studentCount = new Set(attempts.map((attempt) => attempt.email)).size;
        const averageScore = attempts.length
            ? Math.round((attempts.reduce((sum, attempt) => sum + Number(attempt.score || 0), 0) / attempts.length) * 10) / 10
            : 0;
        const passRate = attempts.length
            ? Math.round((attempts.filter((attempt) => attempt.result === 'passed').length / attempts.length) * 100)
            : 0;

        return (
            <div>
                <div className="teacher-heading">
                    <div className="teacher-heading-text">
                        <h2>Chi tiết bài thi: {selectedQuiz.title}</h2>
                        <p>Xem danh sách kết quả học viên đã thi.</p>
                    </div>
                    <button onClick={() => setSelectedQuiz(null)} className="qbank-header-btn" style={{ background: '#f1f5f9', color: '#0f172a' }}>
                        ⬅ Quay lại
                    </button>
                </div>

                <div className="teacher-insight-grid">
                    <div className="teacher-insight-card">
                        <Users size={22} />
                        <span>Học viên làm bài</span>
                        <strong>{studentCount}</strong>
                    </div>
                    <div className="teacher-insight-card">
                        <BarChart3 size={22} />
                        <span>Điểm trung bình</span>
                        <strong>{averageScore}%</strong>
                    </div>
                    <div className="teacher-insight-card">
                        <Target size={22} />
                        <span>Tỷ lệ đạt</span>
                        <strong>{passRate}%</strong>
                    </div>
                </div>

                <div className="teacher-report-tabs">
                    <button type="button" className={reportView === 'results' ? 'is-active' : ''} onClick={() => setReportView('results')}>
                        Kết quả học viên
                    </button>
                    <button type="button" className={reportView === 'security' ? 'is-active' : ''} onClick={() => setReportView('security')}>
                        <ShieldAlert size={15} />
                        Chống gian lận
                    </button>
                </div>
                
                {reportView === 'results' ? (
                <div className="teacher-report-detail">
                    <div className="qbank-table-container">
                    {loadingAttempts ? (
                        <TeacherState icon={Loader2} title="Đang tải danh sách kết quả..." spinning />
                    ) : (
                        <table className="qbank-table">
                            <thead>
                                <tr>
                                    <th>Học viên</th>
                                    <th>Email</th>
                                    <th>Điểm số</th>
                                    <th>Thời gian</th>
                                    <th>Kết quả</th>
                                    <th>Vi phạm</th>
                                    <th>Nộp bài lúc</th>
                                </tr>
                            </thead>
                            <tbody>
                                {attempts.map(a => (
                                    <tr key={a.id}>
                                        <td style={{ fontWeight: 600, color: '#0f172a' }}>{a.name}</td>
                                        <td style={{ fontSize: 13, color: '#64748b' }}>{a.email}</td>
                                        <td style={{ fontWeight: 'bold', color: '#0f172a' }}>{a.score}%</td>
                                        <td style={{ fontSize: 13, color: '#64748b' }}>{Math.floor(a.time_taken_seconds / 60)}p {a.time_taken_seconds % 60}s</td>
                                        <td>
                                            <span className={`qbank-diff qbank-diff--${a.result === 'passed' ? 'easy' : 'hard'}`} style={{ fontSize: 12 }}>
                                                {a.result === 'passed' ? 'Đạt' : 'Chưa đạt'}
                                            </span>
                                        </td>
                                        <td><ViolationBadge level={a.violation_level} /></td>
                                        <td style={{ fontSize: 13, color: '#64748b' }}>{new Date(a.submitted_at).toLocaleString('vi-VN')}</td>
                                    </tr>
                                ))}
                                {attempts.length === 0 && <tr><td colSpan="7" style={{ textAlign: 'center', padding: 20 }}>Chưa có học viên nào nộp bài.</td></tr>}
                            </tbody>
                        </table>
                    )}
                    </div>

                    <div className="teacher-panel teacher-question-insights">
                        <div className="teacher-panel__head">
                            <h3>Câu sai nhiều nhất</h3>
                        </div>
                        {loadingQuestionStats ? (
                            <TeacherState icon={Loader2} title="Đang phân tích câu hỏi..." spinning />
                        ) : questionStats.length === 0 ? (
                            <TeacherState icon={AlertTriangle} title="Chưa có dữ liệu câu sai" description="Dữ liệu sẽ xuất hiện sau khi học viên nộp bài." />
                        ) : (
                            <div className="teacher-wrong-list">
                                {questionStats.map((question, index) => (
                                    <div key={question.id}>
                                        <span>{index + 1}</span>
                                        <div>
                                            <strong>{question.content}</strong>
                                            <small>{question.wrong_count} sai / {question.answered_count} lượt trả lời</small>
                                        </div>
                                        <b>{question.wrong_rate}%</b>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
                ) : (
                    <SecurityReportSection
                        report={securityReport}
                        loading={loadingSecurity}
                        filter={securityFilter}
                        setFilter={setSecurityFilter}
                        keyword={securityKeyword}
                        setKeyword={setSecurityKeyword}
                        onOpenEvents={openSecurityEvents}
                    />
                )}
                <SecurityEventsModal
                    detail={securityDetail}
                    loading={loadingSecurityDetail}
                    onClose={() => setSecurityDetail(null)}
                />
            </div>
        );
    }

    return (
        <div>
            <div className="teacher-heading">
                <div className="teacher-heading-text">
                    <h2>Báo cáo & Thống kê</h2>
                    <p>Theo dõi hiệu suất và kết quả của các bài thi đã tạo.</p>
                </div>
            </div>

            <div className="teacher-insight-grid">
                <div className="teacher-insight-card">
                    <Users size={22} />
                    <span>Học viên làm bài</span>
                    <strong>{reportSummary.studentsCount}</strong>
                </div>
                <div className="teacher-insight-card">
                    <TrendingUp size={22} />
                    <span>Lượt nộp bài</span>
                    <strong>{reportSummary.attemptsCount}</strong>
                </div>
                <div className="teacher-insight-card">
                    <BarChart3 size={22} />
                    <span>Điểm trung bình</span>
                    <strong>{reportSummary.averageScore}%</strong>
                </div>
                <div className="teacher-insight-card">
                    <Target size={22} />
                    <span>Tỷ lệ đạt</span>
                    <strong>{reportSummary.passRate}%</strong>
                </div>
            </div>

            <div className="qbank-table-container">
                <table className="qbank-table">
                    <thead>
                        <tr>
                            <th>Bài thi</th>
                            <th>Trạng thái</th>
                            <th>Tổng lượt thi</th>
                            <th>Điểm trung bình</th>
                            <th>Tỷ lệ đạt</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {reports.map(r => {
                            const passRate = r.total_attempts > 0 ? Math.round((r.passed_attempts / r.total_attempts) * 100) : 0;
                            return (
                                <tr key={r.id}>
                                    <td style={{ fontWeight: 600, color: '#0f172a' }}>{r.title}</td>
                                    <td>
                                        <span className={`teacher-status teacher-status--${r.status}`}>
                                            {r.status === 'published' ? 'Đang mở' : r.status === 'draft' ? 'Bản nháp' : 'Đã đóng'}
                                        </span>
                                    </td>
                                    <td>{r.total_attempts} lượt</td>
                                    <td style={{ fontWeight: 'bold', color: '#2563eb' }}>{r.average_score}%</td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <div style={{ width: 60, height: 6, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                                <div style={{ width: `${passRate}%`, height: '100%', background: passRate >= 50 ? '#10b981' : '#ef4444' }}></div>
                                            </div>
                                            <span style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>{passRate}%</span>
                                        </div>
                                    </td>
                                    <td style={{ textAlign: 'right' }}>
                                        <button 
                                            onClick={() => { setSelectedQuiz(r); loadAttempts(r.id); }}
                                            style={{ padding: '6px 12px', background: '#eff6ff', color: '#2563eb', borderRadius: 6, fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer' }}>
                                            Xem chi tiết ➡
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                        {reports.length === 0 && <tr><td colSpan="6"><TeacherState icon={BarChart3} title="Chưa có dữ liệu báo cáo" description="Báo cáo sẽ có sau khi học viên nộp bài." /></td></tr>}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

/* ════════════════ MAIN DASHBOARD ════════════════ */
export default function TeacherDashboard() {
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get('tab') || 'overview';
    const setActiveTab = (tab) => setSearchParams({ tab });

    const [dashData, setDashData] = useState(null);

    useEffect(() => {
        api.getTeacherDashboard()
            .then(setDashData)
            .catch((e) => console.error('Dashboard load error:', e));
    }, []);

    useEffect(() => {
        if (user?.isDefaultPassword) {
            toast.warning('Tài khoản giảng viên của bạn đang dùng mật khẩu mặc định. Hãy đổi mật khẩu ngay để bảo vệ thông tin!', {
                autoClose: 10000,
                position: 'top-center'
            });
        }
    }, [user?.isDefaultPassword]);

    return (
        <main className="teacher-dashboard">
            <div className="teacher-shell">
                
                {/* SIDEBAR */}
                <aside className="teacher-sidebar">
                    <nav className="teacher-sidebar__nav">
                        {tabs.map((tab) => (
                            <button key={tab.id} className={activeTab === tab.id ? 'is-active' : ''} onClick={() => setActiveTab(tab.id)}>
                                <NavIcon d={tab.icon} />
                                {tab.label}
                            </button>
                        ))}
                    </nav>
                </aside>

                {/* MAIN CONTENT WRAPPER */}
                <div className="teacher-main">
                    {/* DYNAMIC CONTENT */}
                    <section className="teacher-content">
                        {activeTab === 'overview' && <OverviewPanel stats={dashData?.stats} recentQuizzes={dashData?.recentQuizzes} onNavigate={setActiveTab} />}
                        {activeTab === 'questions' && <QuestionBankPanel />}
                        {activeTab === 'quizzes' && <QuizPanel />}
                        {activeTab === 'results' && <ReportPanel />}
                        {activeTab === 'profile' && <ProfilePanel />}
                    </section>
                </div>
            </div>
        </main>
    );
}
