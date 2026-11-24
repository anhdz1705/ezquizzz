import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import * as api from '@/features/teacher/api';
import TeacherDashboardShell from '@/widgets/teacher-dashboard-shell';
import { tabs } from '@/widgets/teacher-dashboard-shell/model/tabs';
import OverviewPanel from '@/features/teacher/overview/ui/OverviewPanel';
import CourseOutcomesPanel from '@/features/teacher/course-outcomes/ui/CourseOutcomesPanel';
import ClassManagementPanel from '@/features/teacher/classes/ui/ClassManagementPanel';
import QuestionBankPanel from '@/features/teacher/question-bank/ui/QuestionBankPanel';
import QuizPanel from '@/features/teacher/quiz-management/ui/QuizPanel';
import ReportPanel from '@/features/teacher/reports/ui/ReportPanel';
import ProfilePanel from '@/features/teacher/profile/ui/ProfilePanel';
// Giao ước chuyển tiếp: stylesheet hợp nhất của toàn bộ Teacher Portal vẫn nạp tại page
// (mọi feature con phụ thuộc cascade này) — tách partial ở PR css-carve cuối chuỗi.
import './TeacherDashboard.css';

const VALID_TAB_IDS = new Set(tabs.map((tab) => tab.id));

async function copyText(value) {
    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return;
    }

    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    if (!copied) throw new Error('Clipboard unavailable');
}

export default function TeacherDashboardPage() {
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const rawTab = searchParams.get('tab') || 'overview';
    const activeTab = VALID_TAB_IDS.has(rawTab) ? rawTab : 'overview';
    const setActiveTab = (tab) => setSearchParams({ tab: VALID_TAB_IDS.has(tab) ? tab : 'overview' });
    const requestedQuizId = searchParams.get('quizId') || '';
    const requestedAction = searchParams.get('action') || '';

    const [dashData, setDashData] = useState(null);
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState('');

    const loadDashboard = useCallback(async () => {
        setDashboardLoading(true);
        setDashboardError('');
        try {
            const data = await api.getTeacherDashboard();
            setDashData(data);
        } catch (error) {
            console.error('Dashboard load error:', error);
            setDashboardError(error.message || 'Không tải được dữ liệu tổng quan.');
        } finally {
            setDashboardLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    const handleOverviewQuizAction = async (action, quiz) => {
        if (!quiz?.id) return;

        if (action === 'edit') {
            setSearchParams({ tab: 'quizzes', quizId: String(quiz.id), action: 'edit' });
            return;
        }

        if (action === 'results') {
            setSearchParams({ tab: 'results', quizId: String(quiz.id) });
            return;
        }

        if (action !== 'copy-link') return;
        try {
            const response = await api.getQuizJoinCode(quiz.id);
            const joinData = response.data || response;
            if (!joinData.joinEnabled || !joinData.joinLink) {
                toast.info('Bài thi chưa bật link tham gia. Hãy mở Quản lý bài thi để tạo mã trước.');
                return;
            }
            await copyText(joinData.joinLink);
            toast.success('Đã sao chép link tham gia phòng thi.');
        } catch (error) {
            toast.error(error.message || 'Không thể sao chép link tham gia lúc này.');
        }
    };

    return (
        <TeacherDashboardShell
            user={user}
            activeTab={activeTab}
            onTabChange={setActiveTab}
        >
            {activeTab === 'overview' && (
                <OverviewPanel
                    stats={dashData?.stats}
                    recentQuizzes={dashData?.recentQuizzes}
                    loading={dashboardLoading}
                    error={dashboardError}
                    onNavigate={setActiveTab}
                    onQuizAction={handleOverviewQuizAction}
                    onRetry={loadDashboard}
                />
            )}
            {activeTab === 'courses' && <CourseOutcomesPanel />}
            {activeTab === 'classes' && <ClassManagementPanel />}
            {activeTab === 'questions' && <QuestionBankPanel mode="author" />}
            {activeTab === 'question-review' && <QuestionBankPanel mode="review" />}
            {activeTab === 'quizzes' && (
                <QuizPanel
                    initialQuizId={requestedQuizId}
                    initialAction={requestedAction}
                    onInitialActionHandled={() => setSearchParams({ tab: 'quizzes' }, { replace: true })}
                />
            )}
            {activeTab === 'results' && (
                <ReportPanel
                    initialQuizId={requestedQuizId}
                    onInitialQuizHandled={() => setSearchParams({ tab: 'results' }, { replace: true })}
                />
            )}
            {activeTab === 'profile' && <ProfilePanel />}
        </TeacherDashboardShell>
    );
}
