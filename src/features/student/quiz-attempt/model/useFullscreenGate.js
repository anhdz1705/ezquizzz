import { useCallback, useEffect, useRef, useState } from 'react';
import {
    getFullscreenElement,
    isFullscreenSupported,
    requestFullscreen,
} from '../lib/fullscreen';

// Cổng fullscreen bắt buộc + ghi nhận thoát fullscreen — logic move nguyên văn
// từ QuizPlayPage (ARCH-023). Hook OWN fullscreenEverActiveRef (chỉ cảnh báo
// khi đã từng vào fullscreen, tránh ghi nhận oan lúc mới mở trang).
export default function useFullscreenGate({
    attemptId,
    securitySettings,
    submittedRef,
    quizRootRef,
    recordSecurityEvent,
}) {
    const fullscreenEverActiveRef = useRef(false);
    const [fullscreenSupported] = useState(() => isFullscreenSupported());
    const [fullscreenActive, setFullscreenActive] = useState(false);
    const [fullscreenError, setFullscreenError] = useState('');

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
    }, [attemptId, recordSecurityEvent, securitySettings.fullscreenMode, submittedRef]);

    const enterFullscreen = useCallback(async () => {
        setFullscreenError('');
        if (!fullscreenSupported) {
            setFullscreenError('Thiết bị này không hỗ trợ Fullscreen API.');
            return;
        }
        try {
            await requestFullscreen(quizRootRef.current || document.documentElement);
            fullscreenEverActiveRef.current = true;
            setFullscreenActive(true);
        } catch (error) {
            setFullscreenError(error.message || 'Không thể bật chế độ toàn màn hình. Vui lòng thử lại.');
        }
    }, [fullscreenSupported, quizRootRef]);

    return {
        fullscreenActive,
        fullscreenSupported,
        fullscreenError,
        enterFullscreen,
    };
}
