import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '@/features/auth';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import {
    getDashboardHistory,
    getDashboardSummary,
    joinQuizByCode,
} from '@/features/student/dashboard-overview/api/summaryApi';
import { getMyQuizzes } from '@/features/student/my-quizzes/api/myQuizzesApi';
import { normalizeCode } from '@/features/student/shared/lib/utils';
import {
    isFullscreenSupported,
    requestFullscreen,
} from '@/features/student/quiz-attempt/lib/fullscreen';
import DashboardShell from '@/widgets/student-dashboard-shell';
import StartQuizConfirmModal from '@/features/student/shared/ui/StartQuizConfirmModal';
import OverviewPanel from '@/features/student/dashboard-overview/ui/OverviewPanel';
import MyQuizzesPanel from '@/features/student/my-quizzes/ui/MyQuizzesPanel';
import HistoryPanel from '@/features/student/history/ui/HistoryPanel';
import ProfilePanel from '@/features/student/profile/ui/ProfilePanel';
import SmartReviewPanel from '@/features/student/smart-review/ui/SmartReviewPanel';
import GradebookPanel from '@/features/student/gradebook/ui/GradebookPanel';
import './DashboardPage.css';

export default function DashboardPage() {
    const { user, updateUser } = useAuth();
    const navigate = useGuardedNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const rawTab = searchParams.get('tab') || 'overview';
    const activeTab = rawTab === 'practice' ? 'quizzes' : rawTab;

    const [summary, setSummary] = useState(null);
    const [history, setHistory] = useState(null);
    const [myQuizResponse, setMyQuizResponse] = useState({ data: [], stats: {} });
    const [loadingMyQuizzes, setLoadingMyQuizzes] = useState(true);
    const [joinCode, setJoinCode] = useState('');
    const [joining, setJoining] = useState(false);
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

    const handleJoinSubmit = useCallback(async (event) => {
        event.preventDefault();
        const code = normalizeCode(joinCode);
        if (!code) {
            toast.error('Vui lòng nhập mã tham gia ca thi hoặc bài kiểm tra.');
            return;
        }

        setJoining(true);
        try {
            const result = await joinQuizByCode(code);
            toast.success(result.message || 'Đã tham gia bài kiểm tra.');
            setJoinCode('');
            await loadMyQuizzes();
            setActiveTab('quizzes');
        } catch (error) {
            toast.error(error.message || 'Không thể tham gia bài kiểm tra.');
        } finally {
            setJoining(false);
        }
    }, [joinCode, loadMyQuizzes, setActiveTab]);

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
                return <GradebookPanel />;
            case 'history':
                return <HistoryPanel history={history} navigate={navigate} />;
            case 'smart-review':
                return <SmartReviewPanel onExit={() => setActiveTab('overview')} />;
            case 'profile':
                return <ProfilePanel user={user} profile={summary?.profile} onProfileUpdated={handleProfileUpdated} />;
            default:
                return (
                    <OverviewPanel
                        user={displayUser}
                        summary={summary}
                        joinCode={joinCode}
                        setJoinCode={setJoinCode}
                        onJoin={handleJoinSubmit}
                        joining={joining}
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
        handleJoinSubmit,
        handleProfileUpdated,
        history,
        joinCode,
        joining,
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
