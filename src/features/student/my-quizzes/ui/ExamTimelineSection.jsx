import { useEffect, useState } from 'react';
import {
    BookOpen,
    Clock,
    ListChecks,
    Play,
    Radio,
    School,
    Timer,
} from 'lucide-react';
import { getExamTimeline } from '@/features/student/gradebook/api/gradebookApi';

function formatCountdown(seconds) {
    if (seconds <= 0) return '00:00';
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;

    if (d > 0) return `${d} ngày ${h} giờ`;
    if (h > 0) return `${h} giờ ${m} phút`;
    return `${m} phút ${s < 10 ? '0' : ''}${s}s`;
}

export default function ExamTimelineSection({ onStartQuiz }) {
    const [timeline, setTimeline] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let ignore = false;
        getExamTimeline()
            .then((res) => {
                if (!ignore && res?.data) {
                    setTimeline(res.data);
                }
            })
            .catch((err) => {
                console.error('Không thể tải timeline ca thi:', err);
            })
            .finally(() => {
                if (!ignore) setLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, []);

    // Countdown timer tick every second + tự động chuyển trạng thái khi đếm về 0
    useEffect(() => {
        if (!timeline.length) return;

        const interval = setInterval(() => {
            const nowMs = Date.now();
            setTimeline((prev) =>
                prev.map((item) => {
                    if (item.countdownSeconds > 1) {
                        return { ...item, countdownSeconds: item.countdownSeconds - 1 };
                    }
                    if (item.countdownSeconds === 1) {
                        if (item.examStatus === 'upcoming') {
                            const closeMs = item.closeTime ? new Date(item.closeTime).getTime() : null;
                            const nextCountdown = Number.isFinite(closeMs) && closeMs > nowMs
                                ? Math.max(0, Math.round((closeMs - nowMs) / 1000))
                                : 0;
                            return { ...item, examStatus: 'open', isLive: true, countdownSeconds: nextCountdown };
                        }
                        if (item.examStatus === 'open' && item.closeTime) {
                            return { ...item, examStatus: 'closed', isLive: false, countdownSeconds: 0 };
                        }
                        return { ...item, countdownSeconds: 0 };
                    }
                    return item;
                })
            );
        }, 1000);

        return () => clearInterval(interval);
    }, [timeline.length]);

    // Nhắc nhở các ca thi đang mở hoặc sắp diễn ra mà sinh viên chưa hoàn tất hết lượt
    const activeAndUpcoming = timeline.filter((t) => {
        if (t.examStatus !== 'open' && t.examStatus !== 'upcoming') return false;
        if (t.isCompletedByStudent) return false;
        if (t.attemptStatus === 'submitted' && !t.hasRemainingAttempts) return false;
        return true;
    });

    if (loading || !activeAndUpcoming.length) return null;

    return (
        <section className="student-timeline-banner" aria-label="Trục thời gian ca thi trực tuyến">
            <div className="student-timeline-head">
                <div className="student-timeline-title">
                    <span className="student-timeline-pulse-icon">
                        <Radio size={16} />
                    </span>
                    <strong>Lịch thi & Ca thi Trực tuyến</strong>
                    <span className="student-timeline-count-badge">
                        {activeAndUpcoming.length} ca thi cần làm
                    </span>
                </div>
                <small className="student-timeline-hint">
                    Chỉ hiển thị các ca thi đang mở hoặc sắp diễn ra mà bạn chưa nộp bài.
                </small>
            </div>

            <div className="student-timeline-cards">
                {activeAndUpcoming.map((item) => {
                    const isOpen = item.examStatus === 'open';
                    const isInProgress = item.attemptStatus === 'in_progress';

                    return (
                        <article
                            key={item.id}
                            className={`student-timeline-card ${isOpen ? 'is-live-open' : 'is-upcoming'}`}
                        >
                            <div className="student-timeline-card__status-row">
                                {isOpen ? (
                                    <span className="student-live-badge">
                                        <span className="student-live-dot" />
                                        {isInProgress ? 'ĐANG LÀM DỞ' : 'ĐANG MỞ THI'}
                                    </span>
                                ) : (
                                    <span className="student-upcoming-badge">
                                        <Timer size={13} />
                                        SẮP DIỄN RA
                                    </span>
                                )}

                                <span className="student-timeline-countdown">
                                    {isOpen ? (
                                        item.closeTime ? `Đóng sau: ${formatCountdown(item.countdownSeconds)}` : 'Đang mở tự do'
                                    ) : (
                                        `Mở sau: ${formatCountdown(item.countdownSeconds)}`
                                    )}
                                </span>
                            </div>

                            <div className="student-timeline-card__main">
                                <div className="student-timeline-card__meta">
                                    {item.courseCode && (
                                        <span className="clo-code-pill" title={item.courseName || item.courseCode}>
                                            <BookOpen size={11} /> {item.courseCode}
                                        </span>
                                    )}
                                    {item.classCode && (
                                        <span className="student-timeline-class" title={item.className || item.classCode}>
                                            <School size={12} /> Lớp {item.classCode}
                                        </span>
                                    )}
                                    {item.componentName && (
                                        <span className="student-timeline-comp">
                                            {item.componentName}
                                        </span>
                                    )}
                                </div>

                                <h4 className="student-timeline-quiz-title" title={item.title}>
                                    {item.title}
                                </h4>

                                {item.courseName && (
                                    <div className="student-timeline-course-name">
                                        Học phần: {item.courseName}
                                    </div>
                                )}

                                <div className="student-timeline-submeta">
                                    {Number(item.questionCount) > 0 && (
                                        <>
                                            <span><ListChecks size={12} /> {item.questionCount} câu</span>
                                            <span>•</span>
                                        </>
                                    )}
                                    <span><Clock size={12} /> {item.duration} phút</span>
                                    {item.teacherName && (
                                        <>
                                            <span>•</span>
                                            <span>GV: {item.teacherName}</span>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div className="student-timeline-card__cta">
                                {item.isBanned || item.enrollmentStatus === 'banned' ? (
                                    <button
                                        type="button"
                                        className="student-timeline-btn is-disabled"
                                        disabled
                                        title={item.banReason ? `Bị cấm thi — Lý do: ${item.banReason}` : 'Bạn đang bị cấm thi tại lớp học phần này'}
                                        style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca' }}
                                    >
                                        Bị cấm thi
                                    </button>
                                ) : isOpen ? (
                                    <button
                                        type="button"
                                        className="student-timeline-btn is-live"
                                        onClick={() => onStartQuiz({
                                            ...item,
                                            participantStatus: item.participantStatus || item.attemptStatus || 'joined',
                                        })}
                                    >
                                        <Play size={14} fill="currentColor" />
                                        {isInProgress
                                            ? 'Tiếp tục làm bài'
                                            : item.attemptStatus === 'submitted' && item.hasRemainingAttempts
                                                ? 'Làm lại bài thi'
                                                : 'Vào phòng thi ngay'}
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="student-timeline-btn is-disabled"
                                        disabled
                                        title="Chưa đến thời gian mở ca thi"
                                    >
                                        <Clock size={14} />
                                        Chưa đến giờ
                                    </button>
                                )}
                            </div>
                        </article>
                    );
                })}
            </div>
        </section>
    );
}
