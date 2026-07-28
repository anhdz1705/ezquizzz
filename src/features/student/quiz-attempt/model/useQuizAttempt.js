import { useCallback, useEffect, useRef, useState } from 'react';
import { startQuiz } from '../api/attemptApi';
import { getPendingAnswers } from '../lib/attemptStorage';

// Bootstrap attempt + state lõi của phiên làm bài — logic move nguyên văn từ
// QuizPlayPage (ARCH-023). Hook này OWN submittedRef + timeLeftRef; các hook
// khác nhận qua tham số (quy ước: mỗi ref đúng 1 chủ).
export default function useQuizAttempt({ id, saveTimeoutRef, onRestored }) {
    const timeLeftRef = useRef(0);
    const clockOffsetRef = useRef(0);
    const submittedRef = useRef(false);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [attemptId, setAttemptId] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [duration, setDuration] = useState(30);
    const [deadlineAt, setDeadlineAt] = useState(null);
    const [answers, setAnswers] = useState({});
    const [flagged, setFlagged] = useState({});
    const [securitySettings, setSecuritySettings] = useState({
        antiCheatEnabled: false,
        maxTabSwitches: 5,
        fullscreenMode: false,
        violationAction: 'warn',
    });
    const [deviceWarning, setDeviceWarning] = useState(false);

    const onRestoredRef = useRef(onRestored);

    useEffect(() => {
        onRestoredRef.current = onRestored;
    });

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
                const pendingAnswers = getPendingAnswers(res.attemptId);
                Object.values(pendingAnswers).forEach((pending) => {
                    const index = loadedQuestions.findIndex(
                        (question) => Number(question.id) === Number(pending.questionId)
                    );
                    if (index < 0) return;
                    if (pending.selectedOptionId) restoredAnswers[index] = pending.selectedOptionId;
                    else delete restoredAnswers[index];
                    if (pending.isFlagged) restoredFlags[index] = true;
                    else delete restoredFlags[index];
                });

                const quizDuration = Number(res.duration || 30);
                const remainingSeconds = Number.isFinite(Number(res.remainingSeconds))
                    ? Math.max(Number(res.remainingSeconds), 0)
                    : quizDuration * 60;
                const security = res.security || {};
                const serverNowMs = new Date(res.serverNow || Date.now()).getTime();
                clockOffsetRef.current = Number.isFinite(serverNowMs)
                    ? serverNowMs - Date.now()
                    : 0;
                const deadlineMs = new Date(res.deadlineAt || '').getTime();
                const resolvedDeadline = Number.isFinite(deadlineMs)
                    ? deadlineMs
                    : Date.now() + clockOffsetRef.current + (remainingSeconds * 1000);

                setAttemptId(res.attemptId);
                setQuestions(loadedQuestions);
                setDuration(quizDuration);
                setDeadlineAt(resolvedDeadline);
                timeLeftRef.current = remainingSeconds;
                setAnswers(restoredAnswers);
                setFlagged(restoredFlags);
                onRestoredRef.current?.(
                    Boolean(res.savedAnswers?.length || Object.keys(pendingAnswers).length)
                );
                setDeviceWarning(!!res.deviceWarning);
                setSecuritySettings({
                    antiCheatEnabled: !!security.antiCheatEnabled,
                    maxTabSwitches: Number(security.maxTabSwitches || 5),
                    fullscreenMode: !!security.fullscreenMode,
                    violationAction: security.violationAction || 'warn',
                });
            })
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));

        return () => {
            Object.values(pendingSaves).forEach(clearTimeout);
        };
    }, [id, saveTimeoutRef]);

    const syncServerClock = useCallback((serverNow) => {
        const serverNowMs = new Date(serverNow || '').getTime();
        if (Number.isFinite(serverNowMs)) {
            clockOffsetRef.current = serverNowMs - Date.now();
        }
    }, []);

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

    return {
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
    };
}
