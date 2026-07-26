import { useCallback, useEffect, useState } from 'react';
import { getTeacherSubscription } from '@/services/teacherService';
import { TEACHER_SUBSCRIPTION_UPDATED } from '@/shared/lib/events';

/**
 * AI credits + subscription hiển thị trên Navbar cho teacher.
 * Nghe window event TEACHER_SUBSCRIPTION_UPDATED (giá trị chuỗi giữ nguyên
 * 'teacher-subscription-updated' — TeacherDashboard vẫn bắn bằng string literal
 * cho tới khi được tách ở PR sau).
 */
export function useTeacherCredits(user) {
    const [teacherCredits, setTeacherCredits] = useState(null);
    const [teacherSubscription, setTeacherSubscription] = useState(null);

    const loadTeacherCredits = useCallback(async () => {
        if (user?.role !== 'teacher') {
            setTeacherCredits(null);
            setTeacherSubscription(null);
            return;
        }

        try {
            const result = await getTeacherSubscription();
            const currentSubscription = result.subscription || result.data;
            setTeacherCredits(Number(currentSubscription?.remainingCredits ?? 0));
            setTeacherSubscription(currentSubscription || null);
        } catch (error) {
            console.error('Không thể tải AI Credits:', error);
            setTeacherCredits(null);
            setTeacherSubscription(null);
        }
    }, [user?.id, user?.role]);

    useEffect(() => {
        loadTeacherCredits();
    }, [loadTeacherCredits]);

    useEffect(() => {
        if (user?.role !== 'teacher') return undefined;

        const handleSubscriptionUpdated = () => loadTeacherCredits();
        window.addEventListener(TEACHER_SUBSCRIPTION_UPDATED, handleSubscriptionUpdated);
        return () => window.removeEventListener(TEACHER_SUBSCRIPTION_UPDATED, handleSubscriptionUpdated);
    }, [loadTeacherCredits, user?.role]);

    return { teacherCredits, teacherSubscription, loadTeacherCredits };
}
