import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { BookOpenCheck, ChevronLeft, ChevronRight, Eye, Search, Sparkles } from 'lucide-react';
import * as adminApi from '@/features/admin/api';
import { formatNumber, formatDate } from '@/features/admin/shared/lib/format';
import { CommunityStatusBadge } from '@/features/admin/shared/ui/badges';
import { LoadingBlock, ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import CommunityContributionDetailModal from './CommunityContributionDetailModal';

export default function CommunityContributionsPanel({ onChanged }) {
    const [items, setItems] = useState([]);
    const [stats, setStats] = useState({ pending: 0, approved: 0, rejected: 0, withdrawn: 0 });
    const [filters, setFilters] = useState({ status: 'pending', search: '', page: 1 });
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [detail, setDetail] = useState({ open: false, data: null, loading: false });
    const [saving, setSaving] = useState(false);

    const loadContributions = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await adminApi.getAdminCommunityContributions({ ...filters, limit: 20 });
            setItems(result.data || []);
            setStats(result.stats || {});
            setPagination(result.pagination || { page: 1, totalPages: 1, total: 0 });
        } catch (loadError) {
            setError(loadError.message);
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        const timer = setTimeout(loadContributions, 220);
        return () => clearTimeout(timer);
    }, [loadContributions]);

    const updateFilter = (field, value) => {
        setFilters((current) => ({ ...current, [field]: value, page: 1 }));
    };

    const openDetail = async (item) => {
        setDetail({ open: true, data: item, loading: true });
        try {
            const result = await adminApi.getAdminCommunityContribution(item.id);
            setDetail({ open: true, data: result.data || item, loading: false });
        } catch (detailError) {
            toast.error(detailError.message);
            setDetail({ open: false, data: null, loading: false });
        }
    };

    const reviewContribution = async (action, adminNote) => {
        if (!detail.data?.id) return;
        setSaving(true);
        try {
            const result = action === 'approve'
                ? await adminApi.approveAdminCommunityContribution(
                    detail.data.id,
                    adminNote,
                    detail.data.community_submission_version
                )
                : await adminApi.rejectAdminCommunityContribution(detail.data.id, adminNote);
            toast.success(result.message || 'Đã xử lý quiz cộng đồng.');
            setDetail({ open: false, data: null, loading: false });
            await loadContributions();
            onChanged();
        } catch (reviewError) {
            toast.error(reviewError.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="admin-section admin-community-section">
            <div className="admin-community-filters" role="group" aria-label="Lọc quiz theo trạng thái">
                <button type="button" aria-pressed={filters.status === 'pending'} className={filters.status === 'pending' ? 'is-active' : ''} onClick={() => updateFilter('status', 'pending')}>
                    <span>Chờ duyệt</span><strong>{formatNumber(stats.pending)}</strong>
                </button>
                <button type="button" aria-pressed={filters.status === 'approved'} className={filters.status === 'approved' ? 'is-active' : ''} onClick={() => updateFilter('status', 'approved')}>
                    <span>Đang công khai</span><strong>{formatNumber(stats.approved)}</strong>
                </button>
                <button type="button" aria-pressed={filters.status === 'rejected'} className={filters.status === 'rejected' ? 'is-active' : ''} onClick={() => updateFilter('status', 'rejected')}>
                    <span>Cần chỉnh sửa</span><strong>{formatNumber(stats.rejected)}</strong>
                </button>
                <button type="button" aria-pressed={filters.status === 'all'} className={filters.status === 'all' ? 'is-active' : ''} onClick={() => updateFilter('status', 'all')}>
                    <span>Tất cả</span><strong>{formatNumber(Object.values(stats).reduce((sum, value) => sum + Number(value || 0), 0))}</strong>
                </button>
            </div>

            <div className="admin-toolbar admin-community-toolbar">
                <label className="admin-filter-field admin-community-filter--search">
                    <span>Tìm kiếm</span>
                    <span className="admin-search">
                        <Search size={16} />
                        <input
                            type="search"
                            value={filters.search}
                            onChange={(event) => updateFilter('search', event.target.value)}
                            placeholder="Tìm quiz, Giảng viên hoặc email..."
                        />
                    </span>
                </label>
            </div>

            {error ? (
                <ErrorBlock message={error} onRetry={loadContributions} />
            ) : loading ? (
                <LoadingBlock
                    label="Đang tải danh sách quiz cộng đồng..."
                    subLabel="Đang kiểm tra các đề thi chờ kiểm duyệt và đóng góp..."
                />
            ) : items.length ? (
                <>
                    <div className="admin-table-wrap">
                        <table className="admin-table admin-community-table">
                            <thead>
                                <tr>
                                    <th>Quiz</th>
                                    <th>Giảng viên</th>
                                    <th>Nội dung</th>
                                    <th>Trạng thái</th>
                                    <th>Ngày gửi</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((item) => (
                                    <tr key={item.id}>
                                        <td><div className="admin-community-quiz-cell"><strong>{item.title}</strong><span>{item.categoryName || 'Chưa phân loại'}</span></div></td>
                                        <td><div className="admin-community-teacher-cell"><strong>{item.teacherName}</strong><span>{item.teacherEmail}</span></div></td>
                                        <td><strong>{formatNumber(item.questionCount)} câu</strong><span className="admin-community-sub">{item.difficulty || 'medium'} · {item.duration || 0} phút</span></td>
                                        <td>
                                            <div className="admin-community-status-cell">
                                                <CommunityStatusBadge status={item.communityStatus} />
                                                {item.rewardGrantedAt && Number(item.rewardCredits) > 0 && (
                                                    <small><Sparkles size={11} /> +{formatNumber(item.rewardCredits)} credits</small>
                                                )}
                                            </div>
                                        </td>
                                        <td>{formatDate(item.submittedAt)}</td>
                                        <td>
                                            <button type="button" className="admin-icon-btn" onClick={() => openDetail(item)} title="Xem và kiểm duyệt" aria-label={`Xem quiz ${item.title}`}>
                                                <Eye size={15} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {pagination.totalPages > 1 && (
                        <div className="admin-pagination">
                            <button
                                type="button"
                                className="admin-btn admin-btn--secondary"
                                disabled={pagination.page <= 1}
                                onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
                            >
                                <ChevronLeft size={15} /> Trước
                            </button>
                            <span>Trang {formatNumber(pagination.page)} / {formatNumber(pagination.totalPages)} · {formatNumber(pagination.total)} quiz</span>
                            <button
                                type="button"
                                className="admin-btn admin-btn--secondary"
                                disabled={pagination.page >= pagination.totalPages}
                                onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
                            >
                                Sau <ChevronRight size={15} />
                            </button>
                        </div>
                    )}
                </>
            ) : (
                <EmptyBlock icon={BookOpenCheck} title="Không có quiz phù hợp" description="Quiz do Giảng viên gửi duyệt sẽ xuất hiện tại đây." />
            )}

            {detail.open && (
                <CommunityContributionDetailModal
                    detail={detail.data}
                    loading={detail.loading}
                    saving={saving}
                    onClose={() => setDetail({ open: false, data: null, loading: false })}
                    onReview={reviewContribution}
                />
            )}
        </section>
    );
}
