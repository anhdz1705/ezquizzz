import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    getTeacherRequests, approveTeacherRequest, rejectTeacherRequest,
} from '../../services/teacherRequestService';

const STATUS_CONFIG = {
    pending: { label: 'Ch�? duyệt', color: '#f59e0b', bg: '#fef3c7', icon: '�?�' },
    approved: { label: '�?ã duyệt', color: '#10b981', bg: '#d1fae5', icon: '✅' },
    rejected: { label: '�?ã từ chối', color: '#ef4444', bg: '#fee2e2', icon: '�?�' },
};

export default function AdminTeacherRequests() {
    const [requests, setRequests] = useState([]);
    const [filter, setFilter] = useState('all');
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [reviewNote, setReviewNote] = useState('');
    const [actionType, setActionType] = useState(null);

    useEffect(() => { loadRequests(); }, []);

    const loadRequests = () => {
        setRequests(getTeacherRequests().sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt)));
    };

    const filtered = filter === 'all' ? requests : requests.filter(r => r.status === filter);
    const counts = {
        all: requests.length,
        pending: requests.filter(r => r.status === 'pending').length,
        approved: requests.filter(r => r.status === 'approved').length,
        rejected: requests.filter(r => r.status === 'rejected').length,
    };

    const handleAction = () => {
        if (!selectedRequest || !actionType) return;
        try {
            if (actionType === 'approve') approveTeacherRequest(selectedRequest.id, reviewNote);
            else rejectTeacherRequest(selectedRequest.id, reviewNote);
            loadRequests();
            setSelectedRequest(null); setReviewNote(''); setActionType(null);
        } catch (err) { alert(err.message); }
    };

    const openAction = (req, type) => { setSelectedRequest(req); setActionType(type); setReviewNote(''); };

    const formatDate = (iso) => {
        if (!iso) return '—';
        return new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div style={{ minHeight: 'calc(100vh - 72px)', fontFamily: "'Inter', sans-serif", background: '#f8fafc' }}>
            <div style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 24px' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <Link to="/admin/dashboard" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none', transition: 'color 0.15s' }}
                                onMouseEnter={e => e.currentTarget.style.color = '#3E65FE'}
                                onMouseLeave={e => e.currentTarget.style.color = '#94a3b8'}
                            >�? Dashboard</Link>
                        </div>
                        <h1 style={{ fontSize: 22, fontWeight: 800, color: '#1a1a2e', margin: 0 }}>Quản lý yêu cầu Giảng viên</h1>
                        <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>Xem xét và phê duyệt yêu cầu cấp tài khoản giảng viên</p>
                    </div>
                    {counts.pending > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', borderRadius: 10, background: '#fef3c7', border: '1px solid #fde68a' }}>
                            <span style={{ fontSize: 16 }}>�?�</span>
                            <span style={{ fontSize: 13, fontWeight: 600, color: '#92400e' }}>{counts.pending} yêu cầu đang ch�? duyệt</span>
                        </div>
                    )}
                </div>

                {/* Filter tabs */}
                <div style={{ display: 'flex', gap: 4, marginBottom: 20, background: '#fff', borderRadius: 12, padding: 4, border: '1px solid #e2e8f0', width: 'fit-content' }}>
                    {[
                        { key: 'all', label: 'Tất cả' },
                        { key: 'pending', label: 'Ch�? duyệt' },
                        { key: 'approved', label: '�?ã duyệt' },
                        { key: 'rejected', label: '�?ã từ chối' },
                    ].map(tab => (
                        <button key={tab.key} onClick={() => setFilter(tab.key)} style={{
                            padding: '8px 18px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                            border: 'none', cursor: 'pointer', fontFamily: "'Inter', sans-serif",
                            background: filter === tab.key ? '#3E65FE' : 'transparent',
                            color: filter === tab.key ? '#fff' : '#64748b', transition: 'all 0.15s',
                        }}>
                            {tab.label}
                            <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 700, padding: '1px 7px', borderRadius: 6,
                                background: filter === tab.key ? 'rgba(255,255,255,0.2)' : '#f1f5f9',
                                color: filter === tab.key ? '#fff' : '#94a3b8',
                            }}>{counts[tab.key]}</span>
                        </button>
                    ))}
                </div>

                {/* Request list */}
                {filtered.length === 0 ? (
                    <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0', padding: '60px 24px', textAlign: 'center' }}>
                        <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
                        <p style={{ fontSize: 15, color: '#94a3b8', fontWeight: 500 }}>Không có yêu cầu nào</p>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {filtered.map(req => {
                            const status = STATUS_CONFIG[req.status];
                            return (
                                <div key={req.id} style={{
                                    background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0',
                                    padding: '20px 24px', transition: 'box-shadow 0.2s',
                                }}
                                    onMouseEnter={e => e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.04)'}
                                    onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                            <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'linear-gradient(135deg, #3E65FE, #D23CFF)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 15 }}>{req.fullName.charAt(0)}</div>
                                            <div>
                                                <div style={{ fontSize: 15, fontWeight: 700, color: '#1a1a2e' }}>{req.fullName}</div>
                                                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 1 }}>{req.email}</div>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <span style={{ fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 6, color: status.color, background: status.bg }}>{status.icon} {status.label}</span>
                                            <span style={{ fontSize: 11, color: '#94a3b8' }}>{formatDate(req.submittedAt)}</span>
                                        </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px 20px', marginBottom: 14, padding: '14px 16px', borderRadius: 10, background: '#f8fafc' }}>
                                        {[
                                            { label: '�?ơn vị', value: req.institution },
                                            { label: 'Khoa/Bộ môn', value: req.department },
                                            { label: 'Chức danh', value: req.title },
                                            { label: 'Mã GV', value: req.employeeId || '—' },
                                            { label: 'S�?T', value: req.phone },
                                        ].map((item, i) => (
                                            <div key={i}>
                                                <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>{item.label}: </span>
                                                <span style={{ fontSize: 12, color: '#1a1a2e', fontWeight: 500 }}>{item.value}</span>
                                            </div>
                                        ))}
                                    </div>

                                    <div style={{ marginBottom: req.status === 'pending' ? 14 : (req.reviewNote ? 14 : 0) }}>
                                        <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8' }}>Lý do: </span>
                                        <span style={{ fontSize: 13, color: '#4a4a68', lineHeight: 1.5 }}>{req.reason}</span>
                                    </div>

                                    {req.reviewNote && (
                                        <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: req.status === 'pending' ? 14 : 0, background: req.status === 'approved' ? '#f0fdf4' : '#fef2f2', border: `1px solid ${req.status === 'approved' ? '#bbf7d0' : '#fecaca'}` }}>
                                            <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8' }}>Ghi chú duyệt: </span>
                                            <span style={{ fontSize: 12, color: '#4a4a68' }}>{req.reviewNote}</span>
                                            {req.reviewedAt && (<span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 8 }}>({formatDate(req.reviewedAt)})</span>)}
                                        </div>
                                    )}

                                    {req.status === 'pending' && (
                                        <div style={{ display: 'flex', gap: 8, paddingTop: 2 }}>
                                            <button onClick={() => openAction(req, 'approve')} style={{
                                                display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 18px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                                                background: '#10b981', color: '#fff', border: 'none', cursor: 'pointer', transition: 'all 0.15s', fontFamily: "'Inter', sans-serif",
                                            }}
                                                onMouseEnter={e => e.currentTarget.style.background = '#059669'}
                                                onMouseLeave={e => e.currentTarget.style.background = '#10b981'}
                                            >
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12" /></svg>
                                                Phê duyệt
                                            </button>
                                            <button onClick={() => openAction(req, 'reject')} style={{
                                                display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 18px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                                                background: '#fff', color: '#ef4444', border: '1px solid #fecaca', cursor: 'pointer', transition: 'all 0.15s', fontFamily: "'Inter', sans-serif",
                                            }}
                                                onMouseEnter={e => e.currentTarget.style.background = '#fef2f2'}
                                                onMouseLeave={e => e.currentTarget.style.background = '#fff'}
                                            >
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                                                Từ chối
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Action Modal */}
            {selectedRequest && actionType && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
                    onClick={(e) => { if (e.target === e.currentTarget) { setSelectedRequest(null); setActionType(null); } }}
                >
                    <div style={{ background: '#fff', borderRadius: 16, padding: '28px 28px 24px', width: '100%', maxWidth: 460, boxShadow: '0 20px 60px rgba(0,0,0,0.15)', animation: 'scaleIn 0.2s ease' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                            <div style={{ width: 40, height: 40, borderRadius: 10, background: actionType === 'approve' ? '#d1fae5' : '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
                                {actionType === 'approve' ? '✅' : '�?�'}
                            </div>
                            <div>
                                <h3 style={{ fontSize: 16, fontWeight: 700, color: '#1a1a2e', margin: 0 }}>
                                    {actionType === 'approve' ? 'Phê duyệt yêu cầu' : 'Từ chối yêu cầu'}
                                </h3>
                                <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>{selectedRequest.fullName} — {selectedRequest.email}</p>
                            </div>
                        </div>

                        <div style={{ marginBottom: 16 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>
                                Ghi chú {actionType === 'reject' && <span style={{ color: '#ef4444' }}>*</span>}
                            </label>
                            <textarea value={reviewNote} onChange={e => setReviewNote(e.target.value)}
                                placeholder={actionType === 'approve' ? 'VD: �?ã xác minh thông tin, cấp quy�?n giảng viên...' : 'VD: Thông tin không đầy đủ, vui lòng bổ sung...'}
                                rows={3}
                                style={{ width: '100%', padding: '11px 14px', fontSize: 14, color: '#1a1a2e', border: '1px solid #d1d5db', borderRadius: 10, outline: 'none', fontFamily: "'Inter', sans-serif", boxSizing: 'border-box', resize: 'vertical', minHeight: 70, lineHeight: 1.5, transition: 'border-color 0.2s, box-shadow 0.2s' }}
                                onFocus={e => { e.target.style.borderColor = '#3E65FE'; e.target.style.boxShadow = '0 0 0 3px rgba(62,101,254,0.1)'; }}
                                onBlur={e => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; }}
                            />
                        </div>

                        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                            <button onClick={() => { setSelectedRequest(null); setActionType(null); }} style={{
                                padding: '10px 20px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                                background: '#fff', color: '#64748b', border: '1px solid #e2e8f0', cursor: 'pointer', fontFamily: "'Inter', sans-serif",
                            }}>Hủy</button>
                            <button onClick={handleAction} disabled={actionType === 'reject' && !reviewNote.trim()} style={{
                                padding: '10px 20px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                                color: '#fff', border: 'none', cursor: 'pointer', fontFamily: "'Inter', sans-serif",
                                background: actionType === 'approve' ? '#10b981' : '#ef4444',
                                opacity: (actionType === 'reject' && !reviewNote.trim()) ? 0.5 : 1, transition: 'opacity 0.15s',
                            }}>
                                {actionType === 'approve' ? 'Xác nhận duyệt' : 'Xác nhận từ chối'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}


