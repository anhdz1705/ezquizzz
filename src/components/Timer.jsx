import { useState, useEffect, useCallback } from 'react';

export default function Timer({ duration, onTimeUp, isPaused = false }) {
    const [timeLeft, setTimeLeft] = useState(duration * 60);

    useEffect(() => {
        if (isPaused || timeLeft <= 0) {
            if (timeLeft <= 0) onTimeUp?.();
            return;
        }
        const interval = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
        return () => clearInterval(interval);
    }, [timeLeft, isPaused, onTimeUp]);

    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const isWarning = timeLeft <= 60;
    const isCritical = timeLeft <= 30;

    return (
        <div className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg font-mono text-sm font-semibold transition-all ${isCritical
                ? 'bg-red-50 text-red-600 animate-pulse'
                : isWarning
                    ? 'bg-amber-50 text-amber-600'
                    : 'bg-surface-tertiary text-text-heading'
            }`}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="tabular-nums">
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </span>
        </div>
    );
}

