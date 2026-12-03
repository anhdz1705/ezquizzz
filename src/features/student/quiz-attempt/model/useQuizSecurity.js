import { useCallback, useEffect, useRef, useState } from 'react';
import { logQuizSecurityEvent, sendQuizHeartbeat } from '../api/attemptApi';

// Chống gian lận: chặn copy/paste/chuột phải/phím tắt, ghi nhận rời tab +
// mất tập trung, throttle 2s/loại sự kiện — logic move nguyên văn từ
// QuizPlayPage (ARCH-023). submittedRef/timeLeftRef nhận từ useQuizAttempt.
export default function useQuizSecurity({
    attemptId,
    quizId,
    loading,
    securitySettings,
    submittedRef,
    timeLeftRef,
    syncServerClock,
    onEnforcement,
    deviceWarning,
}) {
    const securityThrottleRef = useRef({});
    const [securityCounts, setSecurityCounts] = useState({
        tabSwitches: 0,
        copyCount: 0,
        rightClicks: 0,
        fullscreenExits: 0,
        presenceGapSeconds: 0,
        concurrentSessionCount: 0,
    });
    const [securityNotice, setSecurityNotice] = useState('');
    const [securityLevel, setSecurityLevel] = useState('none');

    // Bản gốc reset mức vi phạm về 'none' khi nạp xong attempt.
    useEffect(() => {
        setSecurityLevel('none');
        if (deviceWarning) {
            setSecurityNotice('Phát hiện lượt thi được mở lại từ thiết bị khác; sự kiện đã được ghi nhận.');
        }
    }, [attemptId, deviceWarning]);

    const recordSecurityEvent = useCallback((eventType, message, metadata = {}) => {
        if (!attemptId || submittedRef.current) return;
        if (!securitySettings.antiCheatEnabled && !securitySettings.fullscreenMode) return;

        const now = Date.now();
        if (now - (securityThrottleRef.current[eventType] || 0) < 2000) return;
        securityThrottleRef.current[eventType] = now;

        if (securitySettings.violationAction !== 'log') setSecurityNotice(message);
        setSecurityCounts((currentCounts) => {
            const nextCounts = { ...currentCounts };
            if (eventType === 'tab_switch') nextCounts.tabSwitches += 1;
            if (eventType === 'copy' || eventType === 'paste' || eventType === 'blocked_shortcut') nextCounts.copyCount += 1;
            if (eventType === 'right_click') nextCounts.rightClicks += 1;
            if (eventType === 'fullscreen_exit') nextCounts.fullscreenExits += 1;

            if (
                securitySettings.violationAction !== 'log'
                && eventType === 'tab_switch'
                && nextCounts.tabSwitches >= securitySettings.maxTabSwitches
            ) {
                setSecurityNotice(`Bạn đã rời tab ${nextCounts.tabSwitches}/${securitySettings.maxTabSwitches} lần. Phiên thi sẽ được đánh dấu rủi ro cao.`);
            }

            return nextCounts;
        });

        logQuizSecurityEvent({
            attemptId,
            quizId,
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
                        presenceGapSeconds: result.securitySummary.presenceGapSeconds || 0,
                        concurrentSessionCount: result.securitySummary.concurrentSessionCount || 0,
                    });
                    setSecurityLevel(result.securitySummary.violationLevel || 'none');
                    if (result.securitySummary.warningMessage) {
                        setSecurityNotice(result.securitySummary.warningMessage);
                    }
                } else if (result?.counts) {
                    setSecurityCounts(result.counts);
                }
                syncServerClock?.(result.serverNow);
                if (result.deviceWarning) {
                    setSecurityNotice('Phát hiện phiên thi đồng thời trên thiết bị khác; sự kiện đã được ghi nhận.');
                }
                if (result.enforcement) onEnforcement?.(result.enforcement);
            })
            .catch((error) => {
                if (error.code === 'ATTEMPT_ACTIVE_ELSEWHERE' || error.code === 'ATTEMPT_INVALIDATED') {
                    onEnforcement?.({
                        action: 'lock',
                        code: error.code,
                        message: error.message,
                    });
                }
            });
    }, [attemptId, onEnforcement, quizId, securitySettings.antiCheatEnabled, securitySettings.fullscreenMode, securitySettings.maxTabSwitches, securitySettings.violationAction, submittedRef, syncServerClock, timeLeftRef]);

    useEffect(() => {
        if (
            !attemptId
            || loading
            || submittedRef.current
            || !securitySettings.antiCheatEnabled
        ) return undefined;

        let stopped = false;
        const heartbeat = async () => {
            try {
                const result = await sendQuizHeartbeat({
                    attemptId,
                    visibilityState: document.hidden ? 'hidden' : 'visible',
                    fullscreen: !!document.fullscreenElement,
                });
                if (stopped) return;
                syncServerClock?.(result.serverNow);
                if (result.securitySummary) {
                    setSecurityCounts({
                        tabSwitches: result.securitySummary.tabSwitchCount,
                        copyCount: result.securitySummary.copyCount,
                        rightClicks: result.securitySummary.rightClickCount,
                        fullscreenExits: result.securitySummary.fullscreenExits,
                        presenceGapSeconds: result.securitySummary.presenceGapSeconds || 0,
                        concurrentSessionCount: result.securitySummary.concurrentSessionCount || 0,
                    });
                    setSecurityLevel(result.securitySummary.violationLevel || 'none');
                }
                if (result.gapRecordedSeconds > 0) {
                    setSecurityNotice(`Hệ thống ghi nhận khoảng mất tín hiệu ${result.gapRecordedSeconds} giây.`);
                } else if (result.deviceWarning) {
                    setSecurityNotice('Phát hiện phiên thi đồng thời trên thiết bị khác; sự kiện đã được ghi nhận.');
                }
            } catch (error) {
                if (stopped) return;
                if (error.code === 'ATTEMPT_ACTIVE_ELSEWHERE' || error.code === 'ATTEMPT_INVALIDATED') {
                    onEnforcement?.({
                        action: 'lock',
                        code: error.code,
                        message: error.message,
                    });
                }
            }
        };

        heartbeat();
        const intervalId = window.setInterval(heartbeat, 15000);
        return () => {
            stopped = true;
            window.clearInterval(intervalId);
        };
    }, [attemptId, loading, onEnforcement, securitySettings.antiCheatEnabled, submittedRef, syncServerClock]);

    useEffect(() => {
        if (!attemptId || loading) return;

        const blockCopy = (event) => {
            if (!securitySettings.antiCheatEnabled) return;
            event.preventDefault();
            recordSecurityEvent('copy', 'Tính năng sao chép đã bị chặn trong lúc làm bài.', { source: event.type });
        };
        const blockPaste = (event) => {
            if (!securitySettings.antiCheatEnabled) return;
            event.preventDefault();
            recordSecurityEvent('paste', 'Tính năng dán nội dung đã bị chặn trong lúc làm bài.', { source: event.type });
        };
        const blockContextMenu = (event) => {
            if (!securitySettings.antiCheatEnabled) return;
            event.preventDefault();
            recordSecurityEvent('right_click', 'Chuột phải đã bị chặn trong lúc làm bài.', { source: 'contextmenu' });
        };
        const blockShortcut = (event) => {
            if (!securitySettings.antiCheatEnabled) return;
            const key = event.key?.toLowerCase();
            if (!(event.ctrlKey || event.metaKey) || !['a', 'c', 'p', 's', 'u', 'v', 'x'].includes(key)) return;
            event.preventDefault();
            event.stopPropagation();
            recordSecurityEvent('blocked_shortcut', 'Phím tắt trình duyệt đã bị chặn trong lúc làm bài.', { key });
        };
        const handleVisibilityChange = () => {
            if (!securitySettings.antiCheatEnabled || !document.hidden) return;
            recordSecurityEvent('tab_switch', 'Hệ thống ghi nhận bạn vừa rời khỏi tab làm bài.', { hidden: true });
        };
        const handleWindowBlur = () => {
            if (!securitySettings.antiCheatEnabled || document.hidden) return;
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
    }, [attemptId, loading, recordSecurityEvent, securitySettings.antiCheatEnabled]);

    return {
        securityCounts,
        securityNotice,
        securityLevel,
        recordSecurityEvent,
    };
}
