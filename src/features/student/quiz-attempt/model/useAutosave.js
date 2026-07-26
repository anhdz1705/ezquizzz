import { useCallback, useEffect, useState } from 'react';
import { saveAnswer } from '../api/attemptApi';
import useConnectivity from './useConnectivity';

// Autosave đáp án (debounce 450ms/câu) + trạng thái lưu + online/offline —
// logic move nguyên văn từ QuizPlayPage (ARCH-023). saveTimeoutRef do trang own
// (bootstrap cleanup và handleSubmit cùng clear); onAutoSubmitted là callback
// của trang, giữ đúng thứ tự gốc: đánh dấu submitted → thoát fullscreen → điều hướng.
export default function useAutosave({
    attemptId,
    questions,
    answers,
    flagged,
    submittedRef,
    saveTimeoutRef,
    onAutoSubmitted,
}) {
    const [saveState, setSaveState] = useState('idle');
    const [saveMessage, setSaveMessage] = useState('');
    const [lastSavedAt, setLastSavedAt] = useState(null);

    const online = useConnectivity({
        onOnline: () => {
            setSaveState('idle');
            setSaveMessage('');
        },
        onOffline: () => {
            setSaveState('offline');
            setSaveMessage('Mất kết nối. Đáp án vẫn giữ trên màn hình, hệ thống sẽ lưu lại khi có mạng.');
        },
    });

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
                await onAutoSubmitted(autoSubmitResult);
                return;
            }
            setSaveState('error');
            setSaveMessage(err.message || 'Không thể lưu đáp án. Kiểm tra kết nối rồi thử lại.');
        }
    }, [attemptId, onAutoSubmitted, questions]);

    const scheduleSave = useCallback((questionIndex, optionId, isFlagged) => {
        if (saveTimeoutRef.current[questionIndex]) {
            clearTimeout(saveTimeoutRef.current[questionIndex]);
        }

        setSaveState(navigator.onLine ? 'saving' : 'offline');
        saveTimeoutRef.current[questionIndex] = setTimeout(() => {
            saveNow(questionIndex, optionId, isFlagged);
        }, 450);
    }, [saveNow, saveTimeoutRef]);

    useEffect(() => {
        if (!online || !attemptId || submittedRef.current) return;
        Object.entries({ ...answers, ...flagged }).forEach(([index]) => {
            const numericIndex = Number(index);
            scheduleSave(numericIndex, answers[numericIndex], flagged[numericIndex]);
        });
    }, [answers, attemptId, flagged, online, scheduleSave, submittedRef]);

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
