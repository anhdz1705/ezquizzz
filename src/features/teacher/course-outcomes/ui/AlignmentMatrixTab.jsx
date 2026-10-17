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

export default function AlignmentMatrixTab({ course }) {
    const courseId = course?.id;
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
                <h4>Đang tính toán ma trận tương thích...</h4>
                <p>Tổng hợp trọng số hữu hiệu W_j và kiểm tra độ bao phủ của toàn bộ chuẩn đầu ra.</p>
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

    const coveredClosCount = clos.filter((c) => {
        const summary = cloSummaries[c.id];
        return Number(summary?.effectiveWeight || 0) > 0;
    }).length;
    const totalClosCount = clos.length;
    const coveragePercent = totalClosCount > 0 ? Math.round((coveredClosCount / totalClosCount) * 100) : 0;
    const isMatrixBalanced = Math.abs(totalEffectiveWeight - 100) < 0.01 && warnings.length === 0;

    return (
        <div className="clo-tab-pane">
            {/* Header Control Strip: Clean title + quick actions */}
            <div className="clo-subtab-toolbar">
                <div className="clo-subtab-toolbar__intro">
                    <Grid size={18} className="clo-subtab-icon" />
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <h3 className="clo-subtab-title" style={{ margin: 0 }}>
                                Ma trận Tương thích Chuẩn đầu ra & Đánh giá
                            </h3>
                            {isMatrixBalanced ? (
                                <span className="clo-kpi-card__badge clo-kpi-card__badge--success">
                                    ✓ Đạt chuẩn 100%
                                </span>
                            ) : (
                                <span className="clo-kpi-card__badge clo-kpi-card__badge--warning">
                                    ⚠️ Cần cân bằng lại
                                </span>
                            )}
                        </div>
                        <p className="clo-subtab-desc" style={{ marginTop: '2px' }}>
                            Phân bổ 2 chiều giữa Chuẩn đầu ra (CLO) và Thành phần đánh giá để tính trọng số hữu hiệu W_j.
                        </p>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                        type="button"
                        className="clo-btn-compact-secondary"
                        onClick={() => setShowFormula((prev) => !prev)}
                        title="Xem giải thích công thức W_j"
                    >
                        <Info size={13} />
                        <span>{showFormula ? 'Ẩn công thức' : 'Công thức W_j'}</span>
                    </button>

                    <button
                        type="button"
                        className="clo-btn-compact-secondary"
                        onClick={loadAlignment}
                        title="Tính toán lại dữ liệu mới nhất"
                    >
                        <RefreshCw size={13} />
                        <span>Tính lại</span>
                    </button>
                </div>
            </div>

            {/* Warnings list if any */}
            {warnings.length > 0 && (
                <div className="clo-warnings-list" style={{ marginBottom: '12px' }}>
                    {warnings.map((w, idx) => (
                        <div
                            key={idx}
                            className={`clo-alert ${w.severity === 'error' ? 'clo-alert--danger' : 'clo-alert--warning'}`}
                        >
                            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                            <div>
                                <strong>[{w.code}]</strong> {w.message}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Collapsible Explainer Card */}
            {showFormula && (
                <div className="clo-formula-banner-compact">
                    <div className="clo-formula-banner-compact__content">
                        <Info size={14} style={{ color: '#2563eb', flexShrink: 0 }} />
                        <span>
                            Công thức trọng số hữu hiệu: <strong className="clo-formula-tag">W_j = Σ (w_k × p_k,j)</strong>
                        </span>
                        <span style={{ color: '#64748b' }}>
                            (<code>w_k</code>: tỷ trọng thành phần <em>k</em>, <code>p_k,j</code>: tỷ lệ đo lường CLO <em>j</em>)
                        </span>
                    </div>
                </div>
            )}

            {/* 3 Modern KPI Metric Cards */}
            <div className="clo-kpi-grid">
                {/* KPI 1: CLO Coverage */}
                <div className="clo-kpi-card">
                    <div className="clo-kpi-card__icon clo-kpi-card__icon--blue">
                        <Target size={18} />
                    </div>
                    <div className="clo-kpi-card__body">
                        <span className="clo-kpi-card__label">Độ bao phủ CLO</span>
                        <div className="clo-kpi-card__value-row">
                            <span className="clo-kpi-card__value">
                                {coveredClosCount}/{totalClosCount}
                            </span>
                            <span
                                className={`clo-kpi-card__badge ${
                                    coveragePercent === 100 ? 'clo-kpi-card__badge--success' : 'clo-kpi-card__badge--warning'
                                }`}
                            >
                                {coveragePercent}%
                            </span>
                        </div>
                        <div className="clo-kpi-card__hint">
                            {coveredClosCount === totalClosCount
                                ? 'Toàn bộ CLO đều có bài đánh giá'
                                : `Có ${totalClosCount - coveredClosCount} CLO chưa được gán`}
                        </div>
                    </div>
                </div>

                {/* KPI 2: Total Effective Weight */}
                <div className="clo-kpi-card">
                    <div
                        className={`clo-kpi-card__icon ${
                            isMatrixBalanced ? 'clo-kpi-card__icon--green' : 'clo-kpi-card__icon--amber'
                        }`}
                    >
                        <CheckCircle2 size={18} />
                    </div>
                    <div className="clo-kpi-card__body">
                        <span className="clo-kpi-card__label">Tổng trọng số W_j</span>
                        <div className="clo-kpi-card__value-row">
                            <span className="clo-kpi-card__value">{totalEffectiveWeight.toFixed(1)}%</span>
                            <span
                                className={`clo-kpi-card__badge ${
                                    Math.abs(totalEffectiveWeight - 100) < 0.01
                                        ? 'clo-kpi-card__badge--success'
                                        : 'clo-kpi-card__badge--warning'
                                }`}
                            >
                                {Math.abs(totalEffectiveWeight - 100) < 0.01 ? '100% Cân' : 'Lệch'}
                            </span>
                        </div>
                        <div className="clo-kpi-card__hint">Tổng điểm tích lũy học phần</div>
                    </div>
                </div>

                {/* KPI 3: Components Count & Weight */}
                <div className="clo-kpi-card">
                    <div className="clo-kpi-card__icon clo-kpi-card__icon--purple">
                        <Layers size={18} />
                    </div>
                    <div className="clo-kpi-card__body">
                        <span className="clo-kpi-card__label">Thành phần đánh giá</span>
                        <div className="clo-kpi-card__value-row">
                            <span className="clo-kpi-card__value">{components.length} cột</span>
                            <span className="clo-kpi-card__badge clo-kpi-card__badge--success">
                                Σ w_k: {components.reduce((sum, c) => sum + (Number(c.weight) || 0), 0).toFixed(0)}%
                            </span>
                        </div>
                        <div className="clo-kpi-card__hint">Phân bổ thường xuyên & định kỳ</div>
                    </div>
                </div>
            </div>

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
                                            {isCovered ? '✓ Đã phủ' : '⚠️ Mồ côi'}
                                        </span>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <span style={{ fontSize: '10.5px', color: '#64748b', display: 'block' }}>Trọng số W_j</span>
                                        <strong style={{ fontSize: '15px', color: isCovered ? '#0284c7' : '#dc2626' }}>
                                            {effWeight.toFixed(2)}%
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
                                                        <span className="clo-comp-mini-tag">w_k={Number(comp.weight).toFixed(0)}%</span>
                                                    </div>
                                                    <div>
                                                        {pct > 0 ? (
                                                            <span style={{ fontSize: '12px', fontWeight: 700, color: '#059669' }}>
                                                                {pct.toFixed(1)}% <small style={{ color: '#047857' }}>(+{cellEff.toFixed(2)}%)</small>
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
                    <p>Cần có ít nhất một Chuẩn đầu ra (CLO) và một Thành phần đánh giá để hiển thị ma trận tương thích.</p>
                </div>
            ) : (
                <div className={`clo-matrix-scroll-wrapper ${mobileView === 'breakdown' ? 'clo-desktop-only' : ''}`}>
                    <table className="clo-matrix-table" aria-label="Ma trận chuẩn đầu ra và thành phần đánh giá">
                        <thead>
                            <tr>
                                <th className="clo-matrix-col-sticky" style={{ minWidth: '260px', maxWidth: '300px' }}>
                                    Chuẩn đầu ra (CLO)
                                </th>
                                <th style={{ minWidth: '95px', textAlign: 'center' }}>Mức Bloom</th>
                                {components.map((comp) => (
                                    <th key={comp.id} style={{ minWidth: '145px', textAlign: 'center' }}>
                                        <div className="clo-matrix-comp-header">
                                            <span className="clo-matrix-comp-title">{comp.name}</span>
                                            <span className="clo-matrix-comp-weight-chip">
                                                w_k = {Number(comp.weight).toFixed(1)}%
                                            </span>
                                        </div>
                                    </th>
                                ))}
                                <th style={{ minWidth: '160px', textAlign: 'center', background: '#eff6ff' }}>
                                    <div className="clo-matrix-eff-header">
                                        <span className="clo-matrix-eff-title">Trọng số W_j</span>
                                        <span className="clo-matrix-eff-sub">Đóng góp vào HP</span>
                                    </div>
                                </th>
                                <th style={{ minWidth: '110px', textAlign: 'center' }}>Bao phủ</th>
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
                                                            <span className="clo-matrix-cell-pct">{pct.toFixed(1)}%</span>
                                                            <span className="clo-matrix-cell-eff" title="Đóng góp vào điểm học phần">
                                                                (+{cellEff.toFixed(2)}%)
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
                                                    style={{ color: isCovered ? '#0284c7' : '#dc2626' }}
                                                >
                                                    {effWeight.toFixed(2)}%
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
                                                {isCovered ? '✓ Đã phủ' : '⚠️ Mồ côi'}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot>
                            <tr>
                                <td className="clo-matrix-col-sticky" style={{ fontWeight: '700', color: '#334155' }}>
                                    Tổng tỷ lệ phân bổ (Σ p_k,j):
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
                                                    <strong>{totalPct.toFixed(1)}%</strong>
                                                    <small>✓ Đủ</small>
                                                </div>
                                            ) : (
                                                <div className="clo-matrix-footer-invalid">
                                                    <strong>{totalPct.toFixed(1)}%</strong>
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
                                            {Math.abs(totalEffectiveWeight - 100) < 0.01 ? '100% Chuẩn' : 'Chưa cân'}
                                        </span>
                                    </div>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                    <span
                                        className={`clo-status-tag ${
                                            Math.abs(totalEffectiveWeight - 100) < 0.01 ? 'is-active' : 'is-archived'
                                        }`}
                                    >
                                        {Math.abs(totalEffectiveWeight - 100) < 0.01 ? '✓ Đạt' : '⚠️ Lệch'}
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

