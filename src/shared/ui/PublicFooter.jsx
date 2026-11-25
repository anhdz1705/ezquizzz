import { Link } from 'react-router-dom';
import './PublicFooter.css';

const productLinks = [
    { to: '/features', label: 'Tính năng khảo thí OBE' },
    { to: '/#deployment-models', label: 'Mô hình vận hành phòng thi' },
    { to: '/faq', label: 'Quy chế & Hỏi đáp (FAQ)' },
    { to: '/contact', label: 'Hỗ trợ kỹ thuật Khảo thí' },
];

const portalLinks = [
    { to: '/login', label: 'Cổng Sinh viên' },
    { to: '/teacher/login', label: 'Cổng Giảng viên' },
    { to: '/admin/login', label: 'Cổng Quản trị viên' },
    { to: '/#about', label: 'Giới thiệu chuẩn CLO' },
];

export default function PublicFooter({ className = '' }) {
    const handleAnchorClick = (e, to) => {
        if (to && to.includes('#')) {
            const hash = to.split('#')[1];
            if (window.location.pathname === '/') {
                const elem = document.getElementById(hash);
                if (elem) {
                    e.preventDefault();
                    elem.scrollIntoView({ behavior: 'smooth' });
                }
            }
        }
    };
    return (
        <footer className={`public-footer ${className}`.trim()}>
            <div className="public-footer__inner">
                <div className="public-footer__brand">
                    <Link to="/" className="public-footer__logo" aria-label="Về trang chủ">
                        <span>EZ</span>
                        <strong>EZ<span>Quizz</span></strong>
                    </Link>
                    <p>
                        Hệ thống tổ chức thi trắc nghiệm trực tuyến và đo lường chuẩn đầu ra môn học (CLO / OBE)
                        dành cho Trường Đại học, Khoa và Bộ môn.
                    </p>
                    <div className="public-footer__socials" aria-label="Mạng xã hội">
                        <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook">f</a>
                        <a href="https://tiktok.com" target="_blank" rel="noreferrer" aria-label="TikTok">♪</a>
                        <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube">▶</a>
                    </div>
                </div>

                <nav className="public-footer__col" aria-label="Khảo thí & Công cụ">
                    <strong>Khảo thí & Tiện ích</strong>
                    {productLinks.map((link) => (
                        <Link key={link.to} to={link.to} onClick={(e) => handleAnchorClick(e, link.to)}>{link.label}</Link>
                    ))}
                </nav>

                <nav className="public-footer__col" aria-label="Cổng truy cập">
                    <strong>Cổng đăng nhập</strong>
                    {portalLinks.map((link) => (
                        <Link key={link.to} to={link.to}>{link.label}</Link>
                    ))}
                </nav>

                <div className="public-footer__col">
                    <strong>Phòng Khảo thí</strong>
                    <a href="tel:0788633677">0788 633 677</a>
                    <a href="mailto:contact@ezquizz.vn">contact@ezquizz.vn</a>
                    <span>Đảm bảo chất lượng & Khảo thí</span>
                </div>
            </div>

            <div className="public-footer__bottom">
                <span>© 2026 EZQuizz - Hệ thống Khảo thí & Chuẩn đầu ra Đại học. All rights reserved.</span>
                <div>
                    <Link to="/#about">Quy chế thi</Link>
                    <Link to="/#about">Bảo mật dữ liệu</Link>
                </div>
            </div>
        </footer>
    );
}
