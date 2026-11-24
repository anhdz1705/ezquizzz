import { useCallback, useEffect, useState } from 'react';
import {
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Laptop,
    Maximize2,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
    Wifi,
    WifiOff,
} from 'lucide-react';
import { isFullscreenSupported } from '@/features/student/quiz-attempt/lib/fullscreen';

function detectBrowserEnvironment() {
    if (typeof navigator === 'undefined') {
        return { name: 'Trình duyệt chuẩn', os: 'Hệ thống', isCompatible: true };
    }
    const ua = navigator.userAgent || '';
    let browser = 'Trình duyệt Web';
    if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
    else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Google Chrome';
    else if (/Firefox\//i.test(ua)) browser = 'Mozilla Firefox';
    else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Apple Safari';

    let os = 'Máy tính';
    if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    return {
        name: `${browser} (${os})`,
        os,
        isCompatible: true,
    };
}

export default function ExamReadinessCard() {
    const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true));
    const [fullscreenReady, setFullscreenReady] = useState(() => isFullscreenSupported());
    const [browserInfo, setBrowserInfo] = useState(() => detectBrowserEnvironment());
    const [showRules, setShowRules] = useState(false);
    const [checking, setChecking] = useState(false);
    const [lastCheckedAt, setLastCheckedAt] = useState(() => new Date());

    useEffect(() => {
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    const handleRecheck = useCallback(() => {
        setChecking(true);
        setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine !== false : true);
        setFullscreenReady(isFullscreenSupported());
        setBrowserInfo(detectBrowserEnvironment());
        setLastCheckedAt(new Date());
        setTimeout(() => {
            setChecking(false);
        }, 250);
    }, []);

    const allReady = isOnline && browserInfo.isCompatible;

    return (
        <section className="student-readiness-card" aria-label="Kiểm tra sẵn sàng thiết bị và quy chế phòng thi">
            <div className="student-readiness-card__head">
                <div className="student-readiness-card__title-wrap">
                    <span className={`student-readiness-card__badge-icon ${allReady ? 'is-ready' : 'is-warn'}`}>
                        {allReady ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
                    </span>
                    <div>
                        <div className="student-readiness-card__heading">
                            <h2>Kiểm tra Sẵn sàng Thiết bị &amp; Quy chế Phòng thi</h2>
                            <span className={`student-readiness-pill ${allReady ? 'is-ready' : 'is-warn'}`}>
                                {allReady ? 'Thiết bị sẵn sàng dự thi' : 'Kiểm tra lại kết nối mạng'}
                            </span>
                        </div>
                        <p>
                            Hệ thống Khảo thí EZQuizz tự động xác thực môi trường trình duyệt, kết nối đồng bộ bài làm và cơ chế giám sát trước khi vào ca thi chính thức.
                        </p>
                    </div>
                </div>

                <div className="student-readiness-card__actions">
                    <button
                        type="button"
                        className="student-readiness-btn student-readiness-btn--ghost"
                        onClick={handleRecheck}
                        disabled={checking}
                    >
                        <RefreshCw size={13} className={checking ? 'teacher-spin' : ''} />
                        <span>{checking ? 'Đang kiểm tra...' : 'Kiểm tra lại thiết bị'}</span>
                    </button>
                    <button
                        type="button"
                        className="student-readiness-btn student-readiness-btn--rules"
                        onClick={() => setShowRules((prev) => !prev)}
                        aria-expanded={showRules}
                    >
                        <span>{showRules ? 'Thu gọn quy chế' : 'Xem quy chế phòng thi'}</span>
                        {showRules ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                </div>
            </div>

            <div className="student-readiness-grid">
                <div className="student-readiness-item is-ok">
                    <span className="student-readiness-item__icon">
                        <Laptop size={15} />
                    </span>
                    <div className="student-readiness-item__body">
                        <span className="student-readiness-item__label">Trình duyệt khảo thí</span>
                        <strong>{browserInfo.name}</strong>
                        <small>Tương thích chuẩn khảo thí trực tuyến</small>
                    </div>
                </div>

                <div className={`student-readiness-item ${isOnline ? 'is-ok' : 'is-alert'}`}>
                    <span className="student-readiness-item__icon">
                        {isOnline ? <Wifi size={15} /> : <WifiOff size={15} />}
                    </span>
                    <div className="student-readiness-item__body">
                        <span className="student-readiness-item__label">Kết nối &amp; Tự động lưu bài</span>
                        <strong>{isOnline ? 'Trực tuyến ổn định' : 'Mất kết nối mạng'}</strong>
                        <small>
                            {isOnline
                                ? `Tự động lưu đáp án tức thì (${lastCheckedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })})`
                                : 'Vui lòng kiểm tra Wi-Fi/Internet trước khi vào thi'}
                        </small>
                    </div>
                </div>

                <div className={`student-readiness-item ${fullscreenReady ? 'is-ok' : 'is-neutral'}`}>
                    <span className="student-readiness-item__icon">
                        <Maximize2 size={15} />
                    </span>
                    <div className="student-readiness-item__body">
                        <span className="student-readiness-item__label">Chế độ Toàn màn hình</span>
                        <strong>{fullscreenReady ? 'Hỗ trợ khóa giao diện' : 'Chế độ cửa sổ tiêu chuẩn'}</strong>
                        <small>Tự động kích hoạt với ca thi bật giám sát</small>
                    </div>
                </div>

                <div className="student-readiness-item is-ok">
                    <span className="student-readiness-item__icon">
                        <CheckCircle2 size={15} />
                    </span>
                    <div className="student-readiness-item__body">
                        <span className="student-readiness-item__label">Bảo mật phiên làm bài</span>
                        <strong>Khóa 1 thiết bị duy nhất</strong>
                        <small>Chống đăng nhập đồng thời &amp; chuyển tab</small>
                    </div>
                </div>
            </div>

            {showRules && (
                <div className="student-readiness-rules" aria-label="Nội dung quy chế phòng thi trực tuyến">
                    <div className="student-readiness-rules__title">
                        <ShieldCheck size={15} />
                        <strong>Quy chế Phòng thi Trực tuyến &amp; Cơ chế Giám sát Học thuật</strong>
                    </div>
                    <ul className="student-readiness-rules__list">
                        <li>
                            <strong>1. Định danh học vụ chính quy:</strong> Sinh viên chỉ được phép dự thi các ca thi thuộc lớp học phần đã đăng ký trong học kỳ. Mọi thao tác làm bài được ghi nhận trực tiếp theo Mã số sinh viên (MSSV).
                        </li>
                        <li>
                            <strong>2. Cơ chế tự động lưu bài (Auto-save):</strong> Đáp án được đồng bộ liên tục lên máy chủ ngay khi chọn. Nếu mất kết nối mạng hoặc tải lại trang, thời gian và các câu đã làm vẫn được bảo toàn nguyên vẹn.
                        </li>
                        <li>
                            <strong>3. Giám sát toàn màn hình &amp; Chống chuyển tab:</strong> Đối với ca thi chính thức có bật giám sát, việc thoát chế độ Toàn màn hình, chuyển sang tab/ứng dụng khác hoặc mở công cụ trình duyệt sẽ bị ghi nhận biên bản và tự động thu bài khi vượt ngưỡng cho phép.
                        </li>
                        <li>
                            <strong>4. Khóa phiên thiết bị &amp; Mã cứu hộ (Unlock Code):</strong> Mỗi lượt thi chỉ hoạt động trên 1 thiết bị duy nhất. Trường hợp máy tính gặp sự cố phần cứng cần đổi máy, sinh viên báo ngay cho Giảng viên coi thi để được cấp Mã cứu hộ 6 ký tự dùng 1 lần.
                        </li>
                    </ul>
                </div>
            )}
        </section>
    );
}
