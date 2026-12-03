import { useMemo, useState } from 'react';
import {
    AlertTriangle,
    ArrowUpDown,
    Clock,
    Copy,
    Filter,
    Loader2,
    Maximize2,
    MonitorOff,
    MousePointerClick,
    ShieldAlert,
    ShieldCheck,
    UserCheck,
    WifiOff,
    X,
} from 'lucide-react';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { formatDateTime, formatDuration } from '@/features/teacher/shared/lib/format';
import {
    formatSecurityEventMetadata,
    getSecurityEventCategory,
    getSecurityEventTone,
    SECURITY_EVENT_CATEGORIES,
    securityEventLabel,
} from '../lib/securityMeta';
import { formatScoreOutOf100 } from '../lib/scoreFormat';
import ViolationBadge from './ViolationBadge';

function getEventIcon(eventType) {
    const type = String(eventType || '');
    if (type.startsWith('proctor_')) return UserCheck;
    if (type === 'fullscreen_exit') return Maximize2;
    if (type === 'tab_switch' || type === 'window_blur' || type === 'window_focus') return MonitorOff;
    if (type === 'copy' || type === 'paste') return Copy;
    if (type === 'right_click' || type === 'blocked_shortcut') return MousePointerClick;
    if (type === 'presence_gap' || type === 'concurrent_session') return WifiOff;
    return AlertTriangle;
}

export default function SecurityEventsModal({ detail, loading, onClose }) {
    const [activeCategory, setActiveCategory] = useState('all');
    const [onlyCounted, setOnlyCounted] = useState(false);
    const [sortDesc, setSortDesc] = useState(false);

    const attempt = detail?.attempt || detail || {};
    const events = useMemo(() => (Array.isArray(detail?.events) ? detail.events : []), [detail]);
    const summary = attempt.securitySummary || {};

    const categoryCounts = useMemo(() => {
        const counts = { all: events.length, focus: 0, input: 0, network: 0, proctor: 0 };
        events.forEach((ev) => {
            const cat = getSecurityEventCategory(ev.eventType);
            if (counts[cat] !== undefined) {
                counts[cat] += 1;
            }
        });
        return counts;
    }, [events]);

    const filteredEvents = useMemo(() => {
        const indexed = events.map((ev, idx) => ({
            ...ev,
            sequenceOrder: idx + 1,
            category: getSecurityEventCategory(ev.eventType),
            tone: getSecurityEventTone(ev),
            metaChips: formatSecurityEventMetadata(ev),
        }));

        const matches = indexed.filter((ev) => {
            if (activeCategory !== 'all' && ev.category !== activeCategory) return false;
            if (onlyCounted) {
                const isCountedViolation = ev.metadata?.counted === true || ev.tone === 'danger' || ev.tone === 'warning';
                if (!isCountedViolation) return false;
            }
            return true;
        });

        return sortDesc ? [...matches].reverse() : matches;
    }, [events, activeCategory, onlyCounted, sortDesc]);

    if (!detail) return null;

    const tabAndWindowTotal = Number(summary.tabSwitchCount || 0);
    const windowBlurTotal = Number(summary.windowBlurCount || 0)
        || events.filter((ev) => ev.eventType === 'window_blur').length;
    const fullscreenTotal = Number(summary.fullscreenExits || 0);
    const exactCopyEvents = events.filter((ev) => ev.eventType === 'copy').length;
    const pasteCount = Number(summary.pasteCount || 0)
        || events.filter((ev) => ev.eventType === 'paste').length;
    const shortcutCount = Number(summary.blockedShortcutCount || 0)
        || events.filter((ev) => ev.eventType === 'blocked_shortcut').length;
    const copyCount = exactCopyEvents > 0
        ? exactCopyEvents
        : Math.max(0, Number(summary.copyCount || 0) - pasteCount - shortcutCount);
    const copyPasteTotal = copyCount + pasteCount;
    const rightClickCount = Number(summary.rightClickCount || 0);
    const inputBlockedTotal = rightClickCount + shortcutCount;
    const presenceGapSec = Number(summary.presenceGapSeconds || 0);
    const presenceGapCount = Number(summary.presenceGapCount || 0)
        || events.filter((ev) => ev.eventType === 'presence_gap').length;
    const concurrentCount = Number(summary.concurrentSessionCount || 0);
    const examSetCode = attempt.examSetCode || attempt.exam_set_code || null;
    const isAutoSubmitted = Boolean(attempt.isAutoSubmitted ?? attempt.autoSubmitted);

    const telemetryCards = [
        {
            key: 'tab',
            label: 'Rời tab / Cửa sổ',
            value: `${tabAndWindowTotal}`,
            unit: 'lần',
            sub: windowBlurTotal > 0 ? `${windowBlurTotal} lượt mất tiêu điểm` : 'Chuyển sang cửa sổ khác',
            isAlert: tabAndWindowTotal > 0,
            category: 'focus',
        },
        {
            key: 'fullscreen',
            label: 'Thoát toàn màn hình',
            value: `${fullscreenTotal}`,
            unit: 'lần',
            sub: 'Rời chế độ toàn màn hình',
            isAlert: fullscreenTotal > 0,
            category: 'focus',
        },
        {
            key: 'copy',
            label: 'Sao chép / Dán',
            value: `${copyPasteTotal}`,
            unit: 'lần',
            sub: `Sao chép: ${copyCount} • Dán: ${pasteCount}`,
            isAlert: copyPasteTotal > 0,
            category: 'input',
        },
        {
            key: 'shortcut',
            label: 'Chuột phải / Phím tắt',
            value: `${inputBlockedTotal}`,
            unit: 'lần',
            sub: `Chuột: ${rightClickCount} • Phím: ${shortcutCount}`,
            isAlert: inputBlockedTotal > 0,
            category: 'input',
        },
        {
            key: 'presence',
            label: 'Mất tín hiệu',
            value: `${presenceGapSec}s`,
            unit: '',
            sub: presenceGapCount > 0 ? `${presenceGapCount} nhịp gián đoạn` : 'Kết nối ổn định',
            isAlert: presenceGapSec >= 20,
            category: 'network',
        },
        {
            key: 'concurrent',
            label: 'Thiết bị đồng thời',
            value: `${concurrentCount}`,
            unit: 'phiên',
            sub: concurrentCount > 0 ? 'Phát hiện đăng nhập kép' : '1 thiết bị duy nhất',
            isAlert: concurrentCount > 0,
            category: 'network',
        },
    ];

    const submissionStatusLabel = isAutoSubmitted
        ? 'Thu bài tự động / Hết giờ'
        : attempt.status === 'in_progress'
            ? 'Đang làm bài trong phòng thi'
            : 'Sinh viên chủ động nộp bài';

    return (
        <div className="qform-overlay" onClick={onClose}>
            <div className="qform-modal teacher-security-modal" onClick={(e) => e.stopPropagation()}>
                <div className="qform-modal__head teacher-security-modal__head">
                    <div className="teacher-security-modal__title-wrap">
                        <div className="teacher-security-modal__title-row">
                            <h2>Nhật ký chống gian lận</h2>
                            <ViolationBadge level={attempt.violationLevel} />
                            {examSetCode && (
                                <span className="teacher-security-modal__exam-set-pill">
                                    Mã đề: {examSetCode}
                                </span>
                            )}
                        </div>
                        <p>
                            <strong>{attempt.studentName || 'Sinh viên'}</strong>
                            {attempt.studentCode ? ` • MSSV: ${attempt.studentCode}` : ''}
                            {attempt.studentEmail ? ` • ${attempt.studentEmail}` : ''}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng" className="teacher-security-modal__close">
                        <X size={20} />
                    </button>
                </div>

                <div className="qform-modal__body teacher-security-modal__body">
                    {/* Student Attempt Dossier Strip */}
                    <div className="teacher-security-dossier-strip">
                        <div className="teacher-security-dossier-strip__item">
                            <span>Điểm bài thi</span>
                            <strong>{formatScoreOutOf100(attempt.score)}</strong>
                        </div>
                        <div className="teacher-security-dossier-strip__item">
                            <span>Thời gian làm bài</span>
                            <strong>{formatDuration(attempt.timeSpent)}</strong>
                        </div>
                        <div className="teacher-security-dossier-strip__item">
                            <span>Hình thức kết thúc</span>
                            <strong className={isAutoSubmitted ? 'is-warning' : ''}>
                                {submissionStatusLabel}
                            </strong>
                        </div>
                        <div className="teacher-security-dossier-strip__item">
                            <span>Tổng sự kiện ghi nhận</span>
                            <strong>{events.length} sự kiện</strong>
                        </div>
                    </div>

                    {/* 6-Card Compact Telemetry Grid */}
                    <div className="teacher-security-modal-summary">
                        {telemetryCards.map((card) => (
                            <button
                                key={card.key}
                                type="button"
                                className={`teacher-security-telemetry-card ${card.isAlert ? 'is-alert' : ''} ${activeCategory === card.category ? 'is-selected' : ''}`}
                                onClick={() => setActiveCategory((prev) => (prev === card.category ? 'all' : card.category))}
                                title={`${card.label} — ${card.sub}`}
                            >
                                <div className="teacher-security-telemetry-card__top">
                                    <span>{card.label}</span>
                                    {card.isAlert && <span className="teacher-security-telemetry-card__dot" />}
                                </div>
                                <strong>
                                    {card.value}
                                    {card.unit ? <small> {card.unit}</small> : null}
                                </strong>
                            </button>
                        ))}
                    </div>

                    {/* Timeline Filter & Sort Toolbar */}
                    <div className="teacher-security-timeline-toolbar">
                        <div className="teacher-security-category-pills" role="tablist" aria-label="Bộ lọc nhóm sự kiện giám sát">
                            {SECURITY_EVENT_CATEGORIES.map((cat) => {
                                const count = categoryCounts[cat.id] || 0;
                                return (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        className={`teacher-security-category-pill ${activeCategory === cat.id ? 'is-active' : ''}`}
                                        onClick={() => setActiveCategory(cat.id)}
                                    >
                                        <span>{cat.label}</span>
                                        <b>{count}</b>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="teacher-security-timeline-actions">
                            <button
                                type="button"
                                className={`teacher-security-filter-toggle ${onlyCounted ? 'is-active' : ''}`}
                                onClick={() => setOnlyCounted((prev) => !prev)}
                            >
                                <Filter size={13} />
                                <span>Chỉ lỗi tính vi phạm</span>
                            </button>
                            <button
                                type="button"
                                className="teacher-security-filter-toggle"
                                onClick={() => setSortDesc((prev) => !prev)}
                                title="Đổi thứ tự thời gian"
                            >
                                <ArrowUpDown size={13} />
                                <span>{sortDesc ? 'Mới nhất trước' : 'Theo trình tự thi'}</span>
                            </button>
                        </div>
                    </div>

                    {loading ? (
                        <TeacherState icon={Loader2} title="Đang tải nhật ký giám sát..." spinning />
                    ) : events.length === 0 ? (
                        <TeacherState
                            icon={ShieldCheck}
                            title="Phiên thi an toàn — Không phát sinh sự kiện bất thường"
                            description="Hệ thống không ghi nhận hành vi rời tab, sao chép hay mất kết nối của sinh viên trong suốt quá trình làm bài."
                        />
                    ) : filteredEvents.length === 0 ? (
                        <TeacherState
                            icon={ShieldAlert}
                            title="Không có sự kiện trong nhóm lọc này"
                            description="Thử chuyển sang nhóm 'Tất cả sự kiện' hoặc tắt bộ lọc 'Chỉ lỗi tính vi phạm'."
                        />
                    ) : (
                        <div className="teacher-security-timeline">
                            {filteredEvents.map((event) => {
                                const EventIcon = getEventIcon(event.eventType);
                                return (
                                    <div key={event.id} className={`teacher-security-timeline-item is-${event.tone}`}>
                                        <div className="teacher-security-timeline-item__badge">
                                            <EventIcon size={14} />
                                            <span>#{String(event.sequenceOrder).padStart(2, '0')}</span>
                                        </div>
                                        <div className="teacher-security-timeline-item__content">
                                            <div className="teacher-security-timeline-item__header">
                                                <strong>{securityEventLabel[event.eventType] || event.eventType}</strong>
                                                <time className="teacher-security-timeline-item__time">
                                                    <Clock size={12} />
                                                    <span>{formatDateTime(event.eventTime)}</span>
                                                </time>
                                            </div>
                                            {event.metaChips.length > 0 && (
                                                <div className="teacher-security-timeline-item__chips">
                                                    {event.metaChips.map((chip, chipIdx) => (
                                                        <span
                                                            key={`${event.id}-chip-${chipIdx}`}
                                                            className={`teacher-security-meta-chip is-${chip.tone || 'neutral'}`}
                                                        >
                                                            <em>{chip.label}:</em> {chip.value}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
