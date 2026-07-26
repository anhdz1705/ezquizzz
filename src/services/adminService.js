// Facade tạm thời — toàn bộ API admin đã chuyển sang feature API (ARCH-011).
// Barrel giữ nguyên bề mặt module cho consumer chưa repoint; xóa ở PR cleanup cuối.
export { getAdminDashboard } from '../features/admin/overview/api/overviewApi';
export { getAdminUsers, updateAdminUserStatus } from '../features/admin/users/api/usersApi';
export {
    getAdminCategories,
    createAdminCategory,
    updateAdminCategory,
    deleteAdminCategory,
} from '../features/admin/categories/api/categoriesApi';
export {
    getAdminCommunityContributions,
    getAdminCommunityContribution,
    approveAdminCommunityContribution,
    rejectAdminCommunityContribution,
} from '../features/admin/community-moderation/api/moderationApi';
export {
    getAdminPaymentSummary,
    getAdminPayments,
    getAdminPaymentDetail,
} from '../features/admin/payments/api/paymentsApi';
