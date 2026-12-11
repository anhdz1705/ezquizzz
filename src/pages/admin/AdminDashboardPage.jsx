import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import * as adminApi from '@/features/admin/api';
import AdminDashboardShell from '@/widgets/admin-dashboard-shell';
import { TABS } from '@/widgets/admin-dashboard-shell/model/tabs';
import { EMPTY_DASHBOARD, normalizeDashboard } from '@/features/admin/overview/model/dashboard';
import OverviewPanel from '@/features/admin/overview/ui/OverviewPanel';
import UsersPanel from '@/features/admin/users/ui/UsersPanel';
import AdminAcademicPanel from '@/features/admin/academic/ui/AdminAcademicPanel';
import AuditLogPanel from '@/features/admin/security/ui/AuditLogPanel';
import SecurityPanel from '@/features/admin/security/ui/SecurityPanel';
import QuizPanel from '@/features/teacher/quiz-management/ui/QuizPanel';
import ReportPanel from '@/features/teacher/reports/ui/ReportPanel';
import '@/pages/teacher/TeacherDashboard.css';
// Giao ước chuyển tiếp: stylesheet hợp nhất của Admin Portal vẫn nạp tại page
// (mọi feature admin phụ thuộc cascade này) — tách partial ở PR css-carve cuối chuỗi.
import './AdminPortal.css';

const ACADEMIC_TABS = new Set(['semesters', 'courses', 'assignments', 'classes']);

export default function AdminDashboardPage({ initialTab = 'overview' }) {
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const getValidTab = useCallback((tab) => {
        if (tab === 'academic') return 'courses';
        if (tab === 'users') return 'users-teachers';
        return TABS.some((item) => item.key === tab) ? tab : null;
    }, []);
    const rawTabParam = searchParams.get('tab');
    const activeTab = getValidTab(rawTabParam) || (rawTabParam ? 'overview' : (getValidTab(initialTab) || 'overview'));

    const [dashboard, setDashboard] = useState(EMPTY_DASHBOARD);
    const [dashboardSemesterId, setDashboardSemesterId] = useState('active');
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState('');
    const [isReportDetailOpen, setIsReportDetailOpen] = useState(false);

    // Lưu đệm dữ liệu các tab đã mở trong phiên để chuyển tab mượt tức thì, không nhấp nháy về 0
    const [panelCache, setPanelCache] = useState({
        teachers: null,
        students: null,
        academic: null,
        audit: null,
        security: null,
    });

    const updateTeachersCache = useCallback((nextCache) => {
        setPanelCache((prev) => ({ ...prev, teachers: nextCache }));
    }, []);

    const updateStudentsCache = useCallback((nextCache) => {
        setPanelCache((prev) => ({ ...prev, students: nextCache }));
    }, []);

    const updateAcademicCache = useCallback((patch) => {
        setPanelCache((prev) => ({
            ...prev,
            academic: { ...(prev.academic || {}), ...patch },
        }));
    }, []);

    const updateAuditCache = useCallback((nextAuditCache) => {
        setPanelCache((prev) => ({ ...prev, audit: nextAuditCache }));
    }, []);

    const updateSecurityCache = useCallback((nextSecurityCache) => {
        setPanelCache((prev) => ({ ...prev, security: nextSecurityCache }));
    }, []);

    const userSummaryFallback = useMemo(() => ({
        all: dashboard.stats?.totalUsers ?? 0,
        student: dashboard.stats?.totalStudents ?? 0,
        teacher: dashboard.stats?.totalTeachers ?? 0,
        locked: dashboard.stats?.lockedUsers ?? 0,
    }), [
        dashboard.stats?.lockedUsers,
        dashboard.stats?.totalStudents,
        dashboard.stats?.totalTeachers,
        dashboard.stats?.totalUsers,
    ]);

    const loadDashboard = useCallback(async (semesterIdOverride = undefined) => {
        const targetSemesterId = semesterIdOverride !== undefined ? semesterIdOverride : dashboardSemesterId;
        setDashboardLoading(true);
        try {
            const result = await adminApi.getAdminDashboard({ semesterId: targetSemesterId });
            setDashboard(normalizeDashboard(result));
            setDashboardError('');
        } catch (err) {
            setDashboardError(err.message);
        } finally {
            setDashboardLoading(false);
        }
    }, [dashboardSemesterId]);

    const handleSemesterChange = useCallback((nextSemesterId) => {
        setDashboardSemesterId(nextSemesterId);
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    useEffect(() => {
        if (rawTabParam && !getValidTab(rawTabParam)) {
            const nextParams = new URLSearchParams(searchParams);
            nextParams.set('tab', 'overview');
            setSearchParams(nextParams, { replace: true });
        }
    }, [getValidTab, rawTabParam, searchParams, setSearchParams]);

    const handleTabChange = useCallback((tab, extraParams = {}) => {
        const validTab = getValidTab(tab) || 'overview';
        const nextParams = new URLSearchParams();
        nextParams.set('tab', validTab);
        if (extraParams && typeof extraParams === 'object') {
            Object.entries(extraParams).forEach(([k, v]) => {
                if (v != null && String(v).trim() !== '') {
                    nextParams.set(k, String(v));
                }
            });
        }
        setSearchParams(nextParams, { replace: true });
        if (validTab === 'overview' && activeTab !== 'overview') {
            loadDashboard();
        }
    }, [activeTab, getValidTab, loadDashboard, setSearchParams]);

    return (
        <AdminDashboardShell
            user={user}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            hideTopbar={activeTab === 'results' && isReportDetailOpen}
        >
            {activeTab === 'overview' && (
                <OverviewPanel
                    dashboard={dashboard}
                    loading={dashboardLoading}
                    error={dashboardError}
                    selectedSemesterId={dashboardSemesterId}
                    onSemesterChange={handleSemesterChange}
                    onRefresh={() => loadDashboard()}
                    onNavigateTab={handleTabChange}
                />
            )}
            {activeTab === 'users-teachers' && (
                <UsersPanel
                    key="users-teachers"
                    userType="teacher"
                    onChanged={loadDashboard}
                    cachedData={panelCache.teachers}
                    onCacheUpdate={updateTeachersCache}
                    initialSummary={userSummaryFallback}
                />
            )}
            {activeTab === 'users-students' && (
                <UsersPanel
                    key="users-students"
                    userType="student"
                    onChanged={loadDashboard}
                    cachedData={panelCache.students}
                    onCacheUpdate={updateStudentsCache}
                    initialSummary={userSummaryFallback}
                />
            )}
            {ACADEMIC_TABS.has(activeTab) && (
                <AdminAcademicPanel
                    mode={activeTab}
                    cachedData={panelCache.academic}
                    onCacheUpdate={updateAcademicCache}
                    dashboardStats={dashboard.stats}
                />
            )}
            {activeTab === 'quizzes' && (
                <QuizPanel
                    isAdminView
                    onOpenMonitor={(quiz) => setSearchParams({ tab: 'results', quizId: String(quiz.id), view: 'monitor' })}
                    onOpenResults={(quiz) => setSearchParams({ tab: 'results', quizId: String(quiz.id) })}
                />
            )}
            {activeTab === 'results' && (
                <ReportPanel
                    isAdminView
                    onDetailViewChange={setIsReportDetailOpen}
                    onReportMutated={loadDashboard}
                    initialQuizId={searchParams.get('quizId') || ''}
                    initialView={searchParams.get('view') || ''}
                    initialCourseId={searchParams.get('courseId') || ''}
                    onInitialQuizHandled={() => setSearchParams({ tab: 'results' }, { replace: true })}
                    onInitialViewHandled={() => setSearchParams({ tab: 'results' }, { replace: true })}
                />
            )}
            {activeTab === 'audit' && (
                <AuditLogPanel
                    onRefreshDashboard={loadDashboard}
                    dashboardLoading={dashboardLoading}
                    cachedData={panelCache.audit}
                    onCacheUpdate={updateAuditCache}
                />
            )}
            {activeTab === 'security' && (
                <SecurityPanel
                    cachedData={panelCache.security}
                    onCacheUpdate={updateSecurityCache}
                />
            )}
        </AdminDashboardShell>
    );
}
