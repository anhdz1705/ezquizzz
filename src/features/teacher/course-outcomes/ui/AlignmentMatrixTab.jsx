import { useCallback, useEffect, useState } from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    Grid,
    HelpCircle,
    Info,
    Layers,
    Loader2,
    RefreshCw,
    Table,
    Target,
} from 'lucide-react';
import * as api from '@/features/teacher/api';

export default function AlignmentMatrixTab({ course, canManageSyllabus, onSwitchTab }) {
    const courseId = course?.id;
    const canManage = canManageSyllabus !== undefined ? Boolean(canManageSyllabus) : course?.can_manage_syllabus !== false;
    const [loading, setLoading] = useState(true);
    const [alignment, setAlignment] = useState(null);
    const [error, setError] = useState('');
    const [showFormula, setShowFormula] = useState(false);
    const [mobileView, setMobileView] = useState('breakdown'); // 'breakdown' | 'matrix'

    const loadAlignment = useCallback(async () => {
        if (!courseId) return;
        setLoading(true);
        setError('');
        try {
            const res = await api.getCourseAlignment(courseId);
            setAlignment(res.alignment);
        } catch (err) {
            setError(err.message || 'Không thể tải ma trận tương thích.');
        } finally {
            setLoading(false);
        }
    }, [courseId]);

    useEffect(() => {
        loadAlignment();
    }, [loadAlignment]);

    if (loading) {
        return (
            <div className="portal-empty-state clo-empty-state" style={{ minHeight: '300px' }}>
                <Loader2 size={30} className="teacher-spin clo-empty-icon" />
                <h4>Đang tính toán ma trận trọng số...</h4>
                <p>Tổng hợp tỷ trọng đóng góp và kiểm tra độ bao phủ của các chuẩn đầu ra.</p>
            </div>
        );
    }

    if (error || !alignment) {
        return (
            <div className="clo-alert clo-alert--danger" style={{ marginTop: '1rem' }}>
                <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                <div>{error || 'Không có dữ liệu ma trận.'}</div>
            </div>
        );
    }

    const {
        clos = [],
        components = [],
        matrix = {},
        cloSummaries = {},
        componentSummaries = {},
        warnings = [],
    } = alignment;

    const totalEffectiveWeight = Object.values(cloSummaries).reduce(
        (acc, item) => acc + (Number(item.effectiveWeight) || 0),
        0
    );

    const uncoveredClos = clos.filter((c) => {
        const summary = cloSummaries[c.id];
        return Number(summary?.effectiveWeight || 0) <= 0;
    });
    const coveredClosCount = clos.length - uncoveredClos.length;
    const totalClosCount = clos.length;
    const coveragePercent = totalClosCount > 0 ? Math.round((coveredClosCount / totalClosCount) * 100) : 0;
    const totalCompWeight = components.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);

    // Gom nhóm cảnh báo thành các ý ngắn gọn, bỏ mã lỗi kỹ thuật [CMP-02-TOTAL-WEIGHT], [CLO-MOCOI]
    const friendlyNotices = [];
    if (Math.abs(totalCompWeight - 100) >= 0.01) {
        friendlyNotices.push(
            `Tổng trọng số các thành phần mới đạt ${totalCompWeight.toFixed(0)}% (cần đủ 100%)`
        );
    }
    if (uncoveredClos.length > 0) {
        friendlyNotices.push(
            `Chưa gán điểm đánh giá cho ${uncoveredClos.length} chuẩn đầu ra (${uncoveredClos.map((c) => c.code).join(', ')})`
        );
    }
    // Các cảnh báo khác (ví dụ thành phần chưa phân bổ đủ 100%)
    warnings.forEach((w) => {
        if (w.code !== 'CMP-02-TOTAL-WEIGHT' && w.code !== 'CLO-MOCOI') {
            friendlyNotices.push(w.message);
        }
    });

    return (
        <div className="clo-tab-pane">
            {/* Slim Control & Summary Strip */}
            <div className="clo-slim-toolbar">
                <div className="clo-slim-toolbar__left">
                    <span className="clo-slim-toolbar__title">
                        Ma trận phân bổ Chuẩn đầu ra × Thành phần điểm
                    </span>
                    <div className="clo-slim-toolbar__badges">
                        <span className={`clo-slim-pill ${coveragePercent === 100 ? 'is-success' : 'is-warning'}`}>
                            Bao phủ: {coveredClosCount}/{totalClosCount} CLO ({coveragePercent}%)
                        </span>
                        <span className={`clo-slim-pill ${Math.abs(totalEffectiveWeight - 100) < 0.01 ? 'is-success' : 'is-warning'}`}>
                            Tổng tích lũy: {totalEffectiveWeight.toFixed(1)}% / 100%
                        </span>
                        <span className="clo-slim-pill">
                            {components.length} thành phần điểm
                        </span>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                        type="button"
                        className="clo-btn-compact-secondary"
                        onClick={() => setShowFormula((prev) => !prev)}
                        title="Xem giải thích cách tính tỷ trọng đóng góp"
                    >
                        <Info size={13} />
                        <span>{showFormula ? 'Ẩn cách tính' : 'Cách tính'}</span>
                    </button>

                    <button
                        type="button"
                        className="clo-btn-compact-secondary"
                        onClick={loadAlignment}
                        title="Tính toán lại dữ liệu mới nhất"
                    >
                        <RefreshCw size={13} />
                        <span>Làm mới</span>
                    </button>
                </div>
            </div>

            {/* Gộp toàn bộ cảnh báo thành 1 thanh nhắc nhở thân thiện duy nhất */}
            {friendlyNotices.length > 0 && (
                <div className="clo-alert clo-alert--warning clo-alert--compact-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                        <AlertTriangle size={15} style={{ flexShrink: 0, color: '#d97706' }} />
                        <span>
                            <strong>Cần hoàn thiện:</strong> {friendlyNotices.join(' • ')}.
                        </span>
                    </div>
                    {onSwitchTab && canManage && (
                        <button
                            type="button"
                            className="clo-inline-link-btn"
                            onClick={() => onSwitchTab('components')}
                        >
                            Điều chỉnh thành phần điểm →
                        </button>
                    )}
                </div>
            )}

            {/* Collapsible Explainer Card */}
            {showFormula && (
                <div className="clo-formula-banner-compact">
                    <div className="clo-formula-banner-compact__content">
                        <Info size={14} style={{ color: '#2563eb', flexShrink: 0 }} />
                        <span>
                            <strong>Cách tính tỷ trọng đóng góp vào học phần:</strong> Mỗi ô bằng <code>(Trọng số thành phần × Tỷ lệ phân bổ CLO) / 100</code>. Tổng các thành phần cộng lại bằng 100% điểm học phần.
                        </span>
                    </div>
                </div>
            )}

            {/* Mobile View Switcher (chỉ hiện trên màn hình mobile <= 768px) */}
            {clos.length > 0 && components.length > 0 && (
                <div className="clo-matrix-mobile-switcher clo-mobile-only">
                    <button
                        type="button"
                        className={`clo-tab-compact-btn ${mobileView === 'breakdown' ? 'is-active' : ''}`}
                        onClick={() => setMobileView('breakdown')}
                    >
                        <Layers size={13} /> Thẻ chi tiết CLO
                    </button>
                    <button
                        type="button"
                        className={`clo-tab-compact-btn ${mobileView === 'matrix' ? 'is-active' : ''}`}
                        onClick={() => setMobileView('matrix')}
                    >
                        <Grid size={13} /> Bảng ma trận 2D
                    </button>
                </div>
            )}

            {/* Mobile Cards Breakdown View (Mặc định hiển thị trên mobile <= 768px) */}
            {clos.length > 0 && components.length > 0 && mobileView === 'breakdown' && (
                <div className="clo-matrix-mobile-cards clo-mobile-only">
                    {clos.map((clo) => {
                        const summary = cloSummaries[clo.id] || {};
                        const effWeight = Number(summary.effectiveWeight || 0);
                        const isCovered = effWeight > 0;

                        return (
                            <div key={clo.id} className="clo-matrix-mobile-card">
                                <div className="clo-matrix-mobile-card__head">
                                    <div className="clo-code-wrapper">
                                        <span className="clo-code-pill clo-code-pill--lg">{clo.code}</span>
                                        {clo.is_core && <span className="clo-core-badge">Cốt lõi</span>}
                                        <span className={`clo-status-tag ${isCovered ? 'is-active' : 'is-archived'}`}>
                                            {isCovered ? '✓ Đã gán' : 'Chưa gán'}
                                        </span>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <span style={{ fontSize: '10.5px', color: '#64748b', display: 'block' }}>Đóng góp HP</span>
                                        <strong style={{ fontSize: '15px', color: isCovered ? '#0284c7' : '#dc2626' }}>
                                            {effWeight.toFixed(1)}%
                                        </strong>
                                    </div>
                                </div>

                                <p className="clo-matrix-mobile-card__desc">
                                    {clo.description}
                                </p>

                                <div className="clo-progress-track" style={{ height: '5px', marginBottom: '10px' }}>
                                    <div
                                        className={`clo-progress-bar ${isCovered ? 'is-success' : 'is-danger'}`}
                                        style={{ width: `${Math.min(effWeight, 100)}%` }}
                                    />
                                </div>

                                <div className="clo-matrix-mobile-breakdown">
                                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.02em', display: 'block', marginBottom: '6px' }}>
                                        Phân bổ từ các thành phần:
                                    </span>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        {components.map((comp) => {
                                            const cell = matrix[clo.id]?.[comp.id];
                                            const pct = cell?.percent ? Number(cell.percent) : 0;
                                            const cellEff = cell?.effectiveWeight ? Number(cell.effectiveWeight) : 0;

                                            return (
                                                <div key={comp.id} className="clo-matrix-mobile-comp-row">
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        <span style={{ fontWeight: 600, color: '#1e293b', fontSize: '12px' }}>{comp.name}</span>
                                                        <span className="clo-comp-mini-tag">{Number(comp.weight).toFixed(0)}%</span>
                                                    </div>
                                                    <div>
                                                        {pct > 0 ? (
                                                            <span style={{ fontSize: '12px', fontWeight: 700, color: '#059669' }}>
                                                                {pct.toFixed(0)}% <small style={{ color: '#047857' }}>(+{cellEff.toFixed(1)}%)</small>
                                                            </span>
                                                        ) : (
                                                            <span style={{ fontSize: '12px', color: '#cbd5e1' }}>—</span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Matrix Table: Horizontal scrollable with sticky frozen first column */}
            {clos.length === 0 || components.length === 0 ? (
                <div className="portal-empty-state clo-empty-state">
                    <Table size={40} className="clo-empty-icon" />
                    <h4>Chưa đủ dữ liệu để lập ma trận</h4>
                    <p>Cần có ít nhất một Chuẩn đầu ra (CLO) và một Thành phần điểm để hiển thị bảng phân bổ trọng số.</p>
                </div>
            ) : (
                <div className={`clo-matrix-scroll-wrapper ${mobileView === 'breakdown' ? 'clo-desktop-only' : ''}`}>
                    <table className="clo-matrix-table" aria-label="Ma trận chuẩn đầu ra và thành phần đánh giá">
                        <thead>
                            <tr>
                                <th className="clo-matrix-col-sticky">
                                    Chuẩn đầu ra (CLO)
                                </th>
                                <th style={{ minWidth: '95px', textAlign: 'center' }}>Bậc Bloom</th>
                                {components.map((comp) => (
                                    <th key={comp.id} style={{ minWidth: '145px', textAlign: 'center' }}>
                                        <div className="clo-matrix-comp-header">
                                            <span className="clo-matrix-comp-title">{comp.name}</span>
                                            <span className="clo-matrix-comp-weight-chip">
                                                Trọng số: {Number(comp.weight).toFixed(0)}%
                                            </span>
                                        </div>
                                    </th>
                                ))}
                                <th style={{ minWidth: '150px', textAlign: 'center', background: '#eff6ff' }}>
                                    <div className="clo-matrix-eff-header">
                                        <span className="clo-matrix-eff-title">Tỷ trọng HP</span>
                                        <span className="clo-matrix-eff-sub">Đóng góp tổng kết</span>
                                    </div>
                                </th>
                                <th style={{ minWidth: '110px', textAlign: 'center' }}>Trạng thái</th>
                            </tr>
                        </thead>
                        <tbody>
                            {clos.map((clo) => {
                                const summary = cloSummaries[clo.id] || {};
                                const effWeight = Number(summary.effectiveWeight || 0);
                                const isCovered = effWeight > 0;

                                return (
                                    <tr key={clo.id}>
                                        <td className="clo-matrix-col-sticky">
                                            <div className="clo-matrix-clo-cell">
                                                <div className="clo-code-wrapper">
                                                    <span className="clo-code-pill">{clo.code}</span>
                                                    {clo.is_core && (
                                                        <span className="clo-core-badge">Cốt lõi</span>
                                                    )}
                                                </div>
                                                <div className="clo-matrix-clo-desc" title={clo.description}>
                                                    {clo.description}
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                            <span className="clo-bloom-tag clo-bloom-tag--default">
                                                {clo.level_text || clo.bloom_level || '—'}
                                            </span>
                                        </td>
                                        {components.map((comp) => {
                                            const cell = matrix[clo.id]?.[comp.id];
                                            const pct = cell?.percent ? Number(cell.percent) : 0;
                                            const cellEff = cell?.effectiveWeight ? Number(cell.effectiveWeight) : 0;

                                            return (
                                                <td key={comp.id} style={{ textAlign: 'center' }}>
                                                    {pct > 0 ? (
                                                        <div className="clo-matrix-active-cell">
                                                            <span className="clo-matrix-cell-pct">{pct.toFixed(0)}%</span>
                                                            <span className="clo-matrix-cell-eff" title="Đóng góp vào điểm học phần">
                                                                (+{cellEff.toFixed(1)}% môn)
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className="clo-matrix-empty-cell">—</span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                        <td style={{ textAlign: 'center', background: '#f8fafc' }}>
                                            <div className="clo-matrix-wj-cell">
                                                <span
                                                    className="clo-matrix-wj-val"
                                                    style={{ color: isCovered ? '#0284c7' : '#94a3b8' }}
                                                >
                                                    {effWeight.toFixed(1)}%
                                                </span>
                                                <div className="clo-matrix-mini-track">
                                                    <div
                                                        className="clo-matrix-mini-bar"
                                                        style={{ width: `${Math.min(effWeight, 100)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                            <span className={`clo-status-tag ${isCovered ? 'is-active' : 'is-archived'}`}>
                                                {isCovered ? '✓ Đã gán' : 'Chưa gán'}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot>
                            <tr>
                                <td className="clo-matrix-col-sticky" style={{ fontWeight: '700', color: '#334155' }}>
                                    Tổng phân bổ theo cột:
                                </td>
                                <td style={{ textAlign: 'center', color: '#94a3b8' }}>—</td>
                                {components.map((comp) => {
                                    const compSum = componentSummaries[comp.id];
                                    const totalPct = Number(compSum?.totalPercent || 0);
                                    const isValid = Math.abs(totalPct - 100) < 0.01;

                                    return (
                                        <td key={comp.id} style={{ textAlign: 'center' }}>
                                            {isValid ? (
                                                <div className="clo-matrix-footer-valid">
                                                    <strong>{totalPct.toFixed(0)}%</strong>
                                                    <small>✓ Đủ</small>
                                                </div>
                                            ) : (
                                                <div className="clo-matrix-footer-invalid">
                                                    <strong>{totalPct.toFixed(0)}%</strong>
                                                    <small>≠ 100%</small>
                                                </div>
                                            )}
                                        </td>
                                    );
                                })}
                                <td style={{ textAlign: 'center', background: '#eff6ff' }}>
                                    <div className="clo-matrix-footer-total">
                                        <strong style={{ fontSize: '14px', color: '#1d4ed8' }}>
                                            {totalEffectiveWeight.toFixed(1)}%
                                        </strong>
                                        <span className="clo-matrix-total-badge">
                                            {Math.abs(totalEffectiveWeight - 100) < 0.01 ? 'Đủ 100%' : 'Chưa đủ'}
                                        </span>
                                    </div>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                    <span
                                        className={`clo-status-tag ${
                                            Math.abs(totalEffectiveWeight - 100) < 0.01 ? 'is-active' : 'is-archived'
                                        }`}
                                    >
                                        {Math.abs(totalEffectiveWeight - 100) < 0.01 ? '✓ Cân đối' : 'Chưa đủ'}
                                    </span>
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            )}
        </div>
    );
}

