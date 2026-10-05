import { useCallback, useEffect, useState } from 'react';
import {
    AlertTriangle,
    CheckCircle,
    Grid,
    Info,
    Loader2,
    RefreshCw,
    Table,
} from 'lucide-react';
import * as api from '@/features/teacher/api';

export default function AlignmentMatrixTab({ course }) {
    const courseId = course?.id;
    const [loading, setLoading] = useState(true);
    const [alignment, setAlignment] = useState(null);
    const [error, setError] = useState('');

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

    const isMatrixBalanced = Math.abs(totalEffectiveWeight - 100) < 0.01 && warnings.length === 0;

    return (
        <div className="clo-tab-pane">
            {/* Header Toolbar */}
            <div className="clo-subtab-toolbar">
                <div className="clo-subtab-toolbar__intro">
                    <Grid size={18} className="clo-subtab-icon" />
                    <div>
                        <h3 className="clo-subtab-title">
                            Ma trận Tương thích Chuẩn đầu ra & Đánh giá (Alignment Matrix)
                        </h3>
                        <p className="clo-subtab-desc">
                            Theo dõi mức độ bao phủ và trọng số hữu hiệu W_j của từng CLO trong toàn khóa học.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="teacher-btn-secondary"
                    onClick={loadAlignment}
                >
                    <RefreshCw size={14} />
                    Tính toán lại
                </button>
            </div>

            {/* Warnings Alert */}
            {warnings.length > 0 && (
                <div className="clo-warnings-list">
                    {warnings.map((w, idx) => (
                        <div
                            key={idx}
                            className={`clo-alert ${w.severity === 'error' ? 'clo-alert--danger' : 'clo-alert--warning'}`}
                        >
                            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                            <div>
                                <strong>[{w.code}]</strong> {w.message}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Success State Banner */}
            {isMatrixBalanced && clos.length > 0 && components.length > 0 && (
                <div className="clo-alert clo-alert--success">
                    <CheckCircle size={18} style={{ flexShrink: 0 }} />
                    <div>
                        <strong>Ma trận chuẩn đầu ra đạt chuẩn 100%!</strong> Tất cả thành phần đánh giá đều được phân bổ đầy đủ và toàn bộ CLO đều được bao phủ với trọng số hữu hiệu xác định.
                    </div>
                </div>
            )}

            {/* Formula Explainer Card */}
            <div className="clo-formula-card">
                <div className="clo-formula-card__title">
                    <Info size={15} />
                    <span>Công thức Trọng số Hữu hiệu (Effective Weight):</span>
                </div>
                <p className="clo-formula-card__text">
                    Trọng số hữu hiệu của chuẩn <em>j</em> được tính bằng:{' '}
                    <code className="clo-formula-code">W_j = Σ (w_k × p_k,j)</code>{' '}
                    trong đó <code>w_k</code> là trọng số thành phần đánh giá <em>k</em>, và <code>p_k,j</code> là tỷ lệ thành phần <em>k</em> đo lường CLO <em>j</em>.
                </p>
            </div>

            {/* Matrix Table */}
            {clos.length === 0 || components.length === 0 ? (
                <div className="portal-empty-state clo-empty-state">
                    <Table size={40} className="clo-empty-icon" />
                    <h4>Chưa đủ dữ liệu để lập ma trận</h4>
                    <p>Cần có ít nhất một Chuẩn đầu ra (CLO) và một Thành phần đánh giá để hiển thị ma trận tương thích.</p>
                </div>
            ) : (
                <div className="qbank-table-container qbank-table-container--questions">
                    <table className="qbank-table qbank-table--questions clo-table-modern clo-table-matrix" aria-label="Ma trận chuẩn đầu ra">
                        <thead>
                            <tr>
                                <th style={{ minWidth: '120px' }}>Chuẩn đầu ra</th>
                                <th style={{ minWidth: '90px' }}>Mức Bloom</th>
                                {components.map((comp) => (
                                    <th key={comp.id} style={{ textAlign: 'center', minWidth: '130px' }}>
                                        <div className="clo-th-comp-name">{comp.name}</div>
                                        <div className="clo-th-comp-weight">
                                            w_k = {Number(comp.weight).toFixed(1)}%
                                        </div>
                                    </th>
                                ))}
                                <th style={{ textAlign: 'center', minWidth: '140px', background: '#f8fafc' }}>
                                    <div style={{ color: '#0369a1', fontWeight: '700' }}>Trọng số W_j</div>
                                    <div style={{ fontSize: '11px', color: '#64748b' }}>Đóng góp vào HP</div>
                                </th>
                                <th style={{ textAlign: 'center', minWidth: '100px' }}>Bao phủ</th>
                            </tr>
                        </thead>
                        <tbody>
                            {clos.map((clo) => {
                                const summary = cloSummaries[clo.id] || {};
                                const effWeight = Number(summary.effectiveWeight || 0);
                                const isCovered = effWeight > 0;

                                return (
                                    <tr key={clo.id} className="qbank-question-row">
                                        <td>
                                            <div className="clo-code-wrapper">
                                                <span className="clo-code-pill">{clo.code}</span>
                                                {clo.is_core && (
                                                    <span className="clo-core-badge">Cốt lõi</span>
                                                )}
                                            </div>
                                            <p className="clo-matrix-desc-preview">
                                                {clo.description}
                                            </p>
                                        </td>
                                        <td>
                                            <span className="clo-bloom-tag clo-bloom-tag--default">
                                                {clo.level_text || clo.bloom_level || '—'}
                                            </span>
                                        </td>
                                        {components.map((comp) => {
                                            const cell = matrix[clo.id]?.[comp.id];
                                            const pct = cell?.percent ? Number(cell.percent) : 0;
                                            const cellEff = cell?.effectiveWeight ? Number(cell.effectiveWeight) : 0;

                                            return (
                                                <td
                                                    key={comp.id}
                                                    style={{ textAlign: 'center' }}
                                                    className={pct > 0 ? 'clo-matrix-cell--active' : 'clo-matrix-cell--empty'}
                                                >
                                                    {pct > 0 ? (
                                                        <div className="clo-matrix-cell-val">
                                                            <strong>{pct.toFixed(1)}%</strong>
                                                            <small>(+{cellEff.toFixed(2)}%)</small>
                                                        </div>
                                                    ) : (
                                                        <span className="clo-matrix-dash">—</span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                        <td style={{ textAlign: 'center', background: '#f8fafc' }}>
                                            <strong style={{ fontSize: '14px', color: isCovered ? '#0284c7' : '#dc2626' }}>
                                                {effWeight.toFixed(2)}%
                                            </strong>
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                            <span className={`clo-status-tag ${isCovered ? 'is-active' : 'is-archived'}`}>
                                                {isCovered ? 'Đã phủ' : 'Mồ côi'}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot>
                            <tr className="clo-matrix-tfoot-row">
                                <td colSpan={2} style={{ textAlign: 'right', fontWeight: '700', color: '#334155' }}>
                                    Tổng tỷ lệ phân bổ thành phần (Σ p_k,j):
                                </td>
                                {components.map((comp) => {
                                    const compSum = componentSummaries[comp.id];
                                    const totalPct = Number(compSum?.totalPercent || 0);
                                    const isValid = Math.abs(totalPct - 100) < 0.01;

                                    return (
                                        <td
                                            key={comp.id}
                                            style={{
                                                textAlign: 'center',
                                                fontWeight: '700',
                                                color: isValid ? '#166534' : '#dc2626',
                                                background: isValid ? '#f0fdf4' : '#fef2f2',
                                            }}
                                        >
                                            <div>{totalPct.toFixed(1)}%</div>
                                            {!isValid && <small style={{ fontSize: '10px' }}>≠ 100%</small>}
                                        </td>
                                    );
                                })}
                                <td style={{ textAlign: 'center', background: '#eff6ff', color: '#1d4ed8' }}>
                                    <strong style={{ fontSize: '15px' }}>{totalEffectiveWeight.toFixed(1)}%</strong>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                    <span className={`clo-status-tag ${Math.abs(totalEffectiveWeight - 100) < 0.01 ? 'is-active' : 'is-archived'}`}>
                                        {Math.abs(totalEffectiveWeight - 100) < 0.01 ? '100% Đạt' : 'Chưa cân'}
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
