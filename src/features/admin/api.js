// Facade tạm thời — toàn bộ API admin đã chuyển sang feature API (ARCH-011).
// Barrel giữ nguyên bề mặt module cho consumer chưa repoint; xóa ở PR cleanup cuối.
export { getAdminDashboard } from './overview/api/overviewApi';
export {
    getAdminUsers,
    updateAdminUserStatus,
    createAdminUser,
    resetAdminUserPassword,
    downloadStudentTemplateExcel,
    previewStudentImportExcel,
    executeStudentImport,
    downloadStudentVouchersExcel,
} from './users/api/usersApi';
export {
    getAdminCategories,
    createAdminCategory,
    updateAdminCategory,
    deleteAdminCategory,
} from './categories/api/categoriesApi';
export {
    getAdminCommunityContributions,
    getAdminCommunityContribution,
    approveAdminCommunityContribution,
    rejectAdminCommunityContribution,
} from './community-moderation/api/moderationApi';
export {
    getAdminPaymentSummary,
    getAdminPayments,
    getAdminPaymentDetail,
} from './payments/api/paymentsApi';
