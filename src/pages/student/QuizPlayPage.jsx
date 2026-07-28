import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Cloud,
    CloudOff,
    Flag,
    Loader2,
    Send,
    ShieldAlert,
    ShieldCheck,
    WifiOff,
} from 'lucide-react';
import { submitQuiz } from '@/features/student/quiz-attempt/api/attemptApi';
import { exitFullscreen } from '@/features/student/quiz-attempt/lib/fullscreen';
import { getQuestionTone, securityLevelLabel } from '@/features/student/quiz-attempt/lib/quizPlayMeta';
import useQuizAttempt from '@/features/student/quiz-attempt/model/useQuizAttempt';
import useAutosave from '@/features/student/quiz-attempt/model/useAutosave';
import useQuizSecurity from '@/features/student/quiz-attempt/model/useQuizSecurity';
import useFullscreenGate from '@/features/student/quiz-attempt/model/useFullscreenGate';
import { QuizErrorCard, QuizLoadingCard } from '@/features/student/quiz-attempt/ui/QuizStateCard';
import ConfirmSubmitModal from '@/features/student/quiz-attempt/ui/ConfirmSubmitModal';
import FullscreenGateModal from '@/features/student/quiz-attempt/ui/FullscreenGateModal';
import QuizTimer from '@/features/student/quiz-attempt/ui/QuizTimer';
import './StudentQuizExperience.css';

// Trang làm bài = composition của 5 hook quiz-attempt (ARCH-023).
// Page giữ: timer + handleSubmit (xương sống), điều hướng câu hỏi, JSX chính.
export default function QuizPlayPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const quizRootRef = useRef(null);
    const saveTimeoutRef = useRef({});
    // Autosave khởi tạo sau useQuizAttempt (cần attemptId) nhưng bootstrap cần
    // markRestored của autosave — nối qua ref, đến lúc startQuiz resolve thì đã gán.
    const markRestoredRef = useRef(() => {});

    const [current, setCurrent] = useState(0);
    const [showConfirm, setShowConfirm] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [timeUp, setTimeUp] = useState(false);
    const [enforcementError, setEnforcementError] = useState('');

    const {
        loading,
        error,
        attemptId,
        questions,
        duration,
        deadlineAt,
        answers,
        setAnswers,
        flagged,
        setFlagged,
        securitySettings,
        deviceWarning,
        clockOffsetRef,
        syncServerClock,
        timeLeftRef,
        submittedRef,
    } = useQuizAttempt({
        id,
        saveTimeoutRef,
        onRestored: (hasSavedAnswers) => markRestoredRef.current(hasSavedAnswers),
    });

    // Giữ đúng trình tự gốc khi backend tự nộp bài (hết hạn attempt):
    // đánh dấu submitted → khoá UI → thoát fullscreen → sang trang kết quả.
    const handleAutoSubmitted = useCallback(async (autoSubmitResult) => {
        submittedRef.current = true;
        setSubmitting(true);
        await exitFullscreen().catch(() => {});
        navigate(`/quiz/${id}/result`, {
            state: {
                attemptId: autoSubmitResult.attemptId,
                score: autoSubmitResult.score,
                correctAnswers: autoSubmitResult.correctAnswers,
                totalQuestions: autoSubmitResult.totalQuestions,
                timeTakenSeconds: autoSubmitResult.timeTakenSeconds,
                result: autoSubmitResult.result,
                passingScore: autoSubmitResult.passingScore,
                submittedByTimer: true,
            },
        });
    }, [id, navigate, submittedRef]);

    const handleSecurityEnforcement = useCallback(async (enforcement) => {
        if (enforcement?.action === 'auto_submit' && enforcement.result?.attemptId) {
            await handleAutoSubmitted(enforcement.result);
            return;
        }
        submittedRef.current = true;
        await exitFullscreen().catch(() => {});
        setEnforcementError(
            enforcement?.message
            || 'Lượt thi đã bị khóa vì chính sách chống gian lận. Vui lòng liên hệ giảng viên.'
        );
    }, [handleAutoSubmitted, submittedRef]);

    const {
        online,
        saveState,
        saveMessage,
        lastSavedAt,
        scheduleSave,
        markRestored,
        setSaveFailure,
    } = useAutosave({
        attemptId,
        questions,
        submittedRef,
        saveTimeoutRef,
        onAutoSubmitted: handleAutoSubmitted,
        onSessionConflict: handleSecurityEnforcement,
        syncServerClock,
    });

    useEffect(() => {
        markRestoredRef.current = markRestored;
    }, [markRestored]);

    const {
        securityCounts,
        securityNotice,
        securityLevel,
        recordSecurityEvent,
    } = useQuizSecurity({
        attemptId,
        quizId: id,
        loading,
        securitySettings,
        submittedRef,
        timeLeftRef,
        syncServerClock,
        onEnforcement: handleSecurityEnforcement,
        deviceWarning,
    });

    const { fullscreenActive, fullscreenError, enterFullscreen } = useFullscreenGate({
        attemptId,
        securitySettings,
        submittedRef,
        quizRootRef,
        recordSecurityEvent,
    });

    const answered = Object.keys(answers).length;
    const flaggedCount = Object.values(flagged).filter(Boolean).length;
    const progress = questions.length ? Math.round((answered / questions.length) * 100) : 0;
    const currentQuestion = questions[current];
    const isFullscreenGateActive = securitySettings.fullscreenMode && !fullscreenActive && !submitting && !timeUp;
    const totalSecurityEvents = securityCounts.tabSwitches
        + securityCounts.copyCount
        + securityCounts.rightClicks
        + securityCounts.fullscreenExits
        + securityCounts.concurrentSessionCount
        + (securityCounts.presenceGapSeconds > 0 ? 1 : 0);
    const securityTone = securityLevel === 'high' || securityCounts.tabSwitches >= securitySettings.maxTabSwitches || totalSecurityEvents >= 8
        ? 'is-error'
        : (securityLevel === 'medium' || totalSecurityEvents > 0) ? 'is-warning' : '';

    const handleSelect = (optionId) => {
        setAnswers((previous) => {
            const next = { ...previous, [current]: optionId };
            scheduleSave(current, optionId, flagged[current]);
            return next;
        });
    };

    const toggleFlag = () => {
        setFlagged((previous) => {
            const nextFlag = !previous[current];
            const next = { ...previous, [current]: nextFlag };
            scheduleSave(current, answers[current], nextFlag);
            return next;
        });
    };

    const handleSubmit = useCallback(async (reason = 'manual') => {
        if (submitting || submittedRef.current || !attemptId) return;
        submittedRef.current = true;
        setSubmitting(true);
        setShowConfirm(false);

        Object.values(saveTimeoutRef.current).forEach(clearTimeout);

        try {
            const answerPayload = questions.map((question, index) => ({
                questionId: question.id,
                selectedOptionId: answers[index] || null,
            }));

            const result = await submitQuiz(id, attemptId, answerPayload);
            await exitFullscreen().catch(() => {});

            navigate(`/quiz/${id}/result`, {
                state: {
                    attemptId: result.attemptId,
                    score: result.score,
                    correctAnswers: result.correctAnswers,
                    totalQuestions: result.totalQuestions,
                    timeTakenSeconds: result.timeTakenSeconds,
                    result: result.result,
                    passingScore: result.passingScore,
                    submittedByTimer: reason === 'timeup',
                },
            });
        } catch (err) {
            submittedRef.current = false;
            setSubmitting(false);
            setSaveFailure(err.message || 'Lỗi khi nộp bài. Vui lòng thử lại.');
        }
    }, [answers, attemptId, id, navigate, questions, setSaveFailure, submittedRef, submitting]);

    const handleTimerExpire = useCallback(() => {
        if (loading || submitting || submittedRef.current || questions.length === 0) return;
        setTimeUp(true);
        handleSubmit('timeup');
    }, [handleSubmit, loading, questions.length, submittedRef, submitting]);

    const saveStatus = useMemo(() => {
        if (!online || saveState === 'offline') return { icon: CloudOff, label: 'Offline', tone: 'is-offline' };
        if (saveState === 'saving') return { icon: Loader2, label: 'Đang lưu...', tone: 'is-saving' };
        if (saveState === 'saved') return { icon: Cloud, label: lastSavedAt ? `Đã lưu ${lastSavedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : 'Đã lưu', tone: 'is-saved' };
        if (saveState === 'error') return { icon: AlertTriangle, label: 'Lưu lỗi', tone: 'is-error' };
        return { icon: ShieldCheck, label: 'Sẵn sàng', tone: '' };
    }, [lastSavedAt, online, saveState]);

    if (loading) {
        return <QuizLoadingCard />;
    }

    if (error || questions.length === 0) {
        return <QuizErrorCard message={error} />;
    }
    if (enforcementError) {
        return <QuizErrorCard message={enforcementError} />;
    }

    const SaveIcon = saveStatus.icon;

    return (
        <main ref={quizRootRef} className="quiz-shell quiz-shell--secure">
            <div className="quiz-progress-strip">
                <span style={{ width: `${progress}%` }} />
            </div>

            {(submitting || timeUp) && (
                <div className="quiz-submit-overlay">
                    <div>
                        <Loader2 className="quiz-spin" size={30} />
                        <h3>{timeUp ? 'Đã hết giờ, hệ thống đang nộp bài' : 'Đang nộp bài'}</h3>
                        <p>Vui lòng giữ kết nối ổn định trong giây lát.</p>
                    </div>
                </div>
            )}

            {isFullscreenGateActive && (
                <FullscreenGateModal fullscreenError={fullscreenError} onEnter={enterFullscreen} />
            )}

            <div className="quiz-layout">
                <section className="quiz-main-card">
                    <header className="quiz-topbar">
                        <div>
                            <span>Câu {current + 1} / {questions.length} • {duration} phút</span>
                            <strong>{progress}% hoàn thành</strong>
                        </div>
                        <QuizTimer
                            deadlineAt={deadlineAt}
                            clockOffsetRef={clockOffsetRef}
                            timeLeftRef={timeLeftRef}
                            onExpire={handleTimerExpire}
                        />
                        <div className={`quiz-save-pill ${saveStatus.tone}`}>
                            <SaveIcon size={16} className={saveState === 'saving' ? 'quiz-spin' : ''} />
                            {saveStatus.label}
                        </div>
                        <div className={`quiz-security-pill ${securityTone}`}>
                            <ShieldAlert size={16} />
                            {totalSecurityEvents > 0 ? `${totalSecurityEvents} cảnh báo` : 'Bảo vệ'}
                        </div>
                    </header>

                    {saveMessage && (
                        <div className={`quiz-inline-alert ${saveState === 'error' ? 'is-error' : ''}`}>
                            {online ? <AlertTriangle size={16} /> : <WifiOff size={16} />}
                            {saveMessage}
                        </div>
                    )}

                    {securityNotice && (
                        <div className={`quiz-inline-alert is-security ${securityTone === 'is-error' ? 'is-error' : ''}`}>
                            <ShieldAlert size={16} />
                            {securityNotice}
                        </div>
                    )}

                    <article className="quiz-question-card">
                        <div className="quiz-question-head">
                            <div>
                                <span>Câu hỏi {current + 1}</span>
                                <h1>{currentQuestion.content}</h1>
                            </div>
                            <button type="button" onClick={toggleFlag} className={`quiz-flag-btn ${flagged[current] ? 'is-active' : ''}`}>
                                <Flag size={17} fill={flagged[current] ? 'currentColor' : 'none'} />
                                {flagged[current] ? 'Bỏ cắm cờ' : 'Cắm cờ'}
                            </button>
                        </div>

                        <div className="quiz-options">
                            {(currentQuestion.options || []).map((option, optionIndex) => {
                                const selected = answers[current] === option.id;
                                return (
                                    <button
                                        type="button"
                                        key={option.id}
                                        onClick={() => handleSelect(option.id)}
                                        className={selected ? 'is-selected' : ''}
                                    >
                                        <span>{String.fromCharCode(65 + optionIndex)}</span>
                                        <strong>{option.option_text}</strong>
                                        {selected && <CheckCircle2 size={18} />}
                                    </button>
                                );
                            })}
                        </div>

                        <footer className="quiz-actions">
                            <button type="button" onClick={() => setCurrent((value) => Math.max(0, value - 1))} disabled={current === 0}>
                                <ArrowLeft size={16} />
                                Trước
                            </button>
                            <div>
                                {current < questions.length - 1 ? (
                                    <button type="button" className="is-primary" onClick={() => setCurrent((value) => Math.min(questions.length - 1, value + 1))}>
                                        Tiếp theo
                                        <ArrowRight size={16} />
                                    </button>
                                ) : (
                                    <button type="button" className="is-submit" onClick={() => setShowConfirm(true)}>
                                        <Send size={16} />
                                        Nộp bài
                                    </button>
                                )}
                            </div>
                        </footer>
                    </article>
                </section>

                <aside className="quiz-side-card">
                    <div className="quiz-side-summary">
                        <div><strong>{answered}</strong><span>Đã làm</span></div>
                        <div><strong>{questions.length - answered}</strong><span>Còn lại</span></div>
                        <div><strong>{flaggedCount}</strong><span>Cắm cờ</span></div>
                    </div>

                    <div className={`quiz-security-summary ${securityTone}`}>
                        <div>
                            <ShieldAlert size={16} />
                            <strong>Giám sát phiên thi</strong>
                        </div>
                        <span>Mức vi phạm: {securityLevelLabel[securityLevel] || securityLevelLabel.none}</span>
                        <span>Rời tab: {securityCounts.tabSwitches}/{securitySettings.maxTabSwitches}</span>
                        <span>Copy/shortcut: {securityCounts.copyCount}</span>
                        <span>Chuột phải: {securityCounts.rightClicks}</span>
                        {securitySettings.fullscreenMode && <span>Thoát fullscreen: {securityCounts.fullscreenExits}</span>}
                        <span>Mất tín hiệu: {securityCounts.presenceGapSeconds || 0}s</span>
                        <span>Thiết bị khác: {securityCounts.concurrentSessionCount || 0}</span>
                    </div>

                    <div className="quiz-nav-grid">
                        {questions.map((question, index) => (
                            <button
                                type="button"
                                key={question.id}
                                className={getQuestionTone(index, current, answers, flagged)}
                                onClick={() => setCurrent(index)}
                                aria-label={`Câu ${index + 1}`}
                            >
                                {index + 1}
                                {flagged[index] && <Flag size={10} fill="currentColor" />}
                            </button>
                        ))}
                    </div>

                    <div className="quiz-legend">
                        <span><i className="is-current" />Đang làm</span>
                        <span><i className="is-answered" />Đã trả lời</span>
                        <span><i className="is-flagged" />Cắm cờ</span>
                    </div>
                </aside>
            </div>

            <nav className="quiz-mobile-nav">
                <button type="button" onClick={() => setCurrent((value) => Math.max(0, value - 1))} disabled={current === 0}>
                    <ArrowLeft size={16} />
                </button>
                <span>{current + 1}/{questions.length}</span>
                {current < questions.length - 1 ? (
                    <button type="button" onClick={() => setCurrent((value) => Math.min(questions.length - 1, value + 1))}>
                        <ArrowRight size={16} />
                    </button>
                ) : (
                    <button type="button" className="is-submit" onClick={() => setShowConfirm(true)}>
                        <Send size={16} />
                    </button>
                )}
            </nav>

            {showConfirm && (
                <ConfirmSubmitModal
                    answered={answered}
                    total={questions.length}
                    flaggedCount={flaggedCount}
                    submitting={submitting}
                    onCancel={() => setShowConfirm(false)}
                    onSubmit={() => handleSubmit('manual')}
                />
            )}
        </main>
    );
}
