import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Clock3,
    Cloud,
    CloudOff,
    Flag,
    Loader2,
    Maximize2,
    Send,
    ShieldAlert,
    ShieldCheck,
    WifiOff,
} from 'lucide-react';
import { logQuizSecurityEvent, saveAnswer, startQuiz, submitQuiz } from '../../services/studentDashboardService';
import './StudentQuizExperience.css';

function formatClock(totalSeconds = 0) {
    const safeSeconds = Math.max(0, Number(totalSeconds) || 0);
    const minutes = Math.floor(safeSeconds / 60);
    const seconds = safeSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function getQuestionTone(index, current, answers, flagged) {
    if (index === current) return 'is-current';
    if (flagged[index]) return 'is-flagged';
    if (answers[index] !== undefined) return 'is-answered';
    return '';
}

const securityLevelLabel = {
    none: 'Không có',
    low: 'Thấp',
    medium: 'Trung bình',
    high: 'Cao',
};

function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;
}

function requestFullscreen(element) {
    const request =
        element.requestFullscreen ||
        element.webkitRequestFullscreen ||
        element.msRequestFullscreen;

    if (!request) {
        return Promise.reject(new Error('Trình duyệt không hỗ trợ chế độ toàn màn hình.'));
    }

    return request.call(element);
}

function exitFullscreen() {
    const exit =
        document.exitFullscreen ||
        document.webkitExitFullscreen ||
        document.msExitFullscreen;

    if (!getFullscreenElement() || !exit) return Promise.resolve();
    return exit.call(document);
}

export default function QuizPlayPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const quizRootRef = useRef(null);
    const saveTimeoutRef = useRef({});
    const securityThrottleRef = useRef({});
    const fullscreenEverActiveRef = useRef(false);
    const timeLeftRef = useRef(0);
    const submittedRef = useRef(false);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [attemptId, setAttemptId] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [duration, setDuration] = useState(30);
    const [timeLeft, setTimeLeft] = useState(0);
    const [current, setCurrent] = useState(0);
    const [answers, setAnswers] = useState({});
    const [flagged, setFlagged] = useState({});
    const [showConfirm, setShowConfirm] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [timeUp, setTimeUp] = useState(false);
    const [saveState, setSaveState] = useState('idle');
    const [saveMessage, setSaveMessage] = useState('');
    const [lastSavedAt, setLastSavedAt] = useState(null);
    const [online, setOnline] = useState(() => navigator.onLine);
    const [securitySettings, setSecuritySettings] = useState({
        antiCheatEnabled: false,
        maxTabSwitches: 5,
        fullscreenMode: false,
    });
    const [securityCounts, setSecurityCounts] = useState({
        tabSwitches: 0,
        copyCount: 0,
        rightClicks: 0,
        fullscreenExits: 0,
    });
    const [securityNotice, setSecurityNotice] = useState('');
    const [securityLevel, setSecurityLevel] = useState('none');
    const [fullscreenActive, setFullscreenActive] = useState(false);
    const [fullscreenError, setFullscreenError] = useState('');

    useEffect(() => {
        const pendingSaves = saveTimeoutRef.current;
        setLoading(true);
        startQuiz(id)
            .then((res) => {
                const loadedQuestions = res.questions || [];
                const restoredAnswers = {};
                const restoredFlags = {};

                if (res.savedAnswers?.length > 0) {
                    loadedQuestions.forEach((question, index) => {
                        const saved = res.savedAnswers.find((item) => item.questionId === question.id);
                        if (!saved) return;
                        if (saved.selectedOptionId) restoredAnswers[index] = saved.selectedOptionId;
                        if (saved.isFlagged) restoredFlags[index] = true;
                    });
                }

                const quizDuration = Number(res.duration || 30);
                const remainingSeconds = Number.isFinite(Number(res.remainingSeconds))
                    ? Math.max(Number(res.remainingSeconds), 0)
                    : quizDuration * 60;
                const security = res.security || {};

                setAttemptId(res.attemptId);
                setQuestions(loadedQuestions);
                setDuration(quizDuration);
                setTimeLeft(remainingSeconds);
                setAnswers(restoredAnswers);
                setFlagged(restoredFlags);
                setSaveState(res.savedAnswers?.length ? 'saved' : 'idle');
                setLastSavedAt(res.savedAnswers?.length ? new Date() : null);
                setSecuritySettings({
                    antiCheatEnabled: !!security.antiCheatEnabled,
                    maxTabSwitches: Number(security.maxTabSwitches || 5),
                    fullscreenMode: !!security.fullscreenMode,
                });
                setSecurityLevel('none');
            })
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));

        return () => {
            Object.values(pendingSaves).forEach(clearTimeout);
        };
    }, [id]);

    useEffect(() => {
        const handleOnline = () => {
            setOnline(true);
            setSaveState('idle');
            setSaveMessage('');
        };
        const handleOffline = () => {
            setOnline(false);
            setSaveState('offline');
            setSaveMessage('Mất kết nối. Đáp án vẫn giữ trên màn hình, hệ thống sẽ lưu lại khi có mạng.');
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    useEffect(() => {
        timeLeftRef.current = timeLeft;
    }, [timeLeft]);

    useEffect(() => {
        const warnBeforeLeave = (event) => {
            if (submittedRef.current || !attemptId) return;
            event.preventDefault();
            event.returnValue = 'Bài làm đang diễn ra. Bạn có chắc muốn rời khỏi trang?';
        };

        const warnAppNavigation = (event) => {
            if (submittedRef.current || !attemptId) return;
            const link = event.target.closest?.('a[href]');
            if (!link) return;
            const href = link.getAttribute('href') || '';
            if (!href || href.startsWith('#')) return;
            const allowLeave = window.confirm('Bài làm đang diễn ra. Rời trang lúc này có thể làm gián đoạn phiên thi. Bạn vẫn muốn rời đi?');
            if (!allowLeave) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            submittedRef.current = true;
        };

        window.addEventListener('beforeunload', warnBeforeLeave);
        document.addEventListener('click', warnAppNavigation, true);
        return () => {
            window.removeEventListener('beforeunload', warnBeforeLeave);
            document.removeEventListener('click', warnAppNavigation, true);
        };
    }, [attemptId]);

    const recordSecurityEvent = useCallback((eventType, message, metadata = {}) => {
        if (!attemptId || submittedRef.current) return;

        const now = Date.now();
        if (now - (securityThrottleRef.current[eventType] || 0) < 2000) return;
        securityThrottleRef.current[eventType] = now;

        setSecurityNotice(message);
        setSecurityCounts((currentCounts) => {
            const nextCounts = { ...currentCounts };
            if (eventType === 'tab_switch') nextCounts.tabSwitches += 1;
            if (eventType === 'copy' || eventType === 'paste' || eventType === 'blocked_shortcut') nextCounts.copyCount += 1;
            if (eventType === 'right_click') nextCounts.rightClicks += 1;
            if (eventType === 'fullscreen_exit') nextCounts.fullscreenExits += 1;

            if (eventType === 'tab_switch' && nextCounts.tabSwitches >= securitySettings.maxTabSwitches) {
                setSecurityNotice(`Bạn đã rời tab ${nextCounts.tabSwitches}/${securitySettings.maxTabSwitches} lần. Phiên thi sẽ được đánh dấu rủi ro cao.`);
            }

            return nextCounts;
        });

        if (!securitySettings.antiCheatEnabled && !securitySettings.fullscreenMode) return;

        logQuizSecurityEvent({
            attemptId,
            quizId: id,
            eventType,
            metadata: {
                ...metadata,
                path: window.location.pathname,
                timeLeft: timeLeftRef.current,
            },
        })
            .then((result) => {
                if (result?.securitySummary) {
                    setSecurityCounts({
                        tabSwitches: result.securitySummary.tabSwitchCount,
                        copyCount: result.securitySummary.copyCount,
                        rightClicks: result.securitySummary.rightClickCount,
                        fullscreenExits: result.securitySummary.fullscreenExits,
                    });
                    setSecurityLevel(result.securitySummary.violationLevel || 'none');
                    if (result.securitySummary.warningMessage) {
                        setSecurityNotice(result.securitySummary.warningMessage);
                    }
                } else if (result?.counts) {
                    setSecurityCounts(result.counts);
                }
            })
            .catch(() => {});
    }, [attemptId, id, securitySettings.antiCheatEnabled, securitySettings.fullscreenMode, securitySettings.maxTabSwitches]);

    useEffect(() => {
        if (!attemptId || loading) return;

        const blockCopy = (event) => {
            event.preventDefault();
            recordSecurityEvent('copy', 'Tính năng sao chép đã bị chặn trong lúc làm bài.', { source: event.type });
        };
        const blockPaste = (event) => {
            event.preventDefault();
            recordSecurityEvent('paste', 'Tính năng dán nội dung đã bị chặn trong lúc làm bài.', { source: event.type });
        };
        const blockContextMenu = (event) => {
            event.preventDefault();
            recordSecurityEvent('right_click', 'Chuột phải đã bị chặn trong lúc làm bài.', { source: 'contextmenu' });
        };
        const blockShortcut = (event) => {
            const key = event.key?.toLowerCase();
            if (!(event.ctrlKey || event.metaKey) || !['a', 'c', 'p', 's', 'u', 'v', 'x'].includes(key)) return;
            event.preventDefault();
            event.stopPropagation();
            recordSecurityEvent('blocked_shortcut', 'Phím tắt trình duyệt đã bị chặn trong lúc làm bài.', { key });
        };
        const handleVisibilityChange = () => {
            if (!document.hidden) return;
            recordSecurityEvent('tab_switch', 'Hệ thống ghi nhận bạn vừa rời khỏi tab làm bài.', { hidden: true });
        };
        const handleWindowBlur = () => {
            if (document.hidden) return;
            recordSecurityEvent('window_blur', 'Hệ thống ghi nhận cửa sổ bài thi vừa mất tập trung.', { source: 'window_blur' });
        };

        document.addEventListener('copy', blockCopy);
        document.addEventListener('cut', blockCopy);
        document.addEventListener('paste', blockPaste);
        document.addEventListener('contextmenu', blockContextMenu);
        document.addEventListener('keydown', blockShortcut, true);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('blur', handleWindowBlur);

        return () => {
            document.removeEventListener('copy', blockCopy);
            document.removeEventListener('cut', blockCopy);
            document.removeEventListener('paste', blockPaste);
            document.removeEventListener('contextmenu', blockContextMenu);
            document.removeEventListener('keydown', blockShortcut, true);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('blur', handleWindowBlur);
        };
    }, [attemptId, loading, recordSecurityEvent]);

    useEffect(() => {
        const syncFullscreen = () => {
            const active = !!getFullscreenElement();
            setFullscreenActive(active);
            if (active) {
                fullscreenEverActiveRef.current = true;
                setFullscreenError('');
                return;
            }

            if (securitySettings.fullscreenMode && attemptId && fullscreenEverActiveRef.current && !submittedRef.current) {
                recordSecurityEvent('fullscreen_exit', 'Bạn vừa thoát chế độ toàn màn hình. Vui lòng bật lại để tiếp tục.', {});
            }
        };

        document.addEventListener('fullscreenchange', syncFullscreen);
        document.addEventListener('webkitfullscreenchange', syncFullscreen);
        document.addEventListener('MSFullscreenChange', syncFullscreen);
        syncFullscreen();

        return () => {
            document.removeEventListener('fullscreenchange', syncFullscreen);
            document.removeEventListener('webkitfullscreenchange', syncFullscreen);
            document.removeEventListener('MSFullscreenChange', syncFullscreen);
        };
    }, [attemptId, recordSecurityEvent, securitySettings.fullscreenMode]);

    const enterFullscreen = useCallback(async () => {
        setFullscreenError('');
        try {
            await requestFullscreen(quizRootRef.current || document.documentElement);
            fullscreenEverActiveRef.current = true;
            setFullscreenActive(true);
        } catch (error) {
            setFullscreenError(error.message || 'Không thể bật chế độ toàn màn hình. Vui lòng thử lại.');
        }
    }, []);

    const answered = Object.keys(answers).length;
    const flaggedCount = Object.values(flagged).filter(Boolean).length;
    const progress = questions.length ? Math.round((answered / questions.length) * 100) : 0;
    const currentQuestion = questions[current];
    const isWarningTime = timeLeft <= 60;
    const isCriticalTime = timeLeft <= 20;
    const isFullscreenGateActive = securitySettings.fullscreenMode && !fullscreenActive && !submitting && !timeUp;
    const totalSecurityEvents = securityCounts.tabSwitches + securityCounts.copyCount + securityCounts.rightClicks + securityCounts.fullscreenExits;
    const securityTone = securityLevel === 'high' || securityCounts.tabSwitches >= securitySettings.maxTabSwitches || totalSecurityEvents >= 8
        ? 'is-error'
        : (securityLevel === 'medium' || totalSecurityEvents > 0) ? 'is-warning' : '';

    const saveNow = useCallback(async (questionIndex, optionId, isFlagged) => {
        if (!attemptId || !questions[questionIndex]) return;

        if (!navigator.onLine) {
            setSaveState('offline');
            setSaveMessage('Mất kết nối. Đáp án sẽ thử lưu lại khi có mạng.');
            return;
        }

        setSaveState('saving');
        setSaveMessage('');

        try {
            await saveAnswer({
                attemptId,
                questionId: questions[questionIndex].id,
                selectedOptionId: optionId || null,
                isFlagged: !!isFlagged,
            });
            setLastSavedAt(new Date());
            setSaveState('saved');
        } catch (err) {
            const autoSubmitResult = err.code === 'ATTEMPT_AUTO_SUBMITTED'
                ? err.data?.result
                : null;
            if (autoSubmitResult?.attemptId) {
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
                return;
            }
            setSaveState('error');
            setSaveMessage(err.message || 'Không thể lưu đáp án. Kiểm tra kết nối rồi thử lại.');
        }
    }, [attemptId, id, navigate, questions]);

    const scheduleSave = useCallback((questionIndex, optionId, isFlagged) => {
        if (saveTimeoutRef.current[questionIndex]) {
            clearTimeout(saveTimeoutRef.current[questionIndex]);
        }

        setSaveState(navigator.onLine ? 'saving' : 'offline');
        saveTimeoutRef.current[questionIndex] = setTimeout(() => {
            saveNow(questionIndex, optionId, isFlagged);
        }, 450);
    }, [saveNow]);

    useEffect(() => {
        if (!online || !attemptId || submittedRef.current) return;
        Object.entries({ ...answers, ...flagged }).forEach(([index]) => {
            const numericIndex = Number(index);
            scheduleSave(numericIndex, answers[numericIndex], flagged[numericIndex]);
        });
    }, [answers, attemptId, flagged, online, scheduleSave]);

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
            setSaveState('error');
            setSaveMessage(err.message || 'Lỗi khi nộp bài. Vui lòng thử lại.');
        }
    }, [answers, attemptId, id, navigate, questions, submitting]);

    useEffect(() => {
        if (loading || submitting || submittedRef.current) return;
        if (timeLeft <= 0 && questions.length > 0) {
            setTimeUp(true);
            handleSubmit('timeup');
            return;
        }

        const interval = setInterval(() => {
            setTimeLeft((previous) => Math.max(previous - 1, 0));
        }, 1000);

        return () => clearInterval(interval);
    }, [handleSubmit, loading, questions.length, submitting, timeLeft]);

    const saveStatus = useMemo(() => {
        if (!online || saveState === 'offline') return { icon: CloudOff, label: 'Offline', tone: 'is-offline' };
        if (saveState === 'saving') return { icon: Loader2, label: 'Đang lưu...', tone: 'is-saving' };
        if (saveState === 'saved') return { icon: Cloud, label: lastSavedAt ? `Đã lưu ${lastSavedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : 'Đã lưu', tone: 'is-saved' };
        if (saveState === 'error') return { icon: AlertTriangle, label: 'Lưu lỗi', tone: 'is-error' };
        return { icon: ShieldCheck, label: 'Sẵn sàng', tone: '' };
    }, [lastSavedAt, online, saveState]);

    if (loading) {
        return (
            <main className="quiz-shell quiz-shell--center">
                <div className="quiz-state-card">
                    <Loader2 className="quiz-spin" size={34} />
                    <h2>Đang chuẩn bị bài làm</h2>
                    <p>Hệ thống đang tải câu hỏi và khôi phục đáp án đã lưu.</p>
                </div>
            </main>
        );
    }

    if (error || questions.length === 0) {
        return (
            <main className="quiz-shell quiz-shell--center">
                <div className="quiz-state-card">
                    <AlertTriangle size={34} />
                    <h2>Không thể mở bài thi</h2>
                    <p>{error || 'Bài thi chưa có câu hỏi nào.'}</p>
                    <Link to="/dashboard" className="quiz-primary-link">Quay lại dashboard</Link>
                </div>
            </main>
        );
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
                <div className="quiz-modal-backdrop quiz-fullscreen-gate">
                    <div className="quiz-confirm-modal">
                        <div className="quiz-confirm-icon">
                            <Maximize2 size={24} />
                        </div>
                        <h2>Yêu cầu toàn màn hình</h2>
                        <p>Bài thi này yêu cầu chế độ toàn màn hình. Nếu thoát fullscreen trong lúc làm bài, hệ thống sẽ ghi nhận vào nhật ký phiên thi.</p>
                        {fullscreenError && (
                            <div className="quiz-confirm-warning">
                                <AlertTriangle size={16} />
                                {fullscreenError}
                            </div>
                        )}
                        <div className="quiz-confirm-actions">
                            <button type="button" className="is-submit" onClick={enterFullscreen}>
                                <Maximize2 size={16} />
                                Vào toàn màn hình
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="quiz-layout">
                <section className="quiz-main-card">
                    <header className="quiz-topbar">
                        <div>
                            <span>Câu {current + 1} / {questions.length} • {duration} phút</span>
                            <strong>{progress}% hoàn thành</strong>
                        </div>
                        <div className={`quiz-timer ${isWarningTime ? 'is-warning' : ''} ${isCriticalTime ? 'is-critical' : ''}`}>
                            <Clock3 size={18} />
                            {formatClock(timeLeft)}
                        </div>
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
                <div className="quiz-modal-backdrop">
                    <div className="quiz-confirm-modal">
                        <div className="quiz-confirm-icon">
                            <Send size={24} />
                        </div>
                        <h2>Xác nhận nộp bài?</h2>
                        <p>Bạn đã trả lời {answered}/{questions.length} câu. Sau khi nộp, bài làm sẽ được chấm điểm ngay.</p>
                        {answered < questions.length && (
                            <div className="quiz-confirm-warning">
                                <AlertTriangle size={16} />
                                Còn {questions.length - answered} câu chưa trả lời.
                            </div>
                        )}
                        {flaggedCount > 0 && (
                            <div className="quiz-confirm-warning is-flag">
                                <Flag size={16} fill="currentColor" />
                                Có {flaggedCount} câu đang cắm cờ để xem lại.
                            </div>
                        )}
                        <div className="quiz-confirm-actions">
                            <button type="button" onClick={() => setShowConfirm(false)}>Xem lại</button>
                            <button type="button" className="is-submit" onClick={() => handleSubmit('manual')} disabled={submitting}>
                                {submitting ? 'Đang nộp...' : 'Nộp bài'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}
