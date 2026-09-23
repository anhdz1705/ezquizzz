import { useEffect, useRef, useState } from 'react';
import { Clock3 } from 'lucide-react';
import { formatClock } from '../lib/quizPlayMeta';

function calculateRemainingSeconds(deadlineAt, clockOffsetRef) {
    if (!deadlineAt) return 0;
    const serverAdjustedNow = Date.now() + Number(clockOffsetRef.current || 0);
    return Math.max(Math.ceil((Number(deadlineAt) - serverAdjustedNow) / 1000), 0);
}

export default function QuizTimer({
    deadlineAt,
    clockOffsetRef,
    timeLeftRef,
    onExpire,
    onMilestone,
}) {
    const [timeLeft, setTimeLeft] = useState(() => (
        calculateRemainingSeconds(deadlineAt, clockOffsetRef)
    ));
    const expiredRef = useRef(false);
    const notifiedMilestonesRef = useRef(new Set());
    const onExpireRef = useRef(onExpire);
    const onMilestoneRef = useRef(onMilestone);

    useEffect(() => {
        onExpireRef.current = onExpire;
        onMilestoneRef.current = onMilestone;
    }, [onExpire, onMilestone]);

    useEffect(() => {
        expiredRef.current = false;
        notifiedMilestonesRef.current = new Set();
        const update = () => {
            const remaining = calculateRemainingSeconds(deadlineAt, clockOffsetRef);
            timeLeftRef.current = remaining;
            setTimeLeft(remaining);
            const reachedMilestone = remaining <= 60
                ? 60
                : remaining <= 300
                    ? 300
                    : null;
            if (
                reachedMilestone
                && remaining > 0
                && !notifiedMilestonesRef.current.has(reachedMilestone)
            ) {
                notifiedMilestonesRef.current.add(reachedMilestone);
                onMilestoneRef.current?.(reachedMilestone);
            }
            if (remaining === 0 && !expiredRef.current) {
                expiredRef.current = true;
                onExpireRef.current?.();
            }
        };

        update();
        const intervalId = window.setInterval(update, 1000);
        return () => window.clearInterval(intervalId);
    }, [clockOffsetRef, deadlineAt, timeLeftRef]);

    const isWarningTime = timeLeft <= 60;
    const isCriticalTime = timeLeft <= 20;

    return (
        <div className={`quiz-timer ${isWarningTime ? 'is-warning' : ''} ${isCriticalTime ? 'is-critical' : ''}`}>
            <Clock3 size={18} />
            {formatClock(timeLeft)}
        </div>
    );
}
