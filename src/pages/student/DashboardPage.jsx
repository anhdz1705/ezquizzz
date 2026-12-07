import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import {
    getDashboardHistory,
    getDashboardSummary,
} from '@/features/student/dashboard-overview/api/summaryApi';
import { getMyQuizzes } from '@/features/student/my-quizzes/api/myQuizzesApi';
import {
    isFullscreenSupported,
    requestFullscreen,
} from '@/features/student/quiz-attempt/lib/fullscreen';
import DashboardShell from '@/widgets/student-dashboard-shell';
import StartQuizConfirmModal from '@/features/student/shared/ui/StartQuizConfirmModal';
import OverviewPanel from '@/features/student/dashboard-overview/ui/OverviewPanel';
import MyQuizzesPanel from '@/features/student/my-quizzes/ui/MyQuizzesPanel';
import ProfilePanel from '@/features/student/profile/ui/ProfilePanel';
import GradebookPanel from '@/features/student/gradebook/ui/GradebookPanel';
import './DashboardPage.css';

const VALID_STUDENT_TABS = new Set(['overview', 'quizzes', 'gradebook', 'profile']);

export default function DashboardPage() {
    const { user, updateUser } = useAuth();
    const navigate = useGuardedNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const rawTab = searchParams.get('tab') || 'overview';
    const mappedTab = rawTab === 'practice'
        ? 'quizzes'
        : (rawTab === 'history' ? 'gradebook' : rawTab);
    const activeTab = VALID_STUDENT_TABS.has(mappedTab) ? mappedTab : 'overview';

    const [summary, setSummary] = useState(null);
    const [history, setHistory] = useState(null);
    const [myQuizResponse, setMyQuizResponse] = useState({ data: [], stats: {} });
    const [loadingMyQuizzes, setLoadingMyQuizzes] = useState(true);
    const [myQuizFilter, setMyQuizFilter] = useState('all');
    const [pendingStartQuiz, setPendingStartQuiz] = useState(null);

    const displayUser = useMemo(() => ({
        ...(user || {}),
        ...(summary?.profile || {}),
    }), [summary?.profile, user]);

    const setActiveTab = useCallback((tab) => {
        const next = new URLSearchParams(searchParams);
        if (tab === 'overview') next.delete('tab');
        else next.set('tab', tab);
        setSearchParams(next);
    }, [searchParams, setSearchParams]);

    const loadMyQuizzes = useCallback(() => {
        setLoadingMyQuizzes(true);
        return getMyQuizzes()
            .then((res) => setMyQuizResponse({ data: res.data || [], stats: res.stats || {} }))
            .catch((error) => {
                setMyQuizResponse({ data: [], stats: {} });
                console.error('Không thể tải danh sách bài thi của sinh viên:', error);
            })
            .finally(() => setLoadingMyQuizzes(false));
    }, []);

    useEffect(() => {
        let ignore = false;
        Promise.all([getDashboardSummary(), getDashboardHistory()])
            .then(([summaryData, historyData]) => {
                if (ignore) return;
                setSummary(summaryData);
                setHistory(historyData);
            })
            .catch((error) => console.error('Không thể tải tổng quan sinh viên:', error));
        loadMyQuizzes();
        return () => {
            ignore = true;
        };
    }, [loadMyQuizzes, user?.id]);

    const handleProfileUpdated = useCallback((profile) => {
        setSummary((current) => ({ ...(current || {}), profile }));
        updateUser?.({
            id: profile.id,
            name: profile.name,
            email: profile.email,
            role: profile.role,
            studentCode: profile.studentCode,
            cohortClass: profile.cohortClass,
            avatar: profile.avatarUrl || profile.avatar,
            avatarUrl: profile.avatarUrl,
        });
    }, [updateUser]);

    const requestStartQuiz = useCallback((quiz) => {
        setPendingStartQuiz(quiz);
    }, []);

    const cancelStartQuiz = useCallback(() => {
        setPendingStartQuiz(null);
    }, []);

    const confirmStartQuiz = useCallback(async () => {
        if (!pendingStartQuiz?.id) return;
        const quizId = pendingStartQuiz.id;
        const requiresFullscreen = pendingStartQuiz.fullscreenMode === true
            || Number(pendingStartQuiz.fullscreenMode) === 1;

        if (requiresFullscreen && isFullscreenSupported() && !document.fullscreenElement) {
            await requestFullscreen(document.documentElement).catch(() => {
                // QuizPlayPage vẫn có cổng kích hoạt lại nếu trình duyệt từ chối yêu cầu này.
            });
        }

        setPendingStartQuiz(null);
        navigate(`/quiz/${quizId}/play`);
    }, [navigate, pendingStartQuiz]);

    const activeView = useMemo(() => {
        const myQuizzes = myQuizResponse.data || [];

        switch (activeTab) {
            case 'quizzes':
                return (
                    <MyQuizzesPanel
                        quizzes={myQuizzes}
                        stats={myQuizResponse.stats}
                        loading={loadingMyQuizzes}
                        filter={myQuizFilter}
                        setFilter={setMyQuizFilter}
                        navigate={navigate}
                        onStartQuiz={requestStartQuiz}
                    />
                );
            case 'gradebook':
                return (
                    <GradebookPanel
                        user={displayUser}
                        history={history}
                        navigate={navigate}
                    />
                );
            case 'profile':
                return <ProfilePanel user={user} profile={summary?.profile} onProfileUpdated={handleProfileUpdated} />;
            default:
                return (
                    <OverviewPanel
                        user={displayUser}
                        summary={summary}
                        myQuizzes={myQuizzes}
                        history={history}
                        onNavigate={setActiveTab}
                        onStartQuiz={requestStartQuiz}
                    />
                );
        }
    }, [
        activeTab,
        displayUser,
        handleProfileUpdated,
        history,
        loadingMyQuizzes,
        myQuizFilter,
        myQuizResponse,
        navigate,
        requestStartQuiz,
        setActiveTab,
        summary,
        user,
    ]);

    return (
        <DashboardShell user={displayUser} activeTab={activeTab} onTabChange={setActiveTab}>
            {activeView}
            <StartQuizConfirmModal
                quiz={pendingStartQuiz}
                onCancel={cancelStartQuiz}
                onConfirm={confirmStartQuiz}
            />
        </DashboardShell>
    );
}
