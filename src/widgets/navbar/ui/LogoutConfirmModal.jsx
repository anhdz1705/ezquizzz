/** Modal xác nhận đăng xuất (JSX giữ nguyên từ Navbar cũ). */
export default function LogoutConfirmModal({ onCancel, onConfirm }) {
    return (
        <div style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.4)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100
        }}>
            <div style={{
                background: '#fff',
                borderRadius: 16,
                padding: 24,
                width: '90%',
                maxWidth: 360,
                boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
                animation: 'fadeInUp 0.2s ease-out'
            }}>
                <h3 style={{ margin: '0 0 12px 0', fontSize: 22, fontWeight: 700, color: '#0f172a' }}>Xác nhận đăng xuất</h3>
                <p style={{ margin: '0 0 24px 0', fontSize: 14, color: '#64748b', lineHeight: 1.5 }}>
                    Bạn có chắc chắn muốn đăng xuất khỏi tài khoản hiện tại không?
                </p>
                <div style={{ display: 'flex', gap: 12 }}>
                    <button
                        onClick={onCancel}
                        className="modal-cancel-btn"
                        style={{
                            flex: 1,
                            padding: '10px 0',
                            borderRadius: 8,
                            border: '1px solid #e2e8f0',
                            background: '#fff',
                            color: '#475569',
                            fontWeight: 600,
                            cursor: 'pointer'
                        }}
                    >
                        Hủy bỏ
                    </button>
                    <button
                        onClick={onConfirm}
                        className="modal-confirm-btn"
                        style={{
                            flex: 1,
                            padding: '10px 0',
                            borderRadius: 8,
                            border: 'none',
                            background: '#ef4444',
                            color: '#fff',
                            fontWeight: 600,
                            cursor: 'pointer'
                        }}
                    >
                        Đăng xuất
                    </button>
                </div>
            </div>
        </div>
    );
}
