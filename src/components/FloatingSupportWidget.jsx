import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    ArrowUp,
    Headphones,
    HelpCircle,
    Mail,
    MessageCircle,
    Phone,
    X,
} from 'lucide-react';
import './FloatingSupportWidget.css';

const PUBLIC_SUPPORT_PATHS = ['/', '/features', '/pricing', '/faq', '/contact', '/tools/random-wheel'];

export default function FloatingSupportWidget() {
    const { pathname } = useLocation();
    const [open, setOpen] = useState(false);
    const shouldShow = PUBLIC_SUPPORT_PATHS.includes(pathname);

    useEffect(() => {
        setOpen(false);
    }, [pathname]);

    if (!shouldShow) return null;

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setOpen(false);
    };

    return (
        <div className={`floating-support ${open ? 'is-open' : ''}`}>
            {open && (
                <div className="floating-support__panel" role="menu" aria-label="Hỗ trợ nhanh">
                    <div className="floating-support__header">
                        <div>
                            <strong>Hỗ trợ nhanh</strong>
                            <span>Chọn kênh phù hợp</span>
                        </div>
                        <button type="button" onClick={() => setOpen(false)} aria-label="Đóng hỗ trợ">
                            <X size={16} />
                        </button>
                    </div>

                    <a className="floating-support__item" href="tel:0788633677">
                        <span><Phone size={17} /></span>
                        <div>
                            <strong>Gọi ngay</strong>
                            <small>0788 633 677</small>
                        </div>
                    </a>

                    <a className="floating-support__item" href="https://zalo.me/0788633677" target="_blank" rel="noreferrer">
                        <span><MessageCircle size={17} /></span>
                        <div>
                            <strong>Zalo</strong>
                            <small>Trao đổi nhanh</small>
                        </div>
                    </a>

                    <Link className="floating-support__item" to="/contact">
                        <span><Mail size={17} /></span>
                        <div>
                            <strong>Liên hệ</strong>
                            <small>Gửi yêu cầu tư vấn</small>
                        </div>
                    </Link>

                    <Link className="floating-support__item" to="/faq">
                        <span><HelpCircle size={17} /></span>
                        <div>
                            <strong>FAQ</strong>
                            <small>Câu hỏi thường gặp</small>
                        </div>
                    </Link>

                    <button className="floating-support__item" type="button" onClick={scrollToTop}>
                        <span><ArrowUp size={17} /></span>
                        <div>
                            <strong>Lên đầu trang</strong>
                            <small>Quay lại phần trên</small>
                        </div>
                    </button>
                </div>
            )}

            <button
                type="button"
                className="floating-support__toggle"
                onClick={() => setOpen((current) => !current)}
                aria-label={open ? 'Đóng hỗ trợ nhanh' : 'Mở hỗ trợ nhanh'}
                aria-expanded={open}
            >
                {open ? <X size={24} /> : <Headphones size={25} />}
            </button>
        </div>
    );
}
