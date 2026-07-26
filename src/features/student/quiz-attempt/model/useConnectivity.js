import { useEffect, useRef, useState } from 'react';

// Theo dõi online/offline — logic move nguyên văn từ QuizPlayPage (ARCH-023).
// Callback đọc qua ref để listener chỉ đăng ký đúng 1 lần như bản gốc.
export default function useConnectivity({ onOnline, onOffline } = {}) {
    const [online, setOnline] = useState(() => navigator.onLine);
    const callbacksRef = useRef({ onOnline, onOffline });

    useEffect(() => {
        callbacksRef.current = { onOnline, onOffline };
    });

    useEffect(() => {
        const handleOnline = () => {
            setOnline(true);
            callbacksRef.current.onOnline?.();
        };
        const handleOffline = () => {
            setOnline(false);
            callbacksRef.current.onOffline?.();
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    return online;
}
