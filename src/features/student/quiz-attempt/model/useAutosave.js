import { useCallback, useEffect, useRef, useState } from 'react';
import { saveAnswer } from '../api/attemptApi';
import useConnectivity from './useConnectivity';
import {
    confirmPendingAnswer,
    getPendingAnswers,
    queuePendingAnswer,
} from '../lib/attemptStorage';

// Autosave đáp án (debounce 450ms/câu) + trạng thái lưu + online/offline —
// logic move nguyên văn từ QuizPlayPage (ARCH-023). saveTimeoutRef do trang own
// (bootstrap cleanup và handleSubmit cùng clear); onAutoSubmitted là callback
// của trang, giữ đúng thứ tự gốc: đánh dấu submitted → thoát fullscreen → điều hướng.
export default function useAutosave({
    attemptId,
    questions,
    submittedRef,
    saveTimeoutRef,
    onAutoSubmitted,
    onSessionConflict,
    syncServerClock,
}) {
    const [saveState, setSaveState] = useState('idle');
    const [saveMessage, setSaveMessage] = useState('');
    const [lastSavedAt, setLastSavedAt] = useState(null);

    const flushPendingRef = useRef(() => {});
    const online = useConnectivity({
        onOnline: () => {
            setSaveState('idle');
            setSaveMessage('');
            flushPendingRef.current();
        },
        onOffline: () => {
            setSaveState('offline');
            setSaveMessage('Mất kết nối. Đáp án vẫn giữ trên màn hình, hệ thống sẽ lưu lại khi có mạng.');
        },
    });

    const persistQueuedAnswer = useCallback(async (queuedAnswer) => {
        if (!attemptId || !queuedAnswer) return;
        if (!navigator.onLine) {
            setSaveState('offline');
            setSaveMessage('Mất kết nối. Đáp án sẽ thử lưu lại khi có mạng.');
            return;
        }

        setSaveState('saving');
        setSaveMessage('');

        try {
            const result = await saveAnswer({
                attemptId,
                questionId: queuedAnswer.questionId,
                selectedOptionId: queuedAnswer.selectedOptionId,
                selectedOptionIds: queuedAnswer.selectedOptionIds,
                textAnswer: queuedAnswer.textAnswer,
                isFlagged: queuedAnswer.isFlagged,
            });
            confirmPendingAnswer(attemptId, queuedAnswer);
            syncServerClock?.(result.serverNow);
            setLastSavedAt(new Date());
            setSaveState('saved');
            if (result.deviceWarning) {
                setSaveMessage('Phát hiện phiên thi từng được mở từ thiết bị khác; sự kiện đã được ghi nhận.');
            }
        } catch (err) {
            const autoSubmitResult = err.code === 'ATTEMPT_AUTO_SUBMITTED'
                ? err.data?.result
                : null;
            if (autoSubmitResult?.attemptId) {
                await onAutoSubmitted(autoSubmitResult);
                return;
            }
            if (err.code === 'ATTEMPT_ACTIVE_ELSEWHERE' || err.code === 'ATTEMPT_INVALIDATED') {
                onSessionConflict?.(err);
                return;
            }
            setSaveState('error');
            setSaveMessage(err.message || 'Không thể lưu đáp án. Kiểm tra kết nối rồi thử lại.');
        }
    }, [attemptId, onAutoSubmitted, onSessionConflict, syncServerClock]);

    const scheduleSave = useCallback((questionIndex, answerValue, isFlagged) => {
        const question = questions[questionIndex];
        if (!attemptId || !question) return;
        if (saveTimeoutRef.current[questionIndex]) {
            clearTimeout(saveTimeoutRef.current[questionIndex]);
        }

        const answerPayload = question.questionType === 'multiple_choice'
            ? { selectedOptionIds: Array.isArray(answerValue) ? answerValue : [] }
            : question.questionType === 'fill_blank'
                ? { textAnswer: String(answerValue || '') }
                : { selectedOptionId: answerValue || null };
        const queuedAnswer = queuePendingAnswer(attemptId, {
            questionId: question.id,
            ...answerPayload,
            isFlagged: !!isFlagged,
        });
        setSaveState(navigator.onLine ? 'saving' : 'offline');
        saveTimeoutRef.current[questionIndex] = setTimeout(() => {
            persistQueuedAnswer(queuedAnswer);
        }, 450);
    }, [attemptId, persistQueuedAnswer, questions, saveTimeoutRef]);

    const flushPendingSaves = useCallback(async () => {
        if (!online || !attemptId || submittedRef.current) return;
        const pendingAnswers = Object.values(getPendingAnswers(attemptId))
            .sort((left, right) => left.updatedAt - right.updatedAt);
        for (const pendingAnswer of pendingAnswers) {
            if (!navigator.onLine || submittedRef.current) break;
            await persistQueuedAnswer(pendingAnswer);
        }
    }, [attemptId, online, persistQueuedAnswer, submittedRef]);

    useEffect(() => {
        flushPendingRef.current = flushPendingSaves;
    }, [flushPendingSaves]);

    useEffect(() => {
        if (online) flushPendingSaves();
    }, [flushPendingSaves, online]);

    // Bootstrap gọi sau khi khôi phục đáp án đã lưu (giữ hành vi setSaveState/lastSavedAt gốc).
    const markRestored = useCallback((hasSavedAnswers) => {
        setSaveState(hasSavedAnswers ? 'saved' : 'idle');
        setLastSavedAt(hasSavedAnswers ? new Date() : null);
    }, []);

    // handleSubmit của trang dùng khi nộp bài thất bại.
    const setSaveFailure = useCallback((message) => {
        setSaveState('error');
        setSaveMessage(message);
    }, []);

    return {
        online,
        saveState,
        saveMessage,
        lastSavedAt,
        scheduleSave,
        markRestored,
        setSaveFailure,
    };
}
