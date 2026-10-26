import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import * as api from '@/features/teacher/api';
import TeacherDashboardShell from '@/widgets/teacher-dashboard-shell';
import OverviewPanel from '@/features/teacher/overview/ui/OverviewPanel';
import CourseOutcomesPanel from '@/features/teacher/course-outcomes/ui/CourseOutcomesPanel';
import ClassManagementPanel from '@/features/teacher/classes/ui/ClassManagementPanel';
import QuestionBankPanel from '@/features/teacher/question-bank/ui/QuestionBankPanel';
import QuizPanel from '@/features/teacher/quiz-management/ui/QuizPanel';
import CommunityContributionPanel from '@/features/teacher/community-contributions/ui/CommunityContributionPanel';
import ReportPanel from '@/features/teacher/reports/ui/ReportPanel';
import BillingPanel from '@/features/teacher/billing/ui/BillingPanel';
import ProfilePanel from '@/features/teacher/profile/ui/ProfilePanel';
import { FALLBACK_SUBSCRIPTION_PLANS } from '@/features/teacher/billing/model/plans';
// Giao ước chuyển tiếp: stylesheet hợp nhất của toàn bộ Teacher Portal vẫn nạp tại page
// (mọi feature con phụ thuộc cascade này) — tách partial ở PR css-carve cuối chuỗi.
import './TeacherDashboard.css';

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
    const navigate = useGuardedNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get('tab') || 'overview';
    const setActiveTab = (tab) => setSearchParams({ tab });
    const requestedQuizId = searchParams.get('quizId') || '';
    const requestedAction = searchParams.get('action') || '';

    const [dashData, setDashData] = useState(null);
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState('');
    const [subscription, setSubscription] = useState(null);
    const [subscriptionPlans, setSubscriptionPlans] = useState([]);
    const [subscriptionLoading, setSubscriptionLoading] = useState(true);
    const [plansLoading, setPlansLoading] = useState(true);
    const [subscriptionError, setSubscriptionError] = useState('');
    const [upgradingPlan, setUpgradingPlan] = useState('');
    const pollTimerRef = useRef(null);
    const popupRef = useRef(null);

    const loadSubscription = useCallback(async () => {
        setSubscriptionLoading(true);
        setSubscriptionError('');
        try {
            const res = await api.getTeacherSubscription();
            setSubscription(res.subscription || null);
            window.dispatchEvent(new Event('teacher-subscription-updated'));
        } catch (error) {
            setSubscriptionError(error.message || 'Không tải được subscription.');
        } finally {
            setSubscriptionLoading(false);
        }
    }, []);

    const loadSubscriptionPlans = useCallback(async () => {
        setPlansLoading(true);
        try {
            const res = await api.getSubscriptionPlans();
            setSubscriptionPlans(res.plans || res.data || []);
        } catch (error) {
            console.error('Subscription plans load error:', error);
            setSubscriptionPlans(FALLBACK_SUBSCRIPTION_PLANS);
        } finally {
            setPlansLoading(false);
        }
    }, []);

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

    useEffect(() => {
        loadSubscription();
        loadSubscriptionPlans();
    }, [loadSubscription, loadSubscriptionPlans]);

    useEffect(() => {
        if (searchParams.get('billing') === '1') {
            setSearchParams({ tab: 'billing' }, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    useEffect(() => {
        const handleMessage = async (event) => {
            if (event.data?.type === 'EZQUIZZZ_PAYMENT_SUCCESS') {
                if (pollTimerRef.current) {
                    clearInterval(pollTimerRef.current);
                    pollTimerRef.current = null;
                }
                if (popupRef.current && !popupRef.current.closed) {
                    try {
                        popupRef.current.close();
                    } catch {
                        // ignore
                    }
                    popupRef.current = null;
                }
                setUpgradingPlan('');
                toast.success('Thanh toán thành công! Gói dịch vụ đã được kích hoạt.');
                await loadSubscription();
                await loadDashboard();
            }
        };

        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [loadDashboard, loadSubscription]);

    useEffect(() => {
        return () => {
            if (pollTimerRef.current) {
                clearInterval(pollTimerRef.current);
                pollTimerRef.current = null;
            }
            if (popupRef.current && !popupRef.current.closed) {
                try {
                    popupRef.current.close();
                } catch {
                    // ignore
                }
            }
        };
    }, []);

    const handleCreateZaloPayPayment = async (planCode) => {
        if (pollTimerRef.current) {
            clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
        }

        setUpgradingPlan(planCode);
        try {
            const res = await api.createZaloPaySubscriptionPayment(planCode);
            const paymentUrl = res.payment?.paymentUrl;
            const orderId = res.payment?.orderId;
            if (!paymentUrl || !orderId) {
                throw new Error('Không nhận được liên kết thanh toán từ ZaloPay.');
            }

            toast.info('Đang mở cổng thanh toán ZaloPay...');
            const popup = window.open(
                paymentUrl,
                'ZaloPayGateway',
                'width=850,height=750,left=200,top=100,scrollbars=yes,resizable=yes'
            );
            popupRef.current = popup;
            window.zalopayCheckoutWindow = popup;

            let attempts = 0;
            const maxAttempts = 60;

            pollTimerRef.current = setInterval(async () => {
                attempts += 1;
                try {
                    const isClosed = popupRef.current ? popupRef.current.closed : true;
                    const statusRes = await api.getPaymentStatus(orderId);
                    const status = statusRes.payment?.status;

                    if (status === 'success') {
                        clearInterval(pollTimerRef.current);
                        pollTimerRef.current = null;
                        if (popupRef.current && !popupRef.current.closed) {
                            try {
                                popupRef.current.close();
                            } catch {
                                // ignore
                            }
                            popupRef.current = null;
                        }
                        setUpgradingPlan('');
                        toast.success('Thanh toán thành công! Gói dịch vụ đã được kích hoạt.');
                        await loadSubscription();
                        await loadDashboard();
                        return;
                    }

                    if (status === 'failed' || status === 'cancelled') {
                        clearInterval(pollTimerRef.current);
                        pollTimerRef.current = null;
                        if (popupRef.current && !popupRef.current.closed) {
                            try {
                                popupRef.current.close();
                            } catch {
                                // ignore
                            }
                            popupRef.current = null;
                        }
                        setUpgradingPlan('');
                        toast.warn('Giao dịch thanh toán chưa hoàn tất hoặc đã bị hủy.');
                        return;
                    }

                    if (isClosed && attempts > 4) {
                        clearInterval(pollTimerRef.current);
                        pollTimerRef.current = null;
                        setUpgradingPlan('');
                        return;
                    }

                    if (attempts >= maxAttempts) {
                        clearInterval(pollTimerRef.current);
                        pollTimerRef.current = null;
                        setUpgradingPlan('');
                    }
                } catch (pollErr) {
                    console.error('Polling payment status error:', pollErr);
                    if (attempts >= maxAttempts) {
                        clearInterval(pollTimerRef.current);
                        pollTimerRef.current = null;
                        setUpgradingPlan('');
                    }
                }
            }, 2500);
        } catch (error) {
            toast.error(error.message || 'Không thể tạo giao dịch thanh toán lúc này.');
            setUpgradingPlan('');
            if (error.status === 401) navigate('/teacher/login');
        }
    };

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
            toast.success('Đã sao chép link tham gia.');
        } catch (error) {
            toast.error(error.message || 'Không thể sao chép link tham gia lúc này.');
        }
    };

    return (
        <TeacherDashboardShell
            user={user}
            subscription={subscription}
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
                        {activeTab === 'questions' && (
                            <QuestionBankPanel
                                subscription={subscription}
                                subscriptionLoading={subscriptionLoading}
                                subscriptionError={subscriptionError}
                                onOpenBilling={() => setActiveTab('billing')}
                                onSubscriptionChange={setSubscription}
                                onRefreshSubscription={loadSubscription}
                            />
                        )}
                        {activeTab === 'quizzes' && (
                            <QuizPanel
                                initialQuizId={requestedQuizId}
                                initialAction={requestedAction}
                                onInitialActionHandled={() => setSearchParams({ tab: 'quizzes' }, { replace: true })}
                            />
                        )}
                        {activeTab === 'contributions' && <CommunityContributionPanel />}
                        {activeTab === 'results' && (
                            <ReportPanel
                                initialQuizId={requestedQuizId}
                                onInitialQuizHandled={() => setSearchParams({ tab: 'results' }, { replace: true })}
                            />
                        )}
                        {activeTab === 'billing' && (
                            <BillingPanel
                                plans={subscriptionPlans}
                                currentSubscription={subscription}
                                loading={plansLoading}
                                upgradingPlan={upgradingPlan}
                                onUpgrade={handleCreateZaloPayPayment}
                            />
                        )}
                        {activeTab === 'profile' && <ProfilePanel subscription={subscription} />}
        </TeacherDashboardShell>
    );
}
