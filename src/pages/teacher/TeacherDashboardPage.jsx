import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import * as api from '@/features/teacher/api';
import TeacherDashboardShell from '@/widgets/teacher-dashboard-shell';
import { tabs } from '@/widgets/teacher-dashboard-shell/model/tabs';
import OverviewPanel from '@/features/teacher/overview/ui/OverviewPanel';
import CourseOutcomesPanel from '@/features/teacher/course-outcomes/ui/CourseOutcomesPanel';
import ClassManagementPanel from '@/features/teacher/classes/ui/ClassManagementPanel';
import QuestionBankPanel from '@/features/teacher/question-bank/ui/QuestionBankPanel';
import ReportPanel from '@/features/teacher/reports/ui/ReportPanel';
import ProfilePanel from '@/features/teacher/profile/ui/ProfilePanel';
// Giao ước chuyển tiếp: stylesheet hợp nhất của toàn bộ Teacher Portal vẫn nạp tại page
// (mọi feature con phụ thuộc cascade này) — tách partial ở PR css-carve cuối chuỗi.
import './TeacherDashboard.css';

const VALID_TAB_IDS = new Set(tabs.map((tab) => tab.id));

export default function TeacherDashboardPage() {
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const rawTab = searchParams.get('tab') || 'overview';
    const activeTab = VALID_TAB_IDS.has(rawTab) ? rawTab : 'overview';
    const setActiveTab = (tab, extraParams = {}) => {
        const next = { tab: VALID_TAB_IDS.has(tab) ? tab : 'overview' };
        if (extraParams && typeof extraParams === 'object') {
            Object.entries(extraParams).forEach(([k, v]) => {
                if (v != null && String(v).trim() !== '') next[k] = String(v);
            });
        }
        setSearchParams(next);
    };
    const requestedQuizId = searchParams.get('quizId') || '';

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

    const handleOverviewQuizAction = (action, quiz) => {
        if (!quiz?.id) return;
        if (action === 'results') {
            setSearchParams({ tab: 'results', quizId: String(quiz.id) });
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
            {activeTab === 'results' && (
                <ReportPanel
                    initialQuizId={requestedQuizId}
                    initialView={searchParams.get('view') || ''}
                    initialCourseId={searchParams.get('courseId') || ''}
                    onReportMutated={loadDashboard}
                    onInitialQuizHandled={() => setSearchParams({ tab: 'results' }, { replace: true })}
                    onInitialViewHandled={() => setSearchParams({ tab: 'results' }, { replace: true })}
                />
            )}
            {activeTab === 'profile' && <ProfilePanel />}
        </TeacherDashboardShell>
    );
}
