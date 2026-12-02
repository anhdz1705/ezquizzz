import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    CircleHelp,
    Cloud,
    CloudOff,
    LayoutGrid,
    Loader2,
    ShieldAlert,
    ShieldCheck,
    WifiOff,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { submitQuiz } from '@/features/student/quiz-attempt/api/attemptApi';
import {
    useGuardedNavigate,
    usePageLeaveGuard,
} from '@/shared/lib/useGuardedNavigate';
import { exitFullscreen } from '@/features/student/quiz-attempt/lib/fullscreen';
import useQuizAttempt from '@/features/student/quiz-attempt/model/useQuizAttempt';
import useAutosave from '@/features/student/quiz-attempt/model/useAutosave';
import useQuizSecurity from '@/features/student/quiz-attempt/model/useQuizSecurity';
import useFullscreenGate from '@/features/student/quiz-attempt/model/useFullscreenGate';
import { QuizErrorCard, QuizLoadingCard } from '@/features/student/quiz-attempt/ui/QuizStateCard';
import ConfirmSubmitModal from '@/features/student/quiz-attempt/ui/ConfirmSubmitModal';
import FullscreenGateModal from '@/features/student/quiz-attempt/ui/FullscreenGateModal';
import QuizNavigationSheet, {
    QuizNavigationPanel,
} from '@/features/student/quiz-attempt/ui/QuizNavigationSheet';
import QuizTimer from '@/features/student/quiz-attempt/ui/QuizTimer';
import SubmitQuizButton from '@/features/student/quiz-attempt/ui/SubmitQuizButton';
import MathRenderer from '@/shared/ui/MathRenderer';
import './StudentQuizExperience.css';

const QUIZ_TOAST_OPTIONS = {
    autoClose: 10000,
    closeOnClick: false,
    draggable: false,
    pauseOnHover: true,
    pauseOnFocusLoss: true,
    position: 'top-right',
};

// Trang làm bài = composition của 5 hook quiz-attempt (ARCH-023).
// Page giữ: timer + handleSubmit (xương sống), điều hướng câu hỏi, JSX chính.
export default function QuizPlayPage() {
    const { id } = useParams();
    const navigate = useGuardedNavigate();
    const quizRootRef = useRef(null);
    const questionHeadingRef = useRef(null);
    const questionBodyRef = useRef(null);
    const previousQuestionRef = useRef(null);
    const saveTimeoutRef = useRef({});
    // Autosave khởi tạo sau useQuizAttempt (cần attemptId) nhưng bootstrap cần
    // markRestored của autosave — nối qua ref, đến lúc startQuiz resolve thì đã gán.
    const markRestoredRef = useRef(() => {});

    const [current, setCurrent] = useState(0);
    const [showConfirm, setShowConfirm] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [timeUp, setTimeUp] = useState(false);
    const [enforcementError, setEnforcementError] = useState('');
    const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

    const {
        loading,
        error,
        attemptId,
        examSetCode,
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
        navigate(`/quiz/${id}/result/${autoSubmitResult.attemptId}`, {
            state: {
                attemptId: autoSubmitResult.attemptId,
                score: autoSubmitResult.score,
                correctAnswers: autoSubmitResult.correctAnswers,
                totalQuestions: autoSubmitResult.totalQuestions,
                timeTakenSeconds: autoSubmitResult.timeTakenSeconds,
                result: autoSubmitResult.result,
                passingScore: autoSubmitResult.passingScore,
                canReviewAnswers: autoSubmitResult.canReviewAnswers,
                feedbackStatus: autoSubmitResult.feedbackStatus,
                feedbackMessage: autoSubmitResult.feedbackMessage,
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

    const {
        fullscreenActive,
        fullscreenSupported,
        fullscreenError,
        enterFullscreen,
    } = useFullscreenGate({
        attemptId,
        securitySettings,
        submittedRef,
        quizRootRef,
        recordSecurityEvent,
    });

    const answered = Object.values(answers).filter((answer) => (
        Array.isArray(answer) ? answer.length > 0 : String(answer ?? '').trim() !== ''
    )).length;
    const flaggedCount = Object.values(flagged).filter(Boolean).length;
    const currentQuestion = questions[current];
    const isFullscreenGateActive = securitySettings.fullscreenMode
        && fullscreenSupported
        && !fullscreenActive
        && !submitting
        && !timeUp;
    const totalSecurityEvents = securityCounts.tabSwitches
        + securityCounts.copyCount
        + securityCounts.rightClicks
        + securityCounts.fullscreenExits
        + securityCounts.concurrentSessionCount
        + (securityCounts.presenceGapSeconds > 0 ? 1 : 0);
    const securityTone = securityLevel === 'high' || securityCounts.tabSwitches >= securitySettings.maxTabSwitches || totalSecurityEvents >= 8
        ? 'is-error'
        : (securityLevel === 'medium' || totalSecurityEvents > 0) ? 'is-warning' : '';
    const monitoringEnabled = securitySettings.antiCheatEnabled || securitySettings.fullscreenMode;

    useEffect(() => {
        if (!securityNotice) return;
        const options = {
            ...QUIZ_TOAST_OPTIONS,
            toastId: `quiz-security-${securityNotice}`,
        };
        if (securityTone === 'is-error') toast.error(securityNotice, options);
        else toast.warning(securityNotice, options);
    }, [securityNotice, securityTone]);

    const shouldBlockLeave = useCallback(
        () => Boolean(attemptId) && !submittedRef.current,
        [attemptId, submittedRef]
    );
    usePageLeaveGuard({
        shouldBlock: shouldBlockLeave,
        message: 'Bài làm đang diễn ra. Rời trang lúc này có thể làm gián đoạn phiên thi. Bạn vẫn muốn rời đi?',
    });

    const goToQuestion = useCallback((index) => {
        setCurrent(Math.max(0, Math.min(questions.length - 1, index)));
        setMobileSheetOpen(false);
    }, [questions.length]);

    useEffect(() => {
        if (!currentQuestion) return;
        if (questionBodyRef.current) {
            questionBodyRef.current.scrollTop = 0;
        }
        if (previousQuestionRef.current !== null && previousQuestionRef.current !== current) {
            questionHeadingRef.current?.focus({ preventScroll: true });
        }
        previousQuestionRef.current = current;
    }, [current, currentQuestion]);

    useEffect(() => {
        const handleQuestionKeyboard = (event) => {
            if (showConfirm || submitting || mobileSheetOpen) return;
            if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                goToQuestion(current - 1);
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                goToQuestion(current + 1);
            }
        };

        window.addEventListener('keydown', handleQuestionKeyboard);
        return () => window.removeEventListener('keydown', handleQuestionKeyboard);
    }, [current, goToQuestion, mobileSheetOpen, showConfirm, submitting]);

    const handleSelect = (optionId) => {
        const currentValue = answers[current];
        const nextValue = currentQuestion.questionType === 'multiple_choice'
            ? (() => {
                const selected = new Set(Array.isArray(currentValue) ? currentValue : []);
                if (selected.has(optionId)) selected.delete(optionId);
                else selected.add(optionId);
                return [...selected];
            })()
            : optionId;
        setAnswers((previous) => ({ ...previous, [current]: nextValue }));
        scheduleSave(current, nextValue, flagged[current]);
    };

    const handleTextAnswer = (value) => {
        setAnswers((previous) => ({ ...previous, [current]: value }));
        scheduleSave(current, value, flagged[current]);
    };

    const toggleFlag = () => {
        const nextFlag = !flagged[current];
        setFlagged((previous) => ({ ...previous, [current]: nextFlag }));
        scheduleSave(current, answers[current], nextFlag);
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
                ...(question.questionType === 'multiple_choice'
                    ? { selectedOptionIds: answers[index] || [] }
                    : question.questionType === 'fill_blank'
                        ? { textAnswer: answers[index] || '' }
                        : { selectedOptionId: answers[index] || null }),
            }));

            const result = await submitQuiz(id, attemptId, answerPayload);
            await exitFullscreen().catch(() => {});

            navigate(`/quiz/${id}/result/${result.attemptId}`, {
                state: {
                    attemptId: result.attemptId,
                    score: result.score,
                    correctAnswers: result.correctAnswers,
                    totalQuestions: result.totalQuestions,
                    timeTakenSeconds: result.timeTakenSeconds,
                    result: result.result,
                    passingScore: result.passingScore,
                    canReviewAnswers: result.canReviewAnswers,
                    feedbackStatus: result.feedbackStatus,
                    feedbackMessage: result.feedbackMessage,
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

    const handleTimeMilestone = useCallback((remainingSeconds) => {
        const message = remainingSeconds === 60
            ? 'Chỉ còn 1 phút. Hãy kiểm tra các câu chưa trả lời và chuẩn bị nộp bài.'
            : 'Còn 5 phút làm bài. Hãy rà soát tiến độ và các câu còn phân vân.';
        toast.warning(message, {
            ...QUIZ_TOAST_OPTIONS,
            toastId: `quiz-time-${remainingSeconds}`,
        });
    }, []);

    const saveStatus = useMemo(() => {
        if (!online || saveState === 'offline') return { icon: CloudOff, label: 'Mất kết nối', tone: 'is-offline' };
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
                        <div className="quiz-progress-context">
                            <span>Câu {current + 1} / {questions.length} • {duration} phút</span>
                            {examSetCode && (
                                <span className="quiz-exam-set-pill" title="Mã đề thi được cấp phát cho lượt thi này">
                                    Mã đề: {examSetCode}
                                </span>
                            )}
                        </div>
                        <div className={`quiz-save-status-text ${saveStatus.tone}`} role="status" aria-live="polite">
                            <SaveIcon size={13} className={saveState === 'saving' ? 'quiz-spin' : ''} />
                            {saveStatus.label}
                        </div>
                    </header>

                    {securitySettings.fullscreenMode && !fullscreenSupported && (
                        <div className="quiz-inline-alert is-security" role="status">
                            <ShieldAlert size={16} />
                            Thiết bị này không hỗ trợ chế độ toàn màn hình. Phiên thi vẫn tiếp tục với giám sát rời tab, sao chép và kiểm tra kết nối; nên dùng máy tính để có chế độ bảo vệ đầy đủ.
                        </div>
                    )}

                    {saveMessage && (
                        <div
                            className={`quiz-inline-alert ${saveState === 'error' ? 'is-error' : ''}`}
                            role={saveState === 'error' ? 'alert' : 'status'}
                            aria-live="polite"
                        >
                            {online ? <AlertTriangle size={16} /> : <WifiOff size={16} />}
                            {saveMessage}
                        </div>
                    )}

                    <article className="quiz-question-card">
                        <div className="quiz-question-body" ref={questionBodyRef}>
                            <div className="quiz-question-head">
                                <div>
                                    <span>Câu hỏi {current + 1}</span>
                                    <h1 ref={questionHeadingRef} tabIndex="-1"><MathRenderer content={currentQuestion.content} /></h1>
                                </div>
                                <button
                                    type="button"
                                    onClick={toggleFlag}
                                    className={`quiz-flag-btn ${flagged[current] ? 'is-active' : ''}`}
                                    aria-pressed={Boolean(flagged[current])}
                                >
                                    <CircleHelp size={17} strokeWidth={flagged[current] ? 2.5 : 2} />
                                    {flagged[current] ? 'Bỏ phân vân' : 'Phân vân'}
                                </button>
                            </div>

                            {currentQuestion.questionType === 'fill_blank' ? (
                                <div className="quiz-fill-answer">
                                    <label htmlFor="fill-answer">Câu trả lời của bạn</label>
                                    <input
                                        id="fill-answer"
                                        value={answers[current] || ''}
                                        onChange={(event) => handleTextAnswer(event.target.value)}
                                        placeholder="Nhập đáp án..."
                                        autoComplete="off"
                                    />
                                </div>
                            ) : <div className="quiz-options">
                                {(currentQuestion.options || []).map((option, optionIndex) => {
                                    const selected = currentQuestion.questionType === 'multiple_choice'
                                        ? (answers[current] || []).includes(option.id)
                                        : answers[current] === option.id;
                                    return (
                                        <button
                                            type="button"
                                            key={option.id}
                                            onClick={() => handleSelect(option.id)}
                                            className={selected ? 'is-selected' : ''}
                                            aria-pressed={selected}
                                        >
                                            <span>{String.fromCharCode(65 + optionIndex)}</span>
                                            <strong><MathRenderer content={option.option_text} inline /></strong>
                                            {selected && <CheckCircle2 size={18} />}
                                        </button>
                                    );
                                })}
                            </div>}
                        </div>

                        <footer className="quiz-actions">
                            <button type="button" onClick={() => goToQuestion(current - 1)} disabled={current === 0}>
                                <ArrowLeft size={16} />
                                Trước
                            </button>
                            {current < questions.length - 1 && (
                                <button type="button" className="is-primary" onClick={() => goToQuestion(current + 1)}>
                                    Tiếp theo
                                    <ArrowRight size={16} />
                                </button>
                            )}
                        </footer>
                    </article>
                </section>

                <aside className="quiz-side-card">
                    <div className="quiz-side-timer">
                        <span>Thời gian còn lại</span>
                        <QuizTimer
                            deadlineAt={deadlineAt}
                            clockOffsetRef={clockOffsetRef}
                            timeLeftRef={timeLeftRef}
                            onExpire={handleTimerExpire}
                            onMilestone={handleTimeMilestone}
                        />
                    </div>
                    <QuizNavigationPanel
                        current={current}
                        questions={questions}
                        answers={answers}
                        flagged={flagged}
                        answered={answered}
                        flaggedCount={flaggedCount}
                        monitoringEnabled={monitoringEnabled}
                        submitting={submitting}
                        onSelectQuestion={goToQuestion}
                        onToggleFlag={toggleFlag}
                        onSubmit={() => setShowConfirm(true)}
                    />
                </aside>
            </div>

            <nav className="quiz-mobile-nav" aria-label="Điều hướng nhanh bài thi">
                <button type="button" onClick={() => goToQuestion(current - 1)} disabled={current === 0} aria-label="Câu trước">
                    <ArrowLeft size={16} />
                </button>
                <button type="button" onClick={() => setMobileSheetOpen(true)} aria-label="Mở tổng quan câu hỏi và tiến độ">
                    <LayoutGrid size={16} />
                    <span>{current + 1}/{questions.length}</span>
                </button>
                <button
                    type="button"
                    className={flagged[current] ? 'is-flagged' : ''}
                    onClick={toggleFlag}
                    aria-label={flagged[current] ? 'Bỏ phân vân câu hiện tại' : 'Đánh dấu phân vân câu hiện tại'}
                    aria-pressed={Boolean(flagged[current])}
                >
                    <CircleHelp size={16} strokeWidth={flagged[current] ? 2.5 : 2} />
                </button>
                {current < questions.length - 1 ? (
                    <button type="button" onClick={() => goToQuestion(current + 1)} aria-label="Câu tiếp theo">
                        <ArrowRight size={16} />
                    </button>
                ) : (
                    <SubmitQuizButton
                        className="quiz-submit-button--mobile"
                        onClick={() => setShowConfirm(true)}
                    />
                )}
            </nav>

            <QuizNavigationSheet
                open={mobileSheetOpen}
                onClose={() => setMobileSheetOpen(false)}
                current={current}
                questions={questions}
                answers={answers}
                flagged={flagged}
                answered={answered}
                flaggedCount={flaggedCount}
                monitoringEnabled={monitoringEnabled}
                submitting={submitting}
                onSelectQuestion={goToQuestion}
                onToggleFlag={toggleFlag}
                onSubmit={() => setShowConfirm(true)}
            />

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
