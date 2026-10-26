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
import {
    getPracticeQuizDetail,
    getPracticeQuizzes,
} from '@/features/student/practice-quizzes/api/practiceApi';
import { normalizeCode } from '@/features/student/shared/lib/utils';
import {
    isFullscreenSupported,
    requestFullscreen,
} from '@/features/student/quiz-attempt/lib/fullscreen';
import DashboardShell from '@/widgets/student-dashboard-shell';
import StartQuizConfirmModal from '@/features/student/shared/ui/StartQuizConfirmModal';
import OverviewPanel from '@/features/student/dashboard-overview/ui/OverviewPanel';
import MyQuizzesPanel from '@/features/student/my-quizzes/ui/MyQuizzesPanel';
import PracticePanel from '@/features/student/practice-quizzes/ui/PracticePanel';
import PracticeDetailModal from '@/features/student/practice-quizzes/ui/PracticeDetailModal';
import HistoryPanel from '@/features/student/history/ui/HistoryPanel';
import ProfilePanel from '@/features/student/profile/ui/ProfilePanel';
import SmartReviewPanel from '@/features/student/smart-review/ui/SmartReviewPanel';
import GradebookPanel from '@/features/student/gradebook/ui/GradebookPanel';
// Giao ước chuyển tiếp: stylesheet hợp nhất của Student Dashboard vẫn nạp tại page
// (mọi feature student phụ thuộc cascade này) — tách partial ở PR css-carve cuối chuỗi.
import './DashboardPage.css';

export default function DashboardPage() {
    const { user, updateUser } = useAuth();
    const navigate = useGuardedNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get('tab') || 'overview';
    const [summary, setSummary] = useState(null);
    const [history, setHistory] = useState(null);
    const [myQuizResponse, setMyQuizResponse] = useState({ data: [], stats: {} });
    const [practiceResponse, setPracticeResponse] = useState({ data: [], categories: [], pagination: null });
    const [loadingMyQuizzes, setLoadingMyQuizzes] = useState(true);
    const [loadingPractice, setLoadingPractice] = useState(true);
    const [joinCode, setJoinCode] = useState('');
    const [joining, setJoining] = useState(false);
    const [myQuizFilter, setMyQuizFilter] = useState('all');
    const [practiceFilters, setPracticeFilters] = useState({ keyword: '', categoryId: 'all', difficulty: 'all', sort: 'newest' });
    const [practiceDetail, setPracticeDetail] = useState(null);
    const [loadingPracticeDetail, setLoadingPracticeDetail] = useState(false);
    const [pendingStartQuiz, setPendingStartQuiz] = useState(null);

    const displayUser = useMemo(() => summary?.profile || user || {}, [summary?.profile, user]);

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
                console.error('Không thể tải bài kiểm tra của tôi:', error);
            })
            .finally(() => setLoadingMyQuizzes(false));
    }, []);

    const loadPracticeQuizzes = useCallback(() => {
        setLoadingPractice(true);
        return getPracticeQuizzes(practiceFilters)
            .then((res) => setPracticeResponse({
                data: res.data || res.quizzes || [],
                categories: res.categories || [],
                pagination: res.pagination || null,
            }))
            .catch((error) => {
                setPracticeResponse({ data: [], categories: [{ id: 'all', label: 'Tất cả', color: '#2563eb' }], pagination: null });
                console.error('Không thể tải thư viện ôn tập:', error);
            })
            .finally(() => setLoadingPractice(false));
    }, [practiceFilters]);

    useEffect(() => {
        let ignore = false;
        Promise.all([getDashboardSummary(), getDashboardHistory()])
            .then(([summaryData, historyData]) => {
                if (ignore) return;
                setSummary(summaryData);
                setHistory(historyData);
            })
            .catch((error) => console.error('Không thể tải tổng quan học viên:', error));
        loadMyQuizzes();
        return () => {
            ignore = true;
        };
    }, [loadMyQuizzes, user?.id]);

    useEffect(() => {
        loadPracticeQuizzes();
    }, [loadPracticeQuizzes]);

    const handleJoinSubmit = useCallback(async (event) => {
        event.preventDefault();
        const code = normalizeCode(joinCode);
        if (!code) {
            toast.error('Vui lòng nhập mã bài kiểm tra.');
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
            avatar: profile.avatarUrl || profile.avatar,
            avatarUrl: profile.avatarUrl,
        });
    }, [updateUser]);

    const requestStartQuiz = useCallback((quiz) => {
        setPendingStartQuiz(quiz);
    }, []);

    const openPracticeDetail = useCallback(async (quiz) => {
        if (!quiz?.id) return;
        setPracticeDetail(quiz);
        setLoadingPracticeDetail(true);
        try {
            const res = await getPracticeQuizDetail(quiz.id);
            setPracticeDetail(res.data || quiz);
        } catch (error) {
            toast.error(error.message || 'Không thể tải chi tiết quiz ôn tập.');
        } finally {
            setLoadingPracticeDetail(false);
        }
    }, []);

    const closePracticeDetail = useCallback(() => {
        setPracticeDetail(null);
    }, []);

    const startPracticeFromDetail = useCallback((quiz) => {
        setPracticeDetail(null);
        requestStartQuiz(quiz);
    }, [requestStartQuiz]);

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
        const practiceQuizzes = practiceResponse.data || [];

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
            case 'practice':
                return (
                    <PracticePanel
                        data={practiceQuizzes}
                        categories={practiceResponse.categories}
                        filters={practiceFilters}
                        setFilters={setPracticeFilters}
                        loading={loadingPractice}
                        onStartQuiz={requestStartQuiz}
                        onOpenDetail={openPracticeDetail}
                        pagination={practiceResponse.pagination}
                    />
                );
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
                        joinCode={joinCode}
                        setJoinCode={setJoinCode}
                        onJoin={handleJoinSubmit}
                        joining={joining}
                        myQuizzes={myQuizzes}
                        practiceQuizzes={practiceQuizzes}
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
        loadingPractice,
        myQuizFilter,
        myQuizResponse,
        navigate,
        practiceFilters,
        practiceResponse,
        requestStartQuiz,
        openPracticeDetail,
        setActiveTab,
        summary?.profile,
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
            <PracticeDetailModal
                quiz={practiceDetail}
                loading={loadingPracticeDetail}
                onClose={closePracticeDetail}
                onStartQuiz={startPracticeFromDetail}
            />
        </DashboardShell>
    );
}
