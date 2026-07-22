import Joi from 'joi';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { toast } from 'react-toastify';
import { AlertTriangle, ArrowLeft, ArrowRight, BarChart3, Building2, Check, ClipboardList, Clock3, Copy, CreditCard, Crown, Download, Edit3, Eye, FileSpreadsheet, Globe2, Link2, Loader2, Power, RotateCcw, Search, Send, Share2, ShieldAlert, Sparkles, Star, Target, Trash2, TrendingUp, UploadCloud, Users, X, Zap } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { toBackendUrl } from '../../services/apiConfig';
import * as api from '../../services/teacherService';
import TeacherQuizWizard from './TeacherQuizWizard';
import './TeacherDashboard.css';

const tabs = [
    { id: 'overview', label: 'Tổng quan', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0h4' },
    { id: 'questions', label: 'Ngân hàng câu hỏi', icon: 'M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
    { id: 'quizzes', label: 'Quản lý bài thi', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
    { id: 'contributions', label: 'Đóng góp cộng đồng', icon: 'M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.2-2.46 3.33-5.46 3.33-9S14.2 5.46 12 3m0 18c-2.2-2.46-3.33-5.46-3.33-9S9.8 5.46 12 3M3.6 9h16.8M3.6 15h16.8' },
    { id: 'results', label: 'Báo cáo thống kê', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6m14 0v-10a2 2 0 00-2-2h-2a2 2 0 00-2 2v10m-6 0h12' },
    { id: 'billing', label: 'Gói dịch vụ', icon: 'M3 10h18M7 15h.01M11 15h2M5 6h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z' },
    { id: 'profile', label: 'Hồ sơ', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
];

const FALLBACK_SUBSCRIPTION_PLANS = [
    {
        code: 'free',
        name: 'Free',
        description: 'Gói mặc định cho giảng viên mới bắt đầu.',
        priceMonthly: 0,
        aiCreditsPerMonth: 10,
        maxAiQuestionsPerRequest: 5,
    },
    {
        code: 'teacher_pro',
        name: 'Teacher Pro',
        description: 'Dành cho giảng viên tạo đề thường xuyên với AI.',
        priceMonthly: 120000,
        aiCreditsPerMonth: 300,
        maxAiQuestionsPerRequest: 20,
        popular: true,
    },
    {
        code: 'organization',
        name: 'Organization',
        description: 'Dành cho trung tâm, tổ chức và nhóm giảng viên.',
        priceMonthly: 400000,
        aiCreditsPerMonth: 2000,
        maxAiQuestionsPerRequest: 50,
    },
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

const AVATAR_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_UPLOAD_SIZE = 2 * 1024 * 1024;
const PASSWORD_STRENGTH_LABELS = ['Chưa nhập', 'Rất yếu', 'Yếu', 'Trung bình', 'Mạnh', 'Rất mạnh'];
const PASSWORD_STRENGTH_COLORS = ['#cbd5e1', '#ef4444', '#f97316', '#eab308', '#22c55e', '#15803d'];

function getPasswordStrength(password = '') {
    if (!password) {
        return {
            score: 0,
            label: PASSWORD_STRENGTH_LABELS[0],
            color: PASSWORD_STRENGTH_COLORS[0],
            percent: 0,
            hint: 'Nhập mật khẩu mới để xem độ mạnh.',
        };
    }

    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 10) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    score = Math.max(1, score);

    const hint = score >= 4
        ? 'Mật khẩu đủ tốt để sử dụng.'
        : 'Nên có ít nhất 10 ký tự, chữ hoa, số và ký tự đặc biệt.';

    return {
        score,
        label: PASSWORD_STRENGTH_LABELS[score],
        color: PASSWORD_STRENGTH_COLORS[score],
        percent: score * 20,
        hint,
    };
}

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

function formatNumber(value = 0) {
    return (Number(value) || 0).toLocaleString('vi-VN');
}

function formatVnd(value = 0) {
    return `${formatNumber(value)}đ`;
}

function getPlanTone(planCode = '') {
    if (planCode === 'organization') return 'organization';
    if (planCode === 'teacher_pro') return 'pro';
    return 'free';
}

const BILLING_TABS = [
    { id: 'overview', label: 'Tổng quan', icon: BarChart3 },
    { id: 'plans', label: 'Gói dịch vụ', icon: Crown },
    { id: 'payments', label: 'Thanh toán', icon: CreditCard },
    { id: 'credits', label: 'AI Credits', icon: Sparkles },
];

const PAYMENT_STATUS_META = {
    success: { label: 'Thành công', className: 'success' },
    pending: { label: 'Chờ xử lý', className: 'pending' },
    failed: { label: 'Thất bại', className: 'failed' },
    cancelled: { label: 'Đã hủy', className: 'cancelled' },
};

const CREDIT_TYPE_META = {
    grant: { label: 'Cộng credits', className: 'grant' },
    consume: { label: 'Dùng credits', className: 'consume' },
    refund: { label: 'Hoàn credits', className: 'refund' },
    adjustment: { label: 'Điều chỉnh', className: 'adjustment' },
};

function formatBillingDate(value, fallback = 'Chưa có') {
    if (!value) return fallback;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return fallback;
    return date.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function BillingStatusBadge({ status }) {
    const meta = PAYMENT_STATUS_META[status] || { label: status || 'Không rõ', className: 'cancelled' };
    return <span className={`billing-status billing-status--${meta.className}`}>{meta.label}</span>;
}

function CreditTypeBadge({ type }) {
    const meta = CREDIT_TYPE_META[type] || { label: type || 'Khác', className: 'adjustment' };
    return <span className={`billing-credit-type billing-credit-type--${meta.className}`}>{meta.label}</span>;
}

function mergeSubscription(current, patch) {
    if (!patch) return current;
    return {
        ...(current || {}),
        ...patch,
        remainingCredits: Number(patch.remainingCredits ?? current?.remainingCredits ?? 0),
        bonusCredits: Number(patch.bonusCredits ?? current?.bonusCredits ?? 0),
        usedCredits: Number(patch.usedCredits ?? current?.usedCredits ?? 0),
        aiCreditsPerMonth: Number(patch.aiCreditsPerMonth ?? current?.aiCreditsPerMonth ?? 0),
        maxAiQuestionsPerRequest: Number(patch.maxAiQuestionsPerRequest ?? current?.maxAiQuestionsPerRequest ?? 0),
    };
}

function BillingPanel({ plans, currentSubscription, loading, upgradingPlan, onUpgrade }) {
    const [activeBillingTab, setActiveBillingTab] = useState('overview');
    const [billingLoading, setBillingLoading] = useState(true);
    const [billingError, setBillingError] = useState('');
    const [overview, setOverview] = useState(null);
    const [payments, setPayments] = useState([]);
    const [credits, setCredits] = useState([]);
    const displayPlans = plans?.length ? plans : FALLBACK_SUBSCRIPTION_PLANS;
    const currentCode = overview?.currentPlan?.code || currentSubscription?.planCode || 'free';

    const loadBillingData = useCallback(async () => {
        setBillingLoading(true);
        setBillingError('');
        try {
            const [overviewRes, paymentsRes, creditsRes] = await Promise.all([
                api.getTeacherBillingOverview(),
                api.getTeacherPaymentHistory({ limit: 8 }),
                api.getTeacherCreditHistory({ limit: 8 }),
            ]);
            setOverview(overviewRes.overview || null);
            setPayments(paymentsRes.payments || []);
            setCredits(creditsRes.credits || []);
        } catch (error) {
            setBillingError(error.message || 'Không tải được dữ liệu billing.');
        } finally {
            setBillingLoading(false);
        }
    }, []);

    useEffect(() => {
        loadBillingData();
    }, [loadBillingData]);

    const currentPlan = overview?.currentPlan || {
        code: currentSubscription?.planCode || 'free',
        name: currentSubscription?.planName || 'Free',
        priceMonthly: currentSubscription?.priceMonthly || 0,
        status: currentSubscription?.status || 'active',
        startedAt: currentSubscription?.periodStart || null,
        expiresAt: currentSubscription?.periodEnd || null,
    };
    const aiCredits = overview?.aiCredits || {
        monthlyQuota: currentSubscription?.aiCreditsPerMonth || 0,
        remainingCredits: currentSubscription?.remainingCredits || 0,
        bonusCredits: currentSubscription?.bonusCredits || 0,
        usedCredits: currentSubscription?.usedCredits || 0,
        periodStart: currentSubscription?.periodStart || null,
        periodEnd: currentSubscription?.periodEnd || null,
    };
    const paymentSummary = overview?.paymentSummary || {
        totalPaid: 0,
        successPayments: 0,
        pendingPayments: 0,
        failedPayments: 0,
    };
    const quota = Number(aiCredits.monthlyQuota || 0);
    const remaining = Number(aiCredits.remainingCredits || 0);
    const bonusCredits = Number(aiCredits.bonusCredits || 0);
    const visibleCapacity = Math.max(
        quota + bonusCredits,
        remaining + Number(aiCredits.usedCredits || 0),
        remaining,
        1
    );
    const creditPercent = Math.min(100, Math.max(0, Math.round((remaining / visibleCapacity) * 100)));

    return (
        <section className="billing-page">
            <div className="billing-page__surface billing-modal billing-modal--history">
                <div className="qform-modal__head billing-modal__head">
                    <div>
                        <span><Crown size={15} /> Gói dịch vụ giảng viên</span>
                        <h2>Billing & Usage</h2>
                        <p>Theo dõi gói hiện tại, thanh toán ZaloPay và lịch sử AI Credits.</p>
                    </div>
                </div>

                <div className="billing-modal__tabs" role="tablist" aria-label="Billing tabs">
                    {BILLING_TABS.map((tab) => {
                        const Icon = tab.icon;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                className={activeBillingTab === tab.id ? 'is-active' : ''}
                                onClick={() => setActiveBillingTab(tab.id)}
                            >
                                <Icon size={15} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                <div className="billing-modal__body">
                    {billingError && activeBillingTab !== 'plans' ? (
                        <TeacherState icon={AlertTriangle} title="Không tải được dữ liệu billing" description={billingError} tone="danger" />
                    ) : activeBillingTab === 'overview' ? (
                        billingLoading ? (
                            <TeacherState icon={Loader2} title="Đang tải tổng quan billing..." spinning />
                        ) : (
                            <div className="billing-overview">
                                <section className={`billing-overview-card billing-overview-card--${getPlanTone(currentPlan.code)}`}>
                                    <div>
                                        <span>Gói hiện tại</span>
                                        <strong>{currentPlan.name || 'Free'}</strong>
                                        <small>Hết hạn: {formatBillingDate(currentPlan.expiresAt, 'Không có thời hạn')}</small>
                                    </div>
                                    <BillingStatusBadge status={currentPlan.status === 'active' ? 'success' : currentPlan.status} />
                                </section>

                                <section className="billing-credit-card">
                                    <div className="billing-credit-card__head">
                                        <div>
                                            <span>AI Credits còn lại</span>
                                            <strong>{formatNumber(remaining)} credits</strong>
                                            <small>{formatNumber(quota)} theo gói{bonusCredits > 0 ? ` · ${formatNumber(bonusCredits)} thưởng còn lại` : ''}</small>
                                        </div>
                                        <Sparkles size={22} />
                                    </div>
                                    <div className="billing-credit-progress" aria-label="AI Credits còn lại">
                                        <span style={{ width: `${creditPercent}%` }} />
                                    </div>
                                    <p>Đã dùng {formatNumber(aiCredits.usedCredits)} credits trong kỳ hiện tại.</p>
                                </section>

                                <div className="billing-summary-grid">
                                    <div>
                                        <span>Tổng đã thanh toán</span>
                                        <strong>{formatVnd(paymentSummary.totalPaid)}</strong>
                                    </div>
                                    <div>
                                        <span>Thành công</span>
                                        <strong>{formatNumber(paymentSummary.successPayments)}</strong>
                                    </div>
                                    <div>
                                        <span>Chờ xử lý</span>
                                        <strong>{formatNumber(paymentSummary.pendingPayments)}</strong>
                                    </div>
                                    <div>
                                        <span>Thất bại</span>
                                        <strong>{formatNumber(paymentSummary.failedPayments)}</strong>
                                    </div>
                                </div>

                                <div className="billing-period">
                                    <div>
                                        <span>Bắt đầu gói</span>
                                        <strong>{formatBillingDate(currentPlan.startedAt)}</strong>
                                    </div>
                                    <div>
                                        <span>Kỳ credits</span>
                                        <strong>{formatBillingDate(aiCredits.periodStart)} - {formatBillingDate(aiCredits.periodEnd)}</strong>
                                    </div>
                                </div>
                            </div>
                        )
                    ) : activeBillingTab === 'plans' ? (
                        loading ? (
                            <TeacherState icon={Loader2} title="Đang tải danh sách gói..." spinning />
                        ) : (
                        <div className="billing-plan-grid">
                            {displayPlans.map((plan) => {
                                const isCurrent = currentCode === plan.code;
                                const isPopular = plan.popular || plan.code === 'teacher_pro';
                                const upgrading = upgradingPlan === plan.code;
                                const isFree = plan.code === 'free';
                                return (
                                    <article
                                        key={plan.code}
                                        className={`billing-plan-card billing-plan-card--${getPlanTone(plan.code)} ${isPopular ? 'is-popular' : ''} ${isCurrent ? 'is-current' : ''}`}
                                    >
                                        <div className="billing-plan-card__head">
                                            <div>
                                                <h3>
                                                    {plan.code === 'organization' && <Building2 size={18} className="billing-plan-card__title-icon" />}
                                                    {plan.name}
                                                </h3>
                                                <p>{plan.description}</p>
                                            </div>
                                        </div>

                                        <div className="billing-plan-card__price">
                                            <strong>{formatVnd(plan.priceMonthly)}</strong>
                                            <span>/tháng</span>
                                        </div>

                                        <ul>
                                            <li><Check size={16} /> {formatNumber(plan.aiCreditsPerMonth)} AI Credits/tháng</li>
                                            <li><Check size={16} /> Tối đa {formatNumber(plan.maxAiQuestionsPerRequest)} câu/lần sinh</li>
                                            <li><Check size={16} /> AI Credits được cộng vào tài khoản giảng viên</li>
                                        </ul>

                                        <button
                                            type="button"
                                            className={`billing-plan-btn billing-plan-btn--${getPlanTone(plan.code)}${isCurrent ? ' billing-plan-btn--active' : ''}`}
                                            disabled={isCurrent || isFree || Boolean(upgradingPlan)}
                                            onClick={() => onUpgrade(plan.code)}
                                        >
                                            {upgrading ? <Loader2 size={16} className="teacher-spin" /> : isCurrent ? <Check size={16} /> : isFree ? <Zap size={16} /> : <CreditCard size={16} />}
                                            {isCurrent ? 'Gói hiện tại' : isFree ? 'Gói cơ bản' : upgrading ? 'Đang tạo thanh toán...' : 'Thanh toán với ZaloPay'}
                                            {!isCurrent && !isFree && !upgrading && <ArrowRight size={15} className="billing-btn-arrow" />}
                                        </button>
                                    </article>
                                );
                            })}
                        </div>
                        )
                    ) : activeBillingTab === 'payments' ? (
                        billingLoading ? (
                            <TeacherState icon={Loader2} title="Đang tải lịch sử thanh toán..." spinning />
                        ) : payments.length ? (
                            <div className="billing-table-wrap">
                                <table className="billing-table">
                                    <thead>
                                        <tr>
                                            <th>Mã giao dịch</th>
                                            <th>Gói</th>
                                            <th>Số tiền</th>
                                            <th>Trạng thái</th>
                                            <th>Ngày tạo</th>
                                            <th>Ngày thanh toán</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {payments.map((payment) => (
                                            <tr key={payment.id}>
                                                <td>
                                                    <strong>{payment.orderId}</strong>
                                                    <span>{payment.providerTransactionId || payment.provider}</span>
                                                </td>
                                                <td>{payment.planName}</td>
                                                <td className="billing-table__money">{formatVnd(payment.amount)}</td>
                                                <td><BillingStatusBadge status={payment.status} /></td>
                                                <td>{formatBillingDate(payment.createdAt)}</td>
                                                <td>{formatBillingDate(payment.paidAt)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <TeacherState icon={CreditCard} title="Chưa phát sinh giao dịch" description="Các thanh toán ZaloPay của bạn sẽ xuất hiện tại đây." />
                        )
                    ) : (
                        billingLoading ? (
                            <TeacherState icon={Loader2} title="Đang tải lịch sử AI Credits..." spinning />
                        ) : credits.length ? (
                            <div className="billing-credit-list">
                                {credits.map((credit) => {
                                    const isConsume = credit.type === 'consume';
                                    const prefix = isConsume ? '-' : '+';
                                    return (
                                        <article className={`billing-credit-row billing-credit-row--${credit.type}`} key={credit.id}>
                                            <div>
                                                <CreditTypeBadge type={credit.type} />
                                                <strong>{credit.reason || 'Giao dịch AI Credits'}</strong>
                                                <span>{formatBillingDate(credit.createdAt)}</span>
                                            </div>
                                            <div>
                                                <strong>{prefix}{formatNumber(credit.amount)}</strong>
                                                <span>Còn lại {formatNumber(credit.balanceAfter)}</span>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        ) : (
                            <TeacherState icon={Sparkles} title="Chưa có lịch sử sử dụng credits" description="Các lần cộng hoặc dùng AI Credits sẽ hiển thị tại đây." />
                        )
                    )}
                </div>
            </div>
        </section>
    );
}

/* ════════════════ OVERVIEW ════════════════ */
function OverviewPanel({ stats, recentQuizzes, loading = false, error = '', onNavigate, onRetry }) {
    const s = stats || {};
    const quizzes = Number(s.quizzes || 0);
    const students = Number(s.students || 0);
    const questions = Number(s.questions || 0);
    const avgScore = Number(s.avgScore || 0);
    const safeRecentQuizzes = Array.isArray(recentQuizzes) ? recentQuizzes : [];
    const visibleQuizzes = safeRecentQuizzes.slice(0, 5);
    const openQuizzes = safeRecentQuizzes.filter((quiz) => quiz.status === 'published').length;
    const draftQuizzes = safeRecentQuizzes.filter((quiz) => quiz.status === 'draft').length;
    const recentAttempts = safeRecentQuizzes.reduce((total, quiz) => total + Number(quiz.attempts || 0), 0);
    const hasQuestions = questions > 0;
    const primaryAction = hasQuestions
        ? { label: 'Tạo bài thi', tab: 'quizzes', Icon: Zap }
        : { label: 'Thêm câu hỏi', tab: 'questions', Icon: FileSpreadsheet };
    const PrimaryActionIcon = primaryAction.Icon;
    const readinessPercent = questions >= 30 ? 100 : questions >= 10 ? 72 : questions > 0 ? 42 : 0;
    const readinessTone = questions >= 30 ? 'high' : questions >= 10 ? 'medium' : questions > 0 ? 'low' : 'empty';
    const readinessLabel = questions >= 30
        ? 'Rất sẵn sàng'
        : questions >= 10
            ? 'Đủ để tạo đề'
            : questions > 0
                ? 'Cần bổ sung'
                : 'Chưa sẵn sàng';
    const commandTitle = hasQuestions
        ? 'Sẵn sàng ra đề từ ngân hàng hiện có'
        : 'Bắt đầu bằng một ngân hàng câu hỏi gọn gàng';
    const commandCopy = hasQuestions
        ? `${formatNumber(questions)} câu hỏi đã sẵn sàng. Chọn nhóm câu hỏi, cấu hình thời gian và theo dõi kết quả ngay trong portal.`
        : 'Chưa có câu hỏi để tạo bài thi. Hãy nhập câu hỏi trước để phần Tổng quan bắt đầu có tín hiệu vận hành.';
    const statCards = [
        { label: 'Bài thi', value: formatNumber(quizzes), Icon: ClipboardList, tone: 'blue' },
        { label: 'Học viên', value: formatNumber(students), Icon: Users, tone: 'green' },
        { label: 'Câu hỏi', value: formatNumber(questions), Icon: FileSpreadsheet, tone: 'amber' },
        { label: 'Điểm TB', value: `${avgScore}%`, Icon: Target, tone: 'slate' },
    ];
    const signalItems = [
        {
            label: 'Sẵn sàng tạo đề',
            value: readinessLabel,
            Icon: Sparkles,
        },
        {
            label: 'Bài đang mở',
            value: formatNumber(openQuizzes),
            Icon: Clock3,
        },
        {
            label: 'Lượt nộp gần đây',
            value: formatNumber(recentAttempts),
            Icon: TrendingUp,
        },
        {
            label: 'Bản nháp',
            value: formatNumber(draftQuizzes),
            Icon: ClipboardList,
        },
    ];
    const statusMeta = {
        published: { label: 'Đang mở', tone: 'active' },
        draft: { label: 'Nháp', tone: 'draft' },
        closed: { label: 'Đã đóng', tone: 'closed' },
        archived: { label: 'Đã đóng', tone: 'closed' },
    };

    if (loading) {
        return (
            <section className="teacher-overview teacher-overview--loading" aria-busy="true">
                <div className="teacher-overview-skeleton teacher-overview-skeleton--command" />
                <div className="teacher-overview-skeleton-row">
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                </div>
                <div className="teacher-overview-skeleton-grid">
                    <div className="teacher-overview-skeleton teacher-overview-skeleton--panel" />
                    <div className="teacher-overview-skeleton teacher-overview-skeleton--panel" />
                </div>
            </section>
        );
    }

    if (error) {
        return (
            <section className="teacher-overview">
                <div className="teacher-overview-error" role="alert">
                    <span className="teacher-overview-error__icon"><AlertTriangle size={22} /></span>
                    <div>
                        <h2>Chưa tải được dữ liệu tổng quan</h2>
                        <p>{error}</p>
                    </div>
                    <button type="button" onClick={onRetry}>Thử tải lại</button>
                </div>
            </section>
        );
    }

    return (
        <section className="teacher-overview">
            <header className="teacher-overview-command">
                <div className="teacher-overview-command__copy">
                    <span className="teacher-overview-kicker">
                        <BarChart3 size={15} />
                        Sẵn sàng ra đề
                    </span>
                    <h2>{commandTitle}</h2>
                    <p>{commandCopy}</p>
                </div>
                <div className="teacher-overview-command__aside">
                    <div className="teacher-overview-readiness" aria-label={`Mức sẵn sàng: ${readinessLabel}`}>
                        <div>
                            <span>Mức sẵn sàng</span>
                            <strong>{readinessLabel}</strong>
                        </div>
                        <div
                            className={`teacher-overview-readiness__track teacher-overview-readiness__track--${readinessTone}`}
                            role="progressbar"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            aria-valuenow={readinessPercent}
                        >
                            <span />
                        </div>
                    </div>
                    <div className="teacher-overview-actions">
                        <button type="button" className="teacher-overview-action teacher-overview-action--primary" onClick={() => onNavigate(primaryAction.tab)}>
                            <PrimaryActionIcon size={17} />
                            {primaryAction.label}
                            <ArrowRight size={16} />
                        </button>
                        <button type="button" className="teacher-overview-action" onClick={() => onNavigate('questions')}>
                            <FileSpreadsheet size={16} />
                            Câu hỏi
                        </button>
                        <button type="button" className="teacher-overview-action" onClick={() => onNavigate('results')}>
                            <BarChart3 size={16} />
                            Báo cáo
                        </button>
                    </div>
                </div>
            </header>

            <div className="teacher-overview-stats" aria-label="Chỉ số tổng quan">
                {statCards.map((card) => {
                    const Icon = card.Icon;
                    return (
                        <article key={card.label} className={`teacher-overview-stat teacher-overview-stat--${card.tone}`}>
                            <div>
                                <span>{card.label}</span>
                                <strong>{card.value}</strong>
                            </div>
                            <span className="teacher-overview-stat__icon"><Icon size={20} /></span>
                        </article>
                    );
                })}
            </div>

            <div className="teacher-overview-workspace">
                <section className="teacher-overview-panel teacher-overview-panel--wide">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Bài thi cần chú ý</h3>
                        </div>
                        <button type="button" onClick={() => onNavigate('quizzes')}>
                            Xem tất cả
                            <ArrowRight size={15} />
                        </button>
                    </div>

                    {visibleQuizzes.length ? (
                        <div className="teacher-overview-quiz-list">
                            {visibleQuizzes.map((quiz, index) => {
                                const meta = statusMeta[quiz.status] || { label: 'Không rõ', tone: 'closed' };
                                const attempts = Number(quiz.attempts || 0);
                                return (
                                    <article key={quiz.id || `${quiz.title}-${index}`} className={`teacher-overview-quiz teacher-overview-quiz--${meta.tone}`}>
                                        <span className="teacher-overview-quiz__rank">{String(index + 1).padStart(2, '0')}</span>
                                        <div className="teacher-overview-quiz__body">
                                            <h4>{quiz.title}</h4>
                                            <p>{quiz.categoryName || 'Chưa phân loại'} · {formatNumber(quiz.question_count || 0)} câu hỏi · {formatNumber(attempts)} lượt nộp</p>
                                        </div>
                                        <span className={`teacher-overview-status teacher-overview-status--${meta.tone}`}>
                                            {meta.label}
                                        </span>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="teacher-overview-empty">
                            <Clock3 size={22} />
                            <strong>Chưa có bài thi nào</strong>
                            <span>Khi bạn tạo hoặc giao bài thi, các mục cần xử lý sẽ xuất hiện tại đây.</span>
                        </div>
                    )}
                </section>

                <aside className="teacher-overview-panel teacher-overview-panel--signals">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Tín hiệu vận hành</h3>
                        </div>
                    </div>
                    <div className="teacher-overview-signals">
                        {signalItems.map((item) => {
                            const Icon = item.Icon;
                            return (
                                <article key={item.label} className="teacher-overview-signal">
                                    <span><Icon size={16} /></span>
                                    <div>
                                        <small>{item.label}</small>
                                        <strong>{item.value}</strong>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </aside>
            </div>
        </section>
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

function AiQuestionModalV2({
    categories,
    subscription,
    subscriptionLoading,
    subscriptionError,
    onOpenBilling,
    onSubscriptionChange,
    onRefreshSubscription,
    onClose,
    onSaved,
}) {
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

    const requestedCount = Math.max(1, Number(form.count) || 1);
    const maxPerRequest = Number(subscription?.maxAiQuestionsPerRequest || 0);
    const remainingCredits = Number(subscription?.remainingCredits || 0);
    const totalCredits = Number(subscription?.aiCreditsPerMonth || 0);
    const quotaWarning = useMemo(() => {
        if (subscriptionLoading) return 'Đang kiểm tra gói và AI Credits của bạn...';
        if (subscriptionError) return 'Không tải được thông tin gói. Vui lòng thử lại trước khi sinh câu hỏi.';
        if (!subscription) return 'Chưa có thông tin gói. Vui lòng tải lại subscription trước khi sinh câu hỏi.';
        if (requestedCount > maxPerRequest) {
            return `Gói ${subscription.planName} chỉ cho phép sinh tối đa ${maxPerRequest} câu mỗi lần.`;
        }
        if (requestedCount > remainingCredits) {
            return 'Bạn không đủ AI Credits để sinh số câu hỏi này. Vui lòng nâng cấp gói.';
        }
        return '';
    }, [maxPerRequest, remainingCredits, requestedCount, subscription, subscriptionError, subscriptionLoading]);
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
            if (!generated.length) {
                setDrafts([]);
                toast.error('AI chưa trả về câu hỏi hợp lệ. Vui lòng thử lại với nội dung cụ thể hơn.');
                return;
            }
            setDrafts(generated.map((question, index) => normalizeAIDraft(question, index, form.difficulty)));
            setProviderInfo({
                provider: result.provider || result.meta?.provider,
                warning: result.warning,
                creditUsage: result.creditUsage,
            });
            if (result.subscription) {
                onSubscriptionChange?.((current) => mergeSubscription(current, result.subscription));
                window.dispatchEvent(new Event('teacher-subscription-updated'));
            }
            if (result.provider === 'local-draft' || result.warning) {
                toast.warning(result.warning || 'Hệ thống đang dùng bộ tạo câu hỏi nháp cục bộ.');
            } else {
                const usedCredits = Number(result.creditUsage?.used || generated.length || 0);
                const remaining = Number(result.creditUsage?.remaining ?? result.subscription?.remainingCredits ?? 0);
                toast.success(result.message || `Đã sinh câu hỏi nháp. Đã dùng ${usedCredits} credits, còn ${remaining}.`);
            }
        } catch (error) {
            if (error.subscription) {
                onSubscriptionChange?.((current) => mergeSubscription(current, error.subscription));
                window.dispatchEvent(new Event('teacher-subscription-updated'));
            }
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
                        <p>Tạo câu hỏi nháp từ nội dung bài học, vui lòng kiểm tra trước khi lưu.</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={20} />
                    </button>
                </div>

                <form className="qform-modal__body aiq-body" onSubmit={handleGenerate}>
                    <div className={`aiq-credit-strip ${quotaWarning ? 'has-warning' : ''}`}>
                        <div>
                            <span>Gói <b className={`aiq-plan-name aiq-plan-name--${getPlanTone(subscription?.planCode)}`}>{subscription?.planName || 'đang tải'}</b></span>
                            <strong>{formatNumber(remainingCredits)} / {formatNumber(totalCredits)} AI Credits</strong>
                        </div>
                        <div>
                            <span>Tối đa mỗi lần</span>
                            <strong>{formatNumber(maxPerRequest || AI_QUESTION_MAX)} câu</strong>
                        </div>
                        <button type="button" onClick={onOpenBilling}>
                            <CreditCard size={15} />
                            Xem gói
                        </button>
                        {subscriptionError && (
                            <button type="button" className="is-ghost" onClick={onRefreshSubscription}>
                                Thử lại
                            </button>
                        )}
                    </div>

                    {quotaWarning && (
                        <div className="aiq-quota-warning">
                            <AlertTriangle size={16} />
                            <span>{quotaWarning}</span>
                        </div>
                    )}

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
                            <input type="number" min="1" max={maxPerRequest || AI_QUESTION_MAX} value={form.count} onChange={(event) => update('count', event.target.value)} />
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
                        {providerInfo?.creditUsage && (
                            <span className="aiq-credit-usage">
                                Đã dùng {formatNumber(providerInfo.creditUsage.used)} credits • còn {formatNumber(providerInfo.creditUsage.remaining)}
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

function QuestionBankPanel({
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

function ShareQuizModal({ quiz, onClose, onChanged }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [copied, setCopied] = useState('');
    const copyTimerRef = useRef(null);

    const loadJoinCode = useCallback(() => {
        setLoading(true);
        api.getQuizJoinCode(quiz.id)
            .then((res) => setData(res.data))
            .catch((error) => toast.error(error.message))
            .finally(() => setLoading(false));
    }, [quiz.id]);

    useEffect(() => {
        loadJoinCode();
    }, [loadJoinCode]);

    useEffect(() => () => {
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    }, []);

    const copyValue = async (value, label, key) => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopied(key);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopied(''), 1600);
            toast.success(`Đã copy ${label}.`);
        } catch {
            toast.error(`Không thể copy ${label}.`);
        }
    };

    const downloadQr = () => {
        if (!data?.joinCode) return;
        const canvas = document.getElementById(`join-qr-${data.joinCode}`);
        if (!canvas) {
            toast.error('Không thể tải QR lúc này.');
            return;
        }
        const link = document.createElement('a');
        link.download = `ezquizzz-quiz-${data.joinCode}-qr.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    };

    const enableCode = async () => {
        setSaving(true);
        try {
            const res = await api.enableQuizJoinCode(quiz.id);
            setData(res.data);
            onChanged?.();
            toast.success(res.message || 'Đã bật mã tham gia.');
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    const disableCode = async () => {
        if (!window.confirm('Tắt mã tham gia? Học viên mới sẽ không thể join bằng mã/link này.')) return;
        setSaving(true);
        try {
            const res = await api.disableQuizJoinCode(quiz.id);
            setData(res.data);
            onChanged?.();
            toast.success(res.message || 'Đã tắt mã tham gia.');
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    const hasCode = !!data?.joinCode;
    const joinDisabled = hasCode && !data?.joinEnabled;

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="teacher-share-modal">
                <div className="qform-modal__head">
                    <div>
                        <h2>Mã tham gia</h2>
                        <p>Học viên có thể nhập mã, mở link hoặc quét QR để tham gia: {quiz.title}</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng"><X size={19} /></button>
                </div>

                <div className="teacher-share-modal__body">
                    {loading ? (
                        <TeacherState icon={Loader2} title="Đang tải mã tham gia..." spinning />
                    ) : !hasCode ? (
                        <div className="teacher-share-empty">
                            <Share2 size={28} />
                            <strong>Chưa có mã tham gia</strong>
                            <span>Tạo mã để học viên có thể join bài kiểm tra bằng code hoặc link.</span>
                            <button type="button" onClick={enableCode} disabled={saving}>
                                {saving ? <Loader2 className="teacher-spin" size={15} /> : <Share2 size={15} />}
                                Tạo mã tham gia
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="teacher-share-topline">
                                <span className={`teacher-share-badge ${data.joinEnabled ? 'is-on' : 'is-off'}`}>
                                    {data.joinEnabled ? 'Mã đang bật' : 'Mã đã tắt'}
                                </span>
                                <span className="teacher-share-topline__hint">
                                    {data.joinEnabled ? 'Link và QR đang sẵn sàng cho học viên.' : 'Link và QR vẫn hiển thị nhưng học viên mới không thể tham gia.'}
                                </span>
                            </div>

                            <div className="teacher-share-layout">
                                <div className="teacher-share-left">
                                    <section className="teacher-share-code">
                                        <span>Mã tham gia</span>
                                        <strong>{data.joinCode}</strong>
                                        <button
                                            type="button"
                                            className={copied === 'code' ? 'is-copied' : ''}
                                            onClick={() => copyValue(data.joinCode, 'mã tham gia', 'code')}
                                        >
                                            {copied === 'code' ? <Check size={15} /> : <Copy size={15} />}
                                            {copied === 'code' ? 'Đã copy' : 'Copy mã'}
                                        </button>
                                    </section>

                                    <section className="teacher-share-link">
                                        <div>
                                            <span>Link tham gia</span>
                                            <small>{data.joinLink || 'Chưa có link tham gia'}</small>
                                        </div>
                                        <button
                                            type="button"
                                            className={copied === 'link' ? 'is-copied' : ''}
                                            onClick={() => copyValue(data.joinLink, 'link tham gia', 'link')}
                                            disabled={!data.joinLink}
                                        >
                                            {copied === 'link' ? <Check size={15} /> : <Link2 size={15} />}
                                            {copied === 'link' ? 'Đã copy' : 'Copy link'}
                                        </button>
                                    </section>

                                    <p className="teacher-share-note">
                                        QR chỉ chứa link tham gia. Không có dữ liệu nhạy cảm hoặc đáp án trong mã QR.
                                    </p>
                                </div>

                                <aside className={`teacher-share-qr ${joinDisabled ? 'is-disabled' : ''}`}>
                                    <div className="teacher-share-qr__frame">
                                        {data.joinLink ? (
                                            <QRCodeCanvas
                                                id={`join-qr-${data.joinCode}`}
                                                value={data.joinLink}
                                                size={172}
                                                level="M"
                                                includeMargin
                                            />
                                        ) : (
                                            <div className="teacher-share-qr__empty">Chưa có link</div>
                                        )}
                                    </div>
                                    <strong>Quét QR để mở trang tham gia</strong>
                                    <p>Học viên có thể quét QR để mở trang tham gia bài kiểm tra.</p>
                                    <button type="button" onClick={downloadQr} disabled={!data.joinLink}>
                                        <Download size={15} />
                                        Tải QR
                                    </button>
                                    {joinDisabled && <span className="teacher-share-qr__disabled">Mã đã tắt</span>}
                                </aside>
                            </div>

                            <div className="teacher-share-actions">
                                {data.joinEnabled ? (
                                    <button type="button" className="is-danger" onClick={disableCode} disabled={saving}>
                                        {saving ? <Loader2 className="teacher-spin" size={15} /> : <Power size={15} />}
                                        Tắt mã
                                    </button>
                                ) : (
                                    <button type="button" onClick={enableCode} disabled={saving}>
                                        {saving ? <Loader2 className="teacher-spin" size={15} /> : <Share2 size={15} />}
                                        Bật lại mã
                                    </button>
                                )}
                            </div>
                        </>
                    )}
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
    const [shareQuiz, setShareQuiz] = useState(null);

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
                                                <button className="quiz-action is-danger" onClick={() => handleDelete(q.id)}>
                                                    <Trash2 size={14} />
                                                    Xóa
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

const contributionStatusMeta = {
    none: { label: 'Chưa gửi', tone: 'neutral' },
    pending: { label: 'Chờ Admin duyệt', tone: 'pending' },
    approved: { label: 'Đang công khai', tone: 'approved' },
    rejected: { label: 'Cần chỉnh sửa', tone: 'rejected' },
    withdrawn: { label: 'Đã rút', tone: 'withdrawn' },
};

function CommunityContributionPanel() {
    const [items, setItems] = useState([]);
    const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
    const [minimumQuestions, setMinimumQuestions] = useState(3);
    const [approvalRewardCredits, setApprovalRewardCredits] = useState(5);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedQuiz, setSelectedQuiz] = useState(null);
    const [submissionNote, setSubmissionNote] = useState('');
    const [savingId, setSavingId] = useState(null);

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

    const withdrawContribution = async (quiz) => {
        const message = quiz.communityStatus === 'approved'
            ? 'Gỡ quiz này khỏi thư viện cộng đồng? Học viên sẽ không còn thấy quiz trong mục Ôn tập.'
            : 'Rút yêu cầu đóng góp quiz này?';
        if (!window.confirm(message)) return;

        setSavingId(quiz.id);
        try {
            const result = await api.withdrawCommunityContribution(quiz.id);
            toast.success(result.message || 'Đã rút quiz khỏi luồng đóng góp.');
            await loadContributions();
        } catch (withdrawError) {
            toast.error(withdrawError.message);
        } finally {
            setSavingId(null);
        }
    };

    return (
        <div className="teacher-community-view">
            <div className="teacher-heading teacher-heading--community">
                <div className="teacher-heading-text">
                    <span className="teacher-community-kicker"><Globe2 size={15} /> Thư viện cộng đồng</span>
                    <h2>Đóng góp quiz miễn phí</h2>
                    <p>Chọn quiz chất lượng để gửi Admin kiểm duyệt. Quiz được duyệt lần đầu nhận thưởng và mở miễn phí cho cộng đồng.</p>
                </div>
                <button type="button" className="teacher-btn-secondary" onClick={loadContributions} disabled={loading}>
                    <RotateCcw size={15} /> Làm mới
                </button>
            </div>

            <div className="teacher-community-stats">
                <div><span>Quiz của bạn</span><strong>{formatNumber(stats.total)}</strong></div>
                <div><span>Chờ duyệt</span><strong>{formatNumber(stats.pending)}</strong></div>
                <div><span>Đang công khai</span><strong>{formatNumber(stats.approved)}</strong></div>
                <div><span>Cần chỉnh sửa</span><strong>{formatNumber(stats.rejected)}</strong></div>
            </div>

            <div className="teacher-community-guidelines">
                <div className="teacher-community-guideline">
                    <Check size={18} />
                    <div>
                        <strong>Tiêu chuẩn tối thiểu</strong>
                        <span>Từ {minimumQuestions} câu hỏi, mỗi câu có ít nhất 2 lựa chọn và 1 đáp án đúng. Nội dung sửa sau khi duyệt sẽ tự động chuyển về chờ duyệt lại.</span>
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

            <div className="qbank-table-container teacher-community-table-wrap">
                <table className="qbank-table teacher-community-table">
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
                        ) : items.map((quiz) => {
                            const status = quiz.communityStatus || 'none';
                            const meta = contributionStatusMeta[status] || contributionStatusMeta.none;
                            const isSaving = savingId === quiz.id;
                            const canSubmit = ['none', 'rejected', 'withdrawn'].includes(status);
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
                                        <p className={`teacher-community-note ${quiz.adminNote ? 'has-note' : ''}`}>
                                            {quiz.adminNote || (status === 'pending' ? 'Admin đang kiểm tra nội dung.' : 'Chưa có phản hồi.')}
                                        </p>
                                    </td>
                                    <td>
                                        <div className="teacher-community-actions">
                                            {canSubmit && (
                                                <button type="button" className="teacher-btn-primary" onClick={() => openSubmission(quiz)} disabled={isSaving}>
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
        </div>
    );
}

/* ════════════════ PROFILE PANEL ════════════════ */
function ProfilePanel({ subscription }) {
    const { user, updateUser } = useAuth();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState('');
    const [avatarUploading, setAvatarUploading] = useState(false);
    const [avatarProgress, setAvatarProgress] = useState(0);
    const [avatarDragging, setAvatarDragging] = useState(false);
    const avatarInputRef = useRef(null);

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

    useEffect(() => {
        return () => {
            if (avatarPreview?.startsWith('blob:')) URL.revokeObjectURL(avatarPreview);
        };
    }, [avatarPreview]);

    const passwordStrength = useMemo(() => getPasswordStrength(form.newPassword), [form.newPassword]);

    const handleChange = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

    const handleAvatarFile = async (file) => {
        if (!file) return;

        if (!AVATAR_UPLOAD_TYPES.includes(file.type)) {
            toast.error('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.');
            return;
        }

        if (file.size > MAX_AVATAR_UPLOAD_SIZE) {
            toast.error('Dung lượng ảnh tối đa là 2MB.');
            return;
        }

        const previewUrl = URL.createObjectURL(file);
        setAvatarPreview(previewUrl);
        setAvatarProgress(0);
        setAvatarUploading(true);

        try {
            const result = await api.uploadTeacherAvatar(file, setAvatarProgress);
            const updatedProfile = result.data || result.profile || {
                ...(profile || {}),
                avatar: result.avatarUrl,
                avatarUrl: result.avatarUrl,
            };

            setProfile(updatedProfile);
            setAvatarPreview('');
            setAvatarProgress(100);
            updateUser({
                name: updatedProfile.name,
                avatar: updatedProfile.avatar || updatedProfile.avatarUrl,
                avatarUrl: updatedProfile.avatarUrl || updatedProfile.avatar,
                isDefaultPassword: updatedProfile.isDefaultPassword,
            });
            toast.success(result.message || 'Cập nhật ảnh đại diện thành công.');
        } catch (e) {
            setAvatarPreview('');
            setAvatarProgress(0);
            toast.error(e.message || 'Upload ảnh đại diện thất bại.');
        } finally {
            setAvatarUploading(false);
            setAvatarDragging(false);
        }
    };

    const handleAvatarSelect = (e) => {
        handleAvatarFile(e.target.files?.[0]);
        e.target.value = '';
    };

    const handleAvatarDragEnter = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setAvatarDragging(true);
    };

    const handleAvatarDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget)) {
            setAvatarDragging(false);
        }
    };

    const handleAvatarDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setAvatarDragging(false);
        handleAvatarFile(e.dataTransfer.files?.[0]);
    };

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
            updateUser({
                name: updatedProfile.name,
                avatar: updatedProfile.avatar || updatedProfile.avatarUrl,
                avatarUrl: updatedProfile.avatarUrl || updatedProfile.avatar,
                isDefaultPassword: updatedProfile.isDefaultPassword,
            });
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
    const rawAvatar = avatarPreview || profile?.avatarUrl || profile?.avatar;
    const avatarSrc = rawAvatar?.startsWith('/uploads') ? toBackendUrl(rawAvatar) : rawAvatar;
    const liveProfileName = form.name.trim() || profile?.name || user?.name || 'Chưa cập nhật';
    const hasTeacherProBadge = subscription?.planCode === 'teacher_pro';

    return (
        <div>
            <div className="teacher-heading">
                <div className="teacher-heading-text">
                    <h2>Hồ sơ giảng viên</h2>
                    <p>Quản lý thông tin giảng viên, avatar và mật khẩu.</p>
                </div>
            </div>

            {profile?.isDefaultPassword && (
                <div className="tprofile-warning">
                    <strong>Đang dùng mật khẩu mặc định</strong>
                    <span>Vui lòng thiết lập mật khẩu mới trong phần Bảo mật để bảo vệ tài khoản giảng viên.</span>
                </div>
            )}

            <div className="teacher-profile-wrap">
                <aside className="tprofile-card tprofile-avatar-card">
                    <div
                        className={`tprofile-dropzone ${avatarDragging ? 'is-dragging' : ''} ${avatarUploading ? 'is-uploading' : ''}`}
                        onDragEnter={handleAvatarDragEnter}
                        onDragOver={handleAvatarDragEnter}
                        onDragLeave={handleAvatarDragLeave}
                        onDrop={handleAvatarDrop}
                    >
                        <div className={`tprofile-avatar-shell ${hasTeacherProBadge ? 'tprofile-avatar-shell--pro' : ''}`}>
                            <div className="tprofile-avatar tprofile-avatar--large">
                                {avatarSrc ? <img src={avatarSrc} alt="Avatar giảng viên" /> : <span>{getInitials(liveProfileName)}</span>}
                            </div>
                            {hasTeacherProBadge && (
                                <span className="tprofile-avatar-pro-seal" title="Teacher Pro" aria-label="Teacher Pro">
                                    <Sparkles size={11} strokeWidth={2.5} />
                                    <span>PRO</span>
                                </span>
                            )}
                        </div>

                        <div className="tprofile-avatar-summary">
                            <h3>
                                <span>{liveProfileName}</span>
                            </h3>
                            <p>{profile?.email || user?.email}</p>
                            <span>{profile?.institution || 'Chưa cập nhật đơn vị'}</span>
                        </div>

                        <p>Kéo thả avatar vào đây hoặc chọn ảnh</p>
                        <small>JPG, PNG, WebP tối đa 2MB</small>
                        <button
                            type="button"
                            className="tprofile-upload-btn"
                            onClick={() => avatarInputRef.current?.click()}
                            disabled={avatarUploading}
                        >
                            {avatarUploading ? 'Đang upload...' : 'Chọn ảnh'}
                        </button>
                        <input
                            ref={avatarInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleAvatarSelect}
                            hidden
                        />
                    </div>

                    {avatarUploading && (
                        <div className="tprofile-upload-progress" aria-live="polite">
                            <div className="tprofile-progress-head">
                                <span>Tiến trình upload</span>
                                <strong>{avatarProgress}%</strong>
                            </div>
                            <div className="tprofile-progress-track">
                                <span style={{ width: `${avatarProgress}%` }} />
                            </div>
                        </div>
                    )}
                </aside>

                <div className="tprofile-form-wrap">
                    <form className="tprofile-form" onSubmit={handleSubmit}>
                        <section className="tprofile-section">
                            <div className="tprofile-form-head">
                                <span>Thông tin cá nhân</span>
                                <h3>Thông tin cơ bản</h3>
                            </div>

                            <div className="tprofile-grid">
                                <div className="tprofile-field">
                                    <label>Họ và tên</label>
                                    <input type="text" name="name" value={form.name} onChange={handleChange} placeholder="VD: Trần Văn A" />
                                </div>
                                <div className="tprofile-field">
                                    <label>Số điện thoại</label>
                                    <input type="text" name="phone" value={form.phone} onChange={handleChange} placeholder="09xxxxxxxx" />
                                </div>
                                <div className="tprofile-field tprofile-full">
                                    <label>Tiểu sử / Giới thiệu</label>
                                    <textarea name="bio" value={form.bio} onChange={handleChange} rows="3" placeholder="Viết vài dòng giới thiệu về chuyên môn, học phần phụ trách..."></textarea>
                                </div>
                            </div>
                        </section>

                        <section className="tprofile-section tprofile-section--security">
                            <div className="tprofile-form-head">
                                <span>Bảo mật</span>
                                <h3>Đổi mật khẩu</h3>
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

                            {form.newPassword && (
                                <div className={`tprofile-strength tprofile-strength--${passwordStrength.score}`}>
                                    <div className="tprofile-strength-head">
                                        <strong style={{ color: passwordStrength.color }}>{passwordStrength.label}</strong>
                                    </div>
                                    <div className="tprofile-strength-bars">
                                        {[1, 2, 3, 4, 5].map((level) => (
                                            <span
                                                key={level}
                                                style={{ background: level <= passwordStrength.score ? passwordStrength.color : '#e2e8f0' }}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}
                        </section>

                        <div className="tprofile-actions">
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
                <SecurityMetricCard label="Tự nộp" value={summary.autoSubmittedCount || 0} hint="Tự động nộp khi hết thời gian" />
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
                Mức vi phạm được tính từ số lần rời tab, copy/paste/phím tắt, chuột phải và thoát toàn màn hình. Hệ thống ghi nhận cảnh báo để giảng viên đánh giá bài làm chính xác hơn.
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
    const [releasingResults, setReleasingResults] = useState(false);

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

    const releaseSelectedResults = async () => {
        if (!selectedQuiz?.id) return;
        setReleasingResults(true);
        try {
            const res = await api.releaseQuizResults(selectedQuiz.id);
            toast.success(res.message || 'Đã trả điểm và mở đáp án cho học viên.');
            const releasedPatch = {
                results_released: 1,
                show_explanation: 1,
                show_result_after: 'immediately',
            };
            setSelectedQuiz((current) => current ? { ...current, ...releasedPatch } : current);
            setReports((current) => current.map((item) => (
                String(item.id) === String(selectedQuiz.id) ? { ...item, ...releasedPatch } : item
            )));
        } catch (error) {
            toast.error(error.message);
        } finally {
            setReleasingResults(false);
        }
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
        const totalAttemptsForQuiz = Number(selectedQuiz.total_attempts || attempts.length || 0);
        const resultsReleased = selectedQuiz.results_released === true
            || selectedQuiz.results_released === 1
            || selectedQuiz.results_released === '1';

        return (
            <div>
                <div className="teacher-heading">
                    <div className="teacher-heading-text">
                        <h2>Chi tiết bài thi: {selectedQuiz.title}</h2>
                        <p>Xem danh sách kết quả học viên đã thi.</p>
                    </div>
                    <div className="teacher-heading-actions">
                        <button
                            type="button"
                            className={`teacher-release-button ${resultsReleased ? 'is-released' : ''}`}
                            onClick={releaseSelectedResults}
                            disabled={releasingResults || resultsReleased || totalAttemptsForQuiz === 0}
                        >
                            {releasingResults ? <Loader2 size={16} className="teacher-spin" /> : <Sparkles size={16} />}
                            {resultsReleased ? 'Đã trả điểm' : totalAttemptsForQuiz === 0 ? 'Chưa có lượt nộp' : 'Trả điểm & đáp án'}
                        </button>
                        <button type="button" onClick={() => setSelectedQuiz(null)} className="teacher-report-back-button">
                            ← Quay lại
                        </button>
                    </div>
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
                        <div className="qbank-table-container teacher-attempts-table-wrap">
                            {loadingAttempts ? (
                                <TeacherState icon={Loader2} title="Đang tải danh sách kết quả..." spinning />
                            ) : (
                                <table className="qbank-table teacher-attempts-table">
                                    <thead>
                                        <tr>
                                            <th>Học viên</th>
                                            <th>Email</th>
                                            <th>Điểm số</th>
                                            <th>Thời gian</th>
                                            <th>Kết quả</th>
                                            <th>Vi phạm</th>
                                            <th className="teacher-attempts-table__submitted">Nộp bài lúc</th>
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
                                                <td className="teacher-attempts-table__submitted">{formatDateTime(a.submitted_at)}</td>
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
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get('tab') || 'overview';
    const setActiveTab = (tab) => setSearchParams({ tab });

    const [dashData, setDashData] = useState(null);
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState('');
    const [subscription, setSubscription] = useState(null);
    const [subscriptionPlans, setSubscriptionPlans] = useState([]);
    const [subscriptionLoading, setSubscriptionLoading] = useState(true);
    const [plansLoading, setPlansLoading] = useState(true);
    const [subscriptionError, setSubscriptionError] = useState('');
    const [upgradingPlan, setUpgradingPlan] = useState('');

    const loadSubscription = useCallback(async () => {
        setSubscriptionLoading(true);
        setSubscriptionError('');
        try {
            const res = await api.getTeacherSubscription();
            setSubscription(res.subscription || null);
            window.dispatchEvent(new Event('teacher-subscription-updated'));
        } catch (error) {
            setSubscriptionError(error.message || 'Không tải được subscription.');
        } finally {
            setSubscriptionLoading(false);
        }
    }, []);

    const loadSubscriptionPlans = useCallback(async () => {
        setPlansLoading(true);
        try {
            const res = await api.getSubscriptionPlans();
            setSubscriptionPlans(res.plans || res.data || []);
        } catch (error) {
            console.error('Subscription plans load error:', error);
            setSubscriptionPlans(FALLBACK_SUBSCRIPTION_PLANS);
        } finally {
            setPlansLoading(false);
        }
    }, []);

    const loadDashboard = useCallback(async () => {
        setDashboardLoading(true);
        setDashboardError('');
        try {
            const data = await api.getTeacherDashboard();
            setDashData(data);
        } catch (error) {
            console.error('Dashboard load error:', error);
            setDashboardError(error.message || 'Không tải được dữ liệu tổng quan.');
        } finally {
            setDashboardLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    useEffect(() => {
        loadSubscription();
        loadSubscriptionPlans();
    }, [loadSubscription, loadSubscriptionPlans]);

    useEffect(() => {
        if (searchParams.get('billing') === '1') {
            setSearchParams({ tab: 'billing' }, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    useEffect(() => {
        if (user?.isDefaultPassword) {
            toast.warning('Tài khoản giảng viên của bạn đang dùng mật khẩu mặc định. Hãy đổi mật khẩu ngay để bảo vệ thông tin!', {
                autoClose: 10000,
                position: 'top-center'
            });
        }
    }, [user?.isDefaultPassword]);

    const handleCreateZaloPayPayment = async (planCode) => {
        setUpgradingPlan(planCode);
        try {
            const res = await api.createZaloPaySubscriptionPayment(planCode);
            const paymentUrl = res.payment?.paymentUrl;
            if (!paymentUrl) {
                throw new Error('Không nhận được liên kết thanh toán từ ZaloPay.');
            }
            toast.info('Đang chuyển đến cổng thanh toán ZaloPay...');
            window.location.assign(paymentUrl);
        } catch (error) {
            toast.error(error.message || 'Không thể tạo giao dịch thanh toán lúc này.');
            if (error.status === 401) navigate('/teacher/login');
        } finally {
            setUpgradingPlan('');
        }
    };

    return (
        <main className="teacher-dashboard">
            <div className="teacher-shell">

                {/* SIDEBAR */}
                <aside className="teacher-sidebar">
                    <div className="teacher-brand">
                        <div className="teacher-brand__eyebrow">
                            <ShieldAlert size={14} />
                            Teacher Portal
                        </div>
                        <h1>EZQuizzz Giảng viên</h1>
                        <p>Quản lý ngân hàng câu hỏi, bài thi và báo cáo học viên.</p>
                    </div>
                    <nav className="teacher-sidebar__nav" aria-label="Teacher portal">
                        {tabs.map((tab) => (
                            <button key={tab.id} className={activeTab === tab.id ? 'is-active' : ''} onClick={() => setActiveTab(tab.id)}>
                                <span className="teacher-sidebar__nav-label">
                                    <NavIcon d={tab.icon} />
                                    {tab.label}
                                </span>
                            </button>
                        ))}
                    </nav>
                    <div className="teacher-sidebar__foot">
                        <div className="teacher-sidebar__foot-main">
                            <strong>{user?.name || 'Giảng viên'}</strong>
                            {subscription && (
                                <span className={`teacher-sidebar__plan-badge teacher-sidebar__plan-badge--${getPlanTone(subscription.planCode)}`}>
                                    {subscription.planName || subscription.name || 'Free'}
                                </span>
                            )}
                        </div>
                        <span className="teacher-sidebar__foot-role">Tài khoản giảng viên</span>
                    </div>
                </aside>

                {/* MAIN CONTENT WRAPPER */}
                <div className="teacher-main">
                    {/* DYNAMIC CONTENT */}
                    <section className="teacher-content">
                        {activeTab === 'overview' && (
                            <OverviewPanel
                                stats={dashData?.stats}
                                recentQuizzes={dashData?.recentQuizzes}
                                loading={dashboardLoading}
                                error={dashboardError}
                                onNavigate={setActiveTab}
                                onRetry={loadDashboard}
                            />
                        )}
                        {activeTab === 'questions' && (
                            <QuestionBankPanel
                                subscription={subscription}
                                subscriptionLoading={subscriptionLoading}
                                subscriptionError={subscriptionError}
                                onOpenBilling={() => setActiveTab('billing')}
                                onSubscriptionChange={setSubscription}
                                onRefreshSubscription={loadSubscription}
                            />
                        )}
                        {activeTab === 'quizzes' && <QuizPanel />}
                        {activeTab === 'contributions' && <CommunityContributionPanel />}
                        {activeTab === 'results' && <ReportPanel />}
                        {activeTab === 'billing' && (
                            <BillingPanel
                                plans={subscriptionPlans}
                                currentSubscription={subscription}
                                loading={plansLoading}
                                upgradingPlan={upgradingPlan}
                                onUpgrade={handleCreateZaloPayPayment}
                            />
                        )}
                        {activeTab === 'profile' && <ProfilePanel subscription={subscription} />}
                    </section>
                </div>
            </div>
        </main>
    );
}
