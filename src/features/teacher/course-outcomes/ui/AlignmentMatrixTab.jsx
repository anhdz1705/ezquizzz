import { useCallback, useEffect, useState } from 'react';
import {
    AlertTriangle, CheckCircle, HelpCircle, Info,
    Layers, RefreshCw, Sparkles, Table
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
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748b' }}>
                <RefreshCw size={28} className="teacher-spin" style={{ margin: '0 auto 0.75rem' }} />
                <div>Đang tính toán ma trận chuẩn đầu ra và trọng số hữu hiệu...</div>
            </div>
        );
    }

    if (error || !alignment) {
        return (
            <div className="clo-alert clo-alert--danger">
                <AlertTriangle size={20} />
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

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
                <div>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.15rem', fontWeight: '700' }}>
                        Ma trận Tương thích Chuẩn đầu ra & Thành phần Đánh giá (Alignment Matrix)
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.875rem', color: '#64748b' }}>
                        Theo dõi mức độ bao phủ và trọng số hữu hiệu W_j của từng CLO qua toàn bộ kỳ học.
                    </p>
                </div>
                <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: '0.85rem', padding: '0.4rem 0.85rem' }}
                    onClick={loadAlignment}
                >
                    <RefreshCw size={14} style={{ marginRight: '6px' }} />
                    Cập nhật ma trận
                </button>
            </div>

            {/* Warnings callout */}
            {warnings.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.25rem' }}>
                    {warnings.map((w, idx) => (
                        <div
                            key={idx}
                            className={`clo-alert ${w.severity === 'error' ? 'clo-alert--danger' : 'clo-alert--warning'}`}
                            style={{ margin: 0 }}
                        >
                            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                            <div>
                                <strong>[{w.code}]</strong> {w.message}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Success state banner if zero warnings */}
            {warnings.length === 0 && clos.length > 0 && components.length > 0 && (
                <div className="clo-alert clo-alert--success" style={{ marginBottom: '1.25rem' }}>
                    <CheckCircle size={20} style={{ flexShrink: 0 }} />
                    <div>
                        <strong>Ma trận chuẩn đầu ra đạt chuẩn 100%!</strong> Mọi thành phần đánh giá đều được phân bổ đầy đủ và toàn bộ CLO đều có trọng số hữu hiệu xác định.
                    </div>
                </div>
            )}

            {/* Math Formula Card */}
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.85rem 1.25rem', marginBottom: '1.25rem', fontSize: '0.875rem', color: '#475569' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', color: '#1e293b', marginBottom: '0.25rem' }}>
                    <Info size={16} color="#3b82f6" />
                    Công thức Trọng số Hữu hiệu (Effective Weight):
                </div>
                <div>
                    Trọng số hữu hiệu của chuẩn <em>j</em> được tính bằng:{' '}
                    <code style={{ background: '#e2e8f0', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: '700', color: '#0f172a' }}>
                        W_j = Σ (w_k × p_k,j)
                    </code>{' '}
                    (trong đó <code>w_k</code> là trọng số thành phần đánh giá <em>k</em>, <code>p_k,j</code> là tỷ lệ thành phần <em>k</em> đo lường CLO <em>j</em>).
                </div>
            </div>

            {/* Matrix Table */}
            {clos.length === 0 || components.length === 0 ? (
                <div className="portal-empty-state" style={{ padding: '3rem 1.5rem', textAlign: 'center', background: '#fff', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                    <Table size={40} color="#94a3b8" style={{ margin: '0 auto 1rem' }} />
                    <h4 style={{ margin: '0 0 0.5rem 0' }}>Chưa đủ dữ liệu để lập ma trận</h4>
                    <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
                        Cần có ít nhất một Chuẩn đầu ra (CLO) và một Thành phần đánh giá để hiển thị ma trận tương thích.
                    </p>
                </div>
            ) : (
                <div className="clo-table-wrapper">
                    <table className="clo-table">
                        <thead>
                            <tr>
                                <th style={{ minWidth: '110px' }}>Chuẩn đầu ra</th>
                                <th style={{ minWidth: '90px' }}>Mức Bloom</th>
                                {components.map((comp) => (
                                    <th key={comp.id} style={{ textAlign: 'center', minWidth: '130px' }}>
                                        <div style={{ fontWeight: '700', color: '#0f172a' }}>{comp.name}</div>
                                        <div style={{ fontSize: '0.75rem', color: '#0284c7', fontWeight: '600' }}>
                                            w_k = {Number(comp.weight).toFixed(1)}%
                                        </div>
                                    </th>
                                ))}
                                <th style={{ textAlign: 'center', minWidth: '140px', background: '#f1f5f9' }}>
                                    <div style={{ fontWeight: '700', color: '#0369a1' }}>Trọng số Hữu hiệu (W_j)</div>
                                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Đóng góp vào HP</div>
                                </th>
                                <th style={{ textAlign: 'center', minWidth: '100px' }}>Đánh giá</th>
                            </tr>
                        </thead>
                        <tbody>
                            {clos.map((clo) => {
                                const summary = cloSummaries[clo.id] || {};
                                const effWeight = Number(summary.effectiveWeight || 0);
                                const isCovered = effWeight > 0;

                                return (
                                    <tr key={clo.id}>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <strong style={{ color: '#0369a1', fontFamily: 'monospace' }}>
                                                    {clo.code}
                                                </strong>
                                                {clo.is_core && (
                                                    <span className="clo-badge clo-badge--core">Cốt lõi</span>
                                                )}
                                            </div>
                                            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px', lineClamp: 1, display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden', maxWidth: '240px' }}>
                                                {clo.description}
                                            </div>
                                        </td>
                                        <td>
                                            {clo.bloom_level ? (
                                                <span className="clo-badge clo-badge--bloom" style={{ fontSize: '0.75rem' }}>
                                                    {clo.level_text || clo.bloom_level}
                                                </span>
                                            ) : (
                                                <span style={{ color: '#94a3b8' }}>-</span>
                                            )}
                                        </td>
                                        {components.map((comp) => {
                                            const cell = matrix[clo.id]?.[comp.id];
                                            const pct = cell?.percent ? Number(cell.percent) : 0;
                                            const cellEff = cell?.effectiveWeight ? Number(cell.effectiveWeight) : 0;

                                            return (
                                                <td
                                                    key={comp.id}
                                                    className={`clo-matrix-cell ${pct > 0 ? 'clo-matrix-cell--highlight' : 'clo-matrix-cell--empty'}`}
                                                >
                                                    {pct > 0 ? (
                                                        <div>
                                                            <div>{pct.toFixed(1)}%</div>
                                                            <div style={{ fontSize: '0.7rem', color: '#059669', fontWeight: 'normal' }}>
                                                                (+{cellEff.toFixed(2)}%)
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span>—</span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                        <td style={{ textAlign: 'center', background: '#f8fafc' }}>
                                            <strong style={{ fontSize: '1rem', color: isCovered ? '#0369a1' : '#dc2626' }}>
                                                {effWeight.toFixed(2)}%
                                            </strong>
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                            {isCovered ? (
                                                <span className="clo-badge clo-badge--active">Đã phủ</span>
                                            ) : (
                                                <span className="clo-badge clo-badge--core">Mồ côi</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot>
                            <tr style={{ background: '#f8fafc', fontWeight: '700', borderTop: '2px solid #cbd5e1' }}>
                                <td colSpan={2} style={{ textAlign: 'right', paddingRight: '1rem' }}>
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
                                                color: isValid ? '#166534' : '#dc2626',
                                                background: isValid ? '#f0fdf4' : '#fef2f2',
                                            }}
                                        >
                                            {totalPct.toFixed(1)}%
                                            {!isValid && <div style={{ fontSize: '0.7rem' }}>≠ 100%</div>}
                                        </td>
                                    );
                                })}
                                <td style={{ textAlign: 'center', background: '#e0f2fe', color: '#0369a1' }}>
                                    <strong style={{ fontSize: '1.05rem' }}>{totalEffectiveWeight.toFixed(1)}%</strong>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                    {Math.abs(totalEffectiveWeight - 100) < 0.01 ? (
                                        <span className="clo-badge clo-badge--active">100% Đạt</span>
                                    ) : (
                                        <span className="clo-badge clo-badge--core">Chưa cân</span>
                                    )}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            )}
        </div>
    );
}
