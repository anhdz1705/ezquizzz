import { Link } from 'react-router-dom';
import './PublicFooter.css';

const productLinks = [
    { to: '/features', label: 'Tính năng' },
    { to: '/pricing', label: 'Bảng giá' },
    { to: '/faq', label: 'FAQ' },
    { to: '/register', label: 'Đăng ký' },
];

const pageLinks = [
    { to: '/#about', label: 'Giới thiệu' },
    { to: '/#testimonials', label: 'Đánh giá' },
    { to: '/contact', label: 'Liên hệ' },
];

export default function PublicFooter({ className = '' }) {
    return (
        <footer className={`public-footer ${className}`.trim()}>
            <div className="public-footer__inner">
                <div className="public-footer__brand">
                    <Link to="/" className="public-footer__logo" aria-label="Về trang chủ">
                        <span>Q</span>
                        <strong>Quizz<span>Online</span></strong>
                    </Link>
                    <p>
                        Nền tảng tạo đề thi, giao bài tập và quản lý đánh giá trực tuyến cho giáo viên,
                        trung tâm và trường học.
                    </p>
                    <div className="public-footer__socials" aria-label="Mạng xã hội">
                        <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook">f</a>
                        <a href="https://tiktok.com" target="_blank" rel="noreferrer" aria-label="TikTok">♪</a>
                        <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube">▶</a>
                    </div>
                </div>

                <nav className="public-footer__col" aria-label="Sản phẩm">
                    <strong>Sản phẩm</strong>
                    {productLinks.map((link) => (
                        <Link key={link.to} to={link.to}>{link.label}</Link>
                    ))}
                </nav>

                <nav className="public-footer__col" aria-label="Trang">
                    <strong>Trang</strong>
                    {pageLinks.map((link) => (
                        <Link key={link.to} to={link.to}>{link.label}</Link>
                    ))}
                </nav>

                <div className="public-footer__col">
                    <strong>Liên hệ</strong>
                    <a href="tel:0969682900">0788 633 677</a>
                    <a href="mailto:contact@ezquizzz.vn">contact@ezquizzz.vn</a>
                    <span>TP. Đà Nẵng</span>
                </div>
            </div>

            <div className="public-footer__bottom">
                <span>© 2026 QuizzOnline. All rights reserved.</span>
                <div>
                    <Link to="/#about">Điều khoản</Link>
                    <Link to="/#about">Bảo mật</Link>
                </div>
            </div>
        </footer>
    );
}
