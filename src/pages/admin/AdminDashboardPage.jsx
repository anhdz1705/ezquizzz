import { useCallback, useEffect, useState } from 'react';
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
// Giao ước chuyển tiếp: stylesheet hợp nhất của Admin Portal vẫn nạp tại page
// (mọi feature admin phụ thuộc cascade này) — tách partial ở PR css-carve cuối chuỗi.
import './AdminPortal.css';

const ACADEMIC_TABS = new Set(['semesters', 'courses', 'assignments', 'classes']);

export default function AdminDashboardPage({ initialTab = 'overview' }) {
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const getValidTab = useCallback((tab) => {
        if (tab === 'academic') return 'courses';
        return TABS.some((item) => item.key === tab) ? tab : null;
    }, []);
    const [activeTab, setActiveTab] = useState(() => getValidTab(searchParams.get('tab')) || initialTab);
    const [dashboard, setDashboard] = useState(EMPTY_DASHBOARD);
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState('');

    const loadDashboard = useCallback(async () => {
        setDashboardLoading(true);
        try {
            const result = await adminApi.getAdminDashboard();
            setDashboard(normalizeDashboard(result));
            setDashboardError('');
        } catch (err) {
            setDashboardError(err.message);
        } finally {
            setDashboardLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    useEffect(() => {
        const tabFromUrl = getValidTab(searchParams.get('tab'));
        if (searchParams.get('tab') && !tabFromUrl) {
            const nextParams = new URLSearchParams(searchParams);
            nextParams.set('tab', 'overview');
            setSearchParams(nextParams, { replace: true });
            return;
        }
        if (tabFromUrl && tabFromUrl !== activeTab) {
            setActiveTab(tabFromUrl);
        }
    }, [activeTab, getValidTab, searchParams, setSearchParams]);

    const handleTabChange = useCallback((tab) => {
        const validTab = getValidTab(tab) || 'overview';
        setActiveTab(validTab);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('tab', validTab);
        setSearchParams(nextParams, { replace: true });
    }, [getValidTab, searchParams, setSearchParams]);


    return (
        <AdminDashboardShell
            user={user}
            activeTab={activeTab}
            onTabChange={handleTabChange}
        >
                    {activeTab === 'overview' && (
                        <OverviewPanel
                            dashboard={dashboard}
                            loading={dashboardLoading}
                            error={dashboardError}
                            onRefresh={loadDashboard}
                            onNavigateTab={handleTabChange}
                        />
                    )}
                    {activeTab === 'users' && <UsersPanel onChanged={loadDashboard} />}
                    {ACADEMIC_TABS.has(activeTab) && <AdminAcademicPanel mode={activeTab} />}
                    {activeTab === 'audit' && (
                        <AuditLogPanel
                            onRefreshDashboard={loadDashboard}
                            dashboardLoading={dashboardLoading}
                        />
                    )}
                    {activeTab === 'security' && <SecurityPanel />}
        </AdminDashboardShell>
    );
}
