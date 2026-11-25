import { Link, useLocation } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import {
    ArrowRight,
    Award,
    BarChart3,
    BookOpen,
    CheckCircle2,
    GraduationCap,
    Lock,
    School,
    ShieldCheck,
    Sparkles,
} from 'lucide-react';
import AutoQuizFlow from '@/shared/ui/AutoQuizFlow';
import PublicFooter from '@/shared/ui/PublicFooter';

/* -- Typed text effect ----------------------------------- */
function TypedText({ words, period = 2200 }) {
    const [text, setText] = useState('');
    const [wordIdx, setWordIdx] = useState(0);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        const current = words[wordIdx % words.length];
        const speed = deleting ? 35 : 70;
        const timer = setTimeout(() => {
            if (!deleting) {
                setText(current.substring(0, text.length + 1));
                if (text.length + 1 === current.length) setTimeout(() => setDeleting(true), period);
            } else {
                setText(current.substring(0, text.length - 1));
                if (text.length === 0) {
                    setDeleting(false);
                    setWordIdx((p) => p + 1);
                }
            }
        }, speed);
        return () => clearTimeout(timer);
    }, [text, deleting, wordIdx, words, period]);

    return (
        <span>
            {text}
            <span style={{ borderRight: '3px solid #3E65FE', marginLeft: 1, animation: 'blink .7s infinite' }}>&#8203;</span>
        </span>
    );
}

/* -- Scroll reveal hook ---------------------------------- */
function useReveal(threshold = 0.15) {
    const ref = useRef(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const obs = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setVisible(true);
                    obs.unobserve(el);
                }
            },
            { threshold }
        );
        obs.observe(el);
        return () => obs.disconnect();
    }, [threshold]);

    return [ref, visible];
}

/* Reusable reveal wrapper */
function Reveal({ children, delay = 0, direction = 'up', style = {} }) {
    const [ref, visible] = useReveal(0.12);
    const transforms = {
        up: 'translateY(40px)',
        down: 'translateY(-30px)',
        left: 'translateX(50px)',
        right: 'translateX(-50px)',
    };

    return (
        <div
            ref={ref}
            style={{
                ...style,
                opacity: visible ? 1 : 0,
                transform: visible ? 'none' : transforms[direction],
                transition: `opacity 0.7s ease ${delay}s, transform 0.7s ease ${delay}s`,
            }}
        >
            {children}
        </div>
    );
}

/* -- Count-up animation (scroll-triggered) ------------ */
function CountUp({ target, suffix = '' }) {
    const ref = useRef(null);
    const [count, setCount] = useState(0);
    const hasRun = useRef(false);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;

        const obs = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting && !hasRun.current) {
                    hasRun.current = true;
                    const duration = 1500;
                    const start = performance.now();
                    const step = (now) => {
                        const progress = Math.min((now - start) / duration, 1);
                        const eased = 1 - Math.pow(1 - progress, 3);
                        setCount(Math.round(eased * target));
                        if (progress < 1) requestAnimationFrame(step);
                    };
                    requestAnimationFrame(step);
                    obs.unobserve(el);
                }
            },
            { threshold: 0.3 }
        );

        obs.observe(el);
        return () => obs.disconnect();
    }, [target]);

    return (
        <span ref={ref}>
            {count}
            {suffix}
        </span>
    );
}

/* Gradient text helper */
const grad = {
    backgroundImage: 'linear-gradient(90deg,#3E65FE,#D23CFF)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
};

export default function LandingPage() {
    const location = useLocation();

    useEffect(() => {
        if (location.hash) {
            const id = location.hash.replace('#', '');
            const elem = document.getElementById(id);
            if (elem) {
                setTimeout(() => elem.scrollIntoView({ behavior: 'smooth' }), 100);
            }
        }
    }, [location.hash]);

    return (
        <div style={{ fontFamily: "'Inter', sans-serif", color: '#1a1a2e', background: '#fff', overflowX: 'hidden' }}>
            {/* -------- HERO SECTION -------- */}
            <section style={{ background: 'linear-gradient(170deg, #f0f4ff 0%, #fff 55%, #faf5ff 100%)', padding: '56px 0 72px' }}>
                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px', display: 'flex', alignItems: 'center', gap: 48, flexWrap: 'wrap' }}>
                    {/* Left Column */}
                    <div style={{ flex: '1 1 480px', minWidth: 300 }}>
                        <Reveal delay={0}>
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    background: 'linear-gradient(90deg, #3E65FE, #D23CFF)',
                                    borderRadius: 50,
                                    padding: 1,
                                }}
                            >
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        background: '#fff',
                                        borderRadius: 50,
                                        padding: '6px 18px',
                                    }}
                                >
                                    <span
                                        className="live-pulse-dot"
                                        style={{
                                            width: 8,
                                            height: 8,
                                            borderRadius: '50%',
                                            backgroundColor: '#10b981',
                                            display: 'inline-block',
                                        }}
                                    />
                                    <span style={{ fontSize: 12, fontWeight: 700, ...grad }}>
                                        Nền tảng Khảo thí & Chuẩn đầu ra CLO / OBE Đại học
                                    </span>
                                </span>
                            </span>
                        </Reveal>

                        <Reveal delay={0.1}>
                            <h1 style={{ fontSize: 'clamp(28px, 3.8vw, 44px)', fontWeight: 800, lineHeight: 1.18, margin: '22px 0 0' }}>
                                <span style={{ display: 'block' }}>Chuẩn mực & thông minh trong</span>
                                <span
                                    style={{
                                        display: 'block',
                                        margin: '4px 0',
                                        ...grad,
                                        minHeight: 'clamp(34px, 4.4vw, 52px)',
                                    }}
                                >
                                    <TypedText words={['đánh giá chuẩn đầu ra CLO', 'tổ chức thi trực tuyến an toàn', 'tối ưu ngân hàng câu hỏi AI']} />
                                </span>
                                <span style={{ display: 'block' }}>giáo dục đại học</span>
                            </h1>
                        </Reveal>

                        <Reveal delay={0.25}>
                            <div style={{ width: 72, height: 4, borderRadius: 4, background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', margin: '22px 0' }} />
                        </Reveal>

                        <Reveal delay={0.3}>
                            <p style={{ fontSize: 15, color: '#4a4a68', lineHeight: 1.75, maxWidth: 480, margin: '0 0 22px' }}>
                                Giải pháp khảo thí toàn diện cho Trường Đại học, Khoa và Bộ môn: Tích hợp công nghệ AI biên soạn đề thi,
                                tổ chức phòng thi trực tuyến chống gian lận, và đo lường chuẩn đầu ra môn học (CLO) theo kiểm định quốc tế OBE.
                            </p>
                        </Reveal>

                        {/* Badges / Accreditation Highlights */}
                        <Reveal delay={0.35}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
                                {[
                                    { icon: Award, label: 'Chuẩn kiểm định OBE / AUN-QA' },
                                    { icon: ShieldCheck, label: 'Giám sát ca thi bảo mật' },
                                    { icon: Sparkles, label: 'Trợ lý AI bóc tách Word & PDF' },
                                ].map((item, idx) => {
                                    const Icon = item.icon;
                                    return (
                                        <div
                                            key={idx}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: 6,
                                                padding: '6px 12px',
                                                backgroundColor: '#f8fafc',
                                                border: '1px solid #e2e8f0',
                                                borderRadius: 8,
                                                fontSize: 12,
                                                fontWeight: 600,
                                                color: '#334155',
                                            }}
                                        >
                                            <Icon size={14} style={{ color: '#3E65FE' }} />
                                            <span>{item.label}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </Reveal>

                        {/* CTA Buttons */}
                        <Reveal delay={0.4}>
                            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                                <Link
                                    to="/login"
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: '13px 26px',
                                        background: 'linear-gradient(90deg,#3E65FE,#D23CFF)',
                                        color: '#fff',
                                        fontWeight: 700,
                                        fontSize: 14,
                                        borderRadius: 50,
                                        textDecoration: 'none',
                                        boxShadow: '0 4px 16px rgba(62,101,254,0.25)',
                                        transition: 'transform 0.2s, box-shadow 0.2s',
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.transform = 'translateY(-2px)';
                                        e.currentTarget.style.boxShadow = '0 6px 20px rgba(62,101,254,0.35)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.transform = 'none';
                                        e.currentTarget.style.boxShadow = '0 4px 16px rgba(62,101,254,0.25)';
                                    }}
                                >
                                    <GraduationCap size={18} />
                                    <span>Vào phòng thi (Sinh viên)</span>
                                </Link>

                                <Link
                                    to="/teacher/login"
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: '13px 24px',
                                        background: '#fff',
                                        color: '#334155',
                                        fontWeight: 600,
                                        fontSize: 14,
                                        borderRadius: 50,
                                        textDecoration: 'none',
                                        border: '1px solid #cbd5e1',
                                        transition: 'all 0.2s ease',
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.borderColor = '#3E65FE';
                                        e.currentTarget.style.color = '#3E65FE';
                                        e.currentTarget.style.boxShadow = '0 2px 8px rgba(62,101,254,0.1)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.borderColor = '#cbd5e1';
                                        e.currentTarget.style.color = '#334155';
                                        e.currentTarget.style.boxShadow = 'none';
                                    }}
                                >
                                    <BookOpen size={16} />
                                    <span>Cổng Giảng viên & Đào tạo</span>
                                </Link>
                            </div>

                            <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#64748b' }}>
                                <Lock size={13} style={{ color: '#10b981' }} />
                                <span>Tài khoản Sinh viên được nạp và phân quyền tập trung theo Lớp học phần từ Nhà trường.</span>
                            </div>
                        </Reveal>
                    </div>

                    {/* Right Column: Academic Exam Live Card Preview */}
                    <Reveal delay={0.3} direction="left" style={{ flex: '1 1 440px', minWidth: 280 }}>
                        <div
                            style={{
                                borderRadius: 20,
                                padding: 3,
                                background: 'linear-gradient(135deg, #3E65FE, #D23CFF)',
                                boxShadow: '0 24px 64px rgba(62, 101, 254, 0.15)',
                            }}
                        >
                            <div style={{ background: '#fff', borderRadius: 18, padding: '22px 24px' }}>
                                {/* Browser bar */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 16 }}>
                                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#ff5f57' }} />
                                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#febc2e' }} />
                                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#28c840' }} />
                                    <span style={{ flex: 1 }} />
                                    <span
                                        style={{
                                            fontSize: 11,
                                            color: '#64748b',
                                            fontFamily: 'monospace',
                                            background: '#f1f5f9',
                                            padding: '3px 12px',
                                            borderRadius: 6,
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 6,
                                        }}
                                    >
                                        <span className="live-pulse-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                                        ezquizz.edu.vn/exam-portal
                                    </span>
                                </div>

                                {/* Active Academic Exam Cards */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                    {[
                                        {
                                            icon: '💻',
                                            title: 'Lập trình Hướng đối tượng',
                                            clo: 'CLO 2.1 · 40 câu · 60 phút',
                                            badge: 'Đang mở ca thi',
                                            bg: '#f0fdf4',
                                            bc: '#15803d',
                                            border: '#bbf7d0',
                                            live: true,
                                        },
                                        {
                                            icon: '📊',
                                            title: 'Cấu trúc Dữ liệu & Giải thuật',
                                            clo: 'CLO 3.2 · 35 câu · 50 phút',
                                            badge: 'Thi kết thúc học phần',
                                            bg: '#eff6ff',
                                            bc: '#1d4ed8',
                                            border: '#bfdbfe',
                                            live: false,
                                        },
                                        {
                                            icon: '🤖',
                                            title: 'Trí tuệ Nhân tạo & Ứng dụng',
                                            clo: 'CLO 1.3 · 30 câu · 45 phút',
                                            badge: 'Kiểm tra giữa kỳ',
                                            bg: '#fffbeb',
                                            bc: '#b45309',
                                            border: '#fde68a',
                                            live: false,
                                        },
                                    ].map((c, i) => (
                                        <div
                                            key={i}
                                            style={{
                                                background: '#f8fafc',
                                                borderRadius: 12,
                                                padding: '12px 14px',
                                                border: '1px solid #e2e8f0',
                                                transition: 'all 0.2s ease',
                                            }}
                                            onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#c7d2fe')}
                                            onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#e2e8f0')}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                    <span style={{ fontSize: 18 }}>{c.icon}</span>
                                                    <span style={{ fontSize: 13.5, fontWeight: 700, color: '#1e293b' }}>{c.title}</span>
                                                </div>
                                                <span
                                                    style={{
                                                        fontSize: 10.5,
                                                        fontWeight: 700,
                                                        padding: '3px 8px',
                                                        borderRadius: 6,
                                                        background: c.bg,
                                                        color: c.bc,
                                                        border: `1px solid ${c.border}`,
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: 6,
                                                    }}
                                                >
                                                    {c.live && (
                                                        <span
                                                            className="live-pulse-dot"
                                                            style={{
                                                                width: 6,
                                                                height: 6,
                                                                borderRadius: '50%',
                                                                background: '#16a34a',
                                                                display: 'inline-block',
                                                            }}
                                                        />
                                                    )}
                                                    {c.badge}
                                                </span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: '#64748b' }}>
                                                <span>{c.clo}</span>
                                                <span style={{ color: '#3E65FE', fontWeight: 600 }}>Chi tiết ma trận đề →</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Mini CLO Attainment Radar summary */}
                                <div
                                    style={{
                                        marginTop: 14,
                                        padding: '10px 14px',
                                        backgroundColor: '#faf5ff',
                                        borderRadius: 10,
                                        border: '1px solid #f3e8ff',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <BarChart3 size={16} style={{ color: '#a855f7' }} />
                                        <span style={{ fontSize: 12, color: '#6b21a8', fontWeight: 600 }}>
                                            Đo lường năng lực CLO học phần
                                        </span>
                                    </div>
                                    <span style={{ fontSize: 11.5, color: '#7e22ce', fontWeight: 700, background: '#f3e8ff', padding: '2px 8px', borderRadius: 4 }}>
                                        AUN-QA Standard
                                    </span>
                                </div>
                            </div>
                        </div>
                    </Reveal>
                </div>
            </section>

            {/* -------- INTERACTIVE AUTO QUIZ FLOW -------- */}
            <AutoQuizFlow />

            {/* -------- INSTITUTIONAL TRUST -------- */}
            <section style={{ padding: '52px 0', overflow: 'hidden', background: '#fafbfc', borderTop: '1px solid #f1f5f9' }}>
                <Reveal>
                    <p style={{ textAlign: 'center', fontSize: 'clamp(17px, 2.3vw, 22px)', fontWeight: 700, color: '#1e293b', maxWidth: 700, margin: '0 auto 32px', padding: '0 24px', lineHeight: 1.5 }}>
                        Định hướng ứng dụng tại các <span style={grad}>Trường Đại học, Khoa và Bộ môn</span> trên toàn quốc
                    </p>
                </Reveal>

                {/* Logo carousel */}
                <div style={{ display: 'flex', gap: 16, animation: 'scrollLogos 30s linear infinite', whiteSpace: 'nowrap', alignItems: 'center' }}>
                    {[...Array(2)].map((_, set) => (
                        <div key={set} style={{ display: 'flex', gap: 16, flexShrink: 0, alignItems: 'center' }}>
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                <div key={n} style={{ flexShrink: 0, width: 88, height: 72, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.85 }}>
                                    <img
                                        src={`/assets/partners/partner_${n}.${n === 4 ? 'jpg' : 'png'}`}
                                        alt="Đối tác học thuật"
                                        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                                    />
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </section>

            {/* -------- TARGET USERS (Academic Roles) -------- */}
            <section style={{ padding: '64px 0', borderTop: '1px solid #eef0f4', background: '#fff' }}>
                <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px' }}>
                    <div style={{ textAlign: 'center', marginBottom: 44 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', ...grad }}>
                            Phân quyền khảo thí
                        </span>
                        <h2 style={{ fontSize: 'clamp(22px, 2.8vw, 32px)', fontWeight: 800, color: '#1e293b', marginTop: 6 }}>
                            Đồng bộ quy trình cho mọi chủ thể giáo dục
                        </h2>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
                        {[
                            {
                                icon: GraduationCap,
                                title: 'Sinh viên',
                                desc: 'Đăng nhập phòng thi an toàn theo lớp học phần với mã PIN. Xem ngay kết quả, giải thích chi tiết đáp án và theo dõi mức độ đạt chuẩn đầu ra CLO từng môn.',
                                link: '/login',
                                cta: 'Vào cổng làm bài',
                                tone: '#3E65FE',
                                bg: '#eff6ff',
                            },
                            {
                                icon: BookOpen,
                                title: 'Giảng viên',
                                desc: 'Biên soạn ngân hàng câu hỏi thông minh, nhập nhanh từ Word/PDF hoặc AI. Cấu hình ma trận đề bám sát chuẩn CLO, giám sát phòng thi và tự động xuất phổ điểm.',
                                link: '/teacher/login',
                                cta: 'Vào cổng giảng viên',
                                tone: '#8b5cf6',
                                bg: '#f5f3ff',
                            },
                            {
                                icon: School,
                                title: 'Phòng Đào tạo & Khảo thí',
                                desc: 'Quản trị tập trung danh mục học phần, chuẩn đầu ra và ngân hàng câu hỏi cấp bộ môn. Nạp danh sách sinh viên hàng loạt từ Excel và xuất báo cáo kiểm định OBE.',
                                link: '/admin/login',
                                cta: 'Vào cổng quản trị',
                                tone: '#059669',
                                bg: '#ecfdf5',
                            },
                        ].map((item, i) => {
                            const Icon = item.icon;
                            return (
                                <Reveal key={i} delay={i * 0.12} style={{ flex: '1 1 320px', minWidth: 280 }}>
                                    <div
                                        style={{
                                            height: '100%',
                                            padding: '28px 24px',
                                            borderRadius: 16,
                                            border: '1px solid #e2e8f0',
                                            background: '#ffffff',
                                            boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            justifyContent: 'space-between',
                                            transition: 'transform 0.25s ease, box-shadow 0.25s ease',
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.transform = 'translateY(-4px)';
                                            e.currentTarget.style.boxShadow = '0 12px 30px rgba(62, 101, 254, 0.08)';
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.transform = 'none';
                                            e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.03)';
                                        }}
                                    >
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                                                <div
                                                    style={{
                                                        width: 44,
                                                        height: 44,
                                                        borderRadius: 12,
                                                        background: item.bg,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        color: item.tone,
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    <Icon size={22} />
                                                </div>
                                                <span style={{ fontSize: 17, fontWeight: 700, color: '#1e293b' }}>{item.title}</span>
                                            </div>

                                            <p style={{ fontSize: 14, color: '#4a4a68', lineHeight: 1.75, margin: '0 0 24px' }}>
                                                {item.desc}
                                            </p>
                                        </div>

                                        <Link
                                            to={item.link}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: 6,
                                                fontSize: 13.5,
                                                fontWeight: 700,
                                                color: item.tone,
                                                textDecoration: 'none',
                                            }}
                                        >
                                            <span>{item.cta}</span>
                                            <ArrowRight size={15} />
                                        </Link>
                                    </div>
                                </Reveal>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* -------- CORE ACADEMIC FEATURES -------- */}
            <section id="features" style={{ padding: '80px 0', background: 'linear-gradient(180deg, #fff 0%, #f6f8ff 50%, #fff 100%)' }}>
                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px' }}>
                    <Reveal>
                        <div style={{ textAlign: 'center', marginBottom: 60 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', ...grad }}>
                                Khảo thí hiện đại
                            </span>
                            <h2 style={{ fontSize: 'clamp(24px, 3vw, 34px)', fontWeight: 800, color: '#1e293b', marginTop: 6 }}>
                                Bộ tính năng đột phá cho Giáo dục Đại học
                            </h2>
                        </div>
                    </Reveal>

                    {/* Feature 1: Ngân hàng câu hỏi thông minh */}
                    <div style={{ display: 'flex', gap: 48, alignItems: 'center', marginBottom: 84, flexWrap: 'wrap' }}>
                        <Reveal delay={0} style={{ flex: '1 1 420px', minWidth: 280 }}>
                            <span style={{ display: 'inline-block', padding: '6px 16px', borderRadius: 50, fontSize: 11, fontWeight: 700, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>
                                NGÂN HÀNG CÂU HỎI
                            </span>
                            <h3 style={{ fontSize: 'clamp(20px, 2.6vw, 26px)', fontWeight: 800, margin: '0 0 12px', color: '#1e293b' }}>
                                <span style={grad}>Biên soạn thông minh</span> & hỗ trợ đa định dạng khảo thí
                            </h3>
                            <div style={{ marginTop: 18 }}>
                                {[
                                    'Hỗ trợ đầy đủ 4 dạng câu hỏi khảo thí: 1 đáp án đúng, nhiều đáp án, đúng/sai và điền khuyết chuỗi.',
                                    'Trợ lý AI bóc tách đề thi tự động từ file Word (.docx), Excel hoặc PDF chỉ trong vài chục giây.',
                                    'Tự động kiểm tra trùng lặp nội dung câu hỏi trong ngân hàng, hỗ trợ công thức toán học KaTeX và hình ảnh trực quan.',
                                ].map((t, i) => (
                                    <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
                                        <div style={{ width: 20, height: 20, borderRadius: 6, background: 'linear-gradient(135deg,#3E65FE,#6366F1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 3 }}>
                                            <CheckCircle2 size={13} color="#fff" />
                                        </div>
                                        <span style={{ fontSize: 14, color: '#4a4a68', lineHeight: 1.7 }}>{t}</span>
                                    </div>
                                ))}
                            </div>
                            <Link
                                to="/features"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 12, padding: '11px 24px', borderRadius: 50, fontSize: 13, fontWeight: 700, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textDecoration: 'none', boxShadow: '0 2px 10px rgba(62,101,254,0.25)', transition: 'transform 0.2s' }}
                                onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px)')}
                                onMouseLeave={(e) => (e.currentTarget.style.transform = 'none')}
                            >
                                <span>Khám phá tính năng soạn đề</span>
                                <ArrowRight size={15} />
                            </Link>
                        </Reveal>

                        <Reveal delay={0.2} direction="left" style={{ flex: '1 1 420px', minWidth: 280 }}>
                            <div style={{ borderRadius: 16, overflow: 'hidden', boxShadow: '0 12px 40px rgba(62,101,254,0.12)', border: '1px solid #e2e8f0' }}>
                                <img src="/assets/features/feature_1.png" alt="Biên soạn đề thi thông minh" style={{ width: '100%', height: 'auto', display: 'block' }} />
                            </div>
                        </Reveal>
                    </div>

                    {/* Feature 2: Chuẩn đầu ra CLO & OBE */}
                    <div style={{ display: 'flex', gap: 48, alignItems: 'center', marginBottom: 84, flexWrap: 'wrap' }}>
                        <Reveal delay={0} direction="right" style={{ flex: '1 1 420px', minWidth: 280, order: 0 }}>
                            <div style={{ borderRadius: 16, overflow: 'hidden', boxShadow: '0 12px 40px rgba(62,101,254,0.12)', border: '1px solid #e2e8f0' }}>
                                <img src="/assets/features/feature_2.png" alt="Chuẩn đầu ra CLO môn học" style={{ width: '100%', height: 'auto', display: 'block' }} />
                            </div>
                        </Reveal>

                        <Reveal delay={0.2} style={{ flex: '1 1 420px', minWidth: 280, order: 1 }}>
                            <span style={{ display: 'inline-block', padding: '6px 16px', borderRadius: 50, fontSize: 11, fontWeight: 700, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>
                                CHUẨN OBE & CLO
                            </span>
                            <h3 style={{ fontSize: 'clamp(20px, 2.6vw, 26px)', fontWeight: 800, margin: '0 0 12px', color: '#1e293b' }}>
                                Đo lường & đánh giá <span style={grad}>Chuẩn đầu ra môn học</span>
                            </h3>
                            <div style={{ marginTop: 18 }}>
                                {[
                                    'Gắn mã chuẩn đầu ra (CLO) cho từng câu hỏi theo các bậc tư duy Bloom (Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao).',
                                    'Cấu hình ma trận đề thi bảo đảm đúng tỷ lệ chuẩn đầu ra quy định trong đề cương chi tiết học phần.',
                                    'Tự động phân tích đa giác năng lực sinh viên, cung cấp số liệu thực chứng phục vụ công tác kiểm định chất lượng giáo dục AUN-QA.',
                                ].map((t, i) => (
                                    <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
                                        <div style={{ width: 20, height: 20, borderRadius: 6, background: 'linear-gradient(135deg,#8b5cf6,#d946ef)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 3 }}>
                                            <CheckCircle2 size={13} color="#fff" />
                                        </div>
                                        <span style={{ fontSize: 14, color: '#4a4a68', lineHeight: 1.7 }}>{t}</span>
                                    </div>
                                ))}
                            </div>
                            <Link
                                to="/features"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 12, padding: '11px 24px', borderRadius: 50, fontSize: 13, fontWeight: 700, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textDecoration: 'none', boxShadow: '0 2px 10px rgba(62,101,254,0.25)', transition: 'transform 0.2s' }}
                                onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px)')}
                                onMouseLeave={(e) => (e.currentTarget.style.transform = 'none')}
                            >
                                <span>Tìm hiểu quy trình CLO</span>
                                <ArrowRight size={15} />
                            </Link>
                        </Reveal>
                    </div>

                    {/* Feature 3: Phòng thi an toàn chống gian lận */}
                    <div style={{ display: 'flex', gap: 48, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Reveal delay={0} style={{ flex: '1 1 420px', minWidth: 280 }}>
                            <span style={{ display: 'inline-block', padding: '6px 16px', borderRadius: 50, fontSize: 11, fontWeight: 700, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>
                                BẢO MẬT & GIÁM SÁT
                            </span>
                            <h3 style={{ fontSize: 'clamp(20px, 2.6vw, 26px)', fontWeight: 800, margin: '0 0 12px', color: '#1e293b' }}>
                                Phòng thi trực tuyến <span style={grad}>chống gian lận an toàn</span>
                            </h3>
                            <div style={{ marginTop: 18 }}>
                                {[
                                    'Kiểm soát ca thi nghiêm ngặt theo mã PIN phòng thi, phân lớp học phần và giới hạn thời gian mở/đóng ca thi.',
                                    'Chế độ thi toàn màn hình, tự động phát hiện và ghi nhận nhật ký vi phạm chuyển tab hoặc thoát phòng thi.',
                                    'Cơ chế lưu bài liên tục (autosave) thời gian thực, chống mất bài khi gặp sự cố mạng và tự động nộp bài khi hết giờ.',
                                ].map((t, i) => (
                                    <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
                                        <div style={{ width: 20, height: 20, borderRadius: 6, background: 'linear-gradient(135deg,#059669,#10b981)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 3 }}>
                                            <CheckCircle2 size={13} color="#fff" />
                                        </div>
                                        <span style={{ fontSize: 14, color: '#4a4a68', lineHeight: 1.7 }}>{t}</span>
                                    </div>
                                ))}
                            </div>
                            <Link
                                to="/features"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 12, padding: '11px 24px', borderRadius: 50, fontSize: 13, fontWeight: 700, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textDecoration: 'none', boxShadow: '0 2px 10px rgba(62,101,254,0.25)', transition: 'transform 0.2s' }}
                                onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px)')}
                                onMouseLeave={(e) => (e.currentTarget.style.transform = 'none')}
                            >
                                <span>Xem cơ chế giám sát</span>
                                <ArrowRight size={15} />
                            </Link>
                        </Reveal>

                        <Reveal delay={0.2} direction="left" style={{ flex: '1 1 420px', minWidth: 280 }}>
                            <div style={{ borderRadius: 16, overflow: 'hidden', boxShadow: '0 12px 40px rgba(62,101,254,0.12)', border: '1px solid #e2e8f0' }}>
                                <img src="/assets/features/feature_3.png" alt="Phòng thi trực tuyến có giám sát" style={{ width: '100%', height: 'auto', display: 'block' }} />
                            </div>
                        </Reveal>
                    </div>
                </div>
            </section>

            {/* -------- ACADEMIC CAPABILITY STATS -------- */}
            <section id="about" style={{ padding: '68px 0', background: '#fff', borderTop: '1px solid #f1f5f9' }}>
                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px' }}>
                    <div style={{ textAlign: 'center', marginBottom: 40 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', ...grad }}>
                            Năng lực hệ thống
                        </span>
                        <h2 style={{ fontSize: 'clamp(22px, 2.8vw, 30px)', fontWeight: 800, color: '#1e293b', marginTop: 6 }}>
                            Khảo thí chính xác - Tin cậy - Khoa học
                        </h2>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, alignItems: 'stretch' }}>
                        {[
                            { value: 100, suffix: '%', label: 'Chuẩn CLO đo lường theo đề cương', icon: '🎯' },
                            { value: 4, suffix: ' dạng', label: 'Câu hỏi khảo thí chuẩn hóa', icon: '📝' },
                            { value: 1, suffix: 's', label: 'Chấm điểm & phân tích tức thì', icon: '⚡' },
                            { value: 100, suffix: '%', label: 'Tự động sao lưu bài làm trực tuyến', icon: '🛡️' },
                        ].map((s, i) => (
                            <Reveal key={i} delay={i * 0.1} style={{ height: '100%' }}>
                                <div
                                    style={{
                                        height: '100%',
                                        minHeight: 184,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        textAlign: 'center',
                                        padding: '28px 20px',
                                        borderRadius: 16,
                                        border: '1px solid #eef0f4',
                                        background: '#f8fafc',
                                        boxSizing: 'border-box',
                                        transition: 'transform 0.3s, box-shadow 0.3s',
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.transform = 'translateY(-3px)';
                                        e.currentTarget.style.boxShadow = '0 8px 24px rgba(62,101,254,0.08)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.transform = 'none';
                                        e.currentTarget.style.boxShadow = 'none';
                                    }}
                                >
                                    <div style={{ fontSize: 28, marginBottom: 8 }}>{s.icon}</div>
                                    <div style={{ fontSize: 32, fontWeight: 800, color: '#1e293b' }}>
                                        <CountUp target={s.value} suffix={s.suffix} />
                                    </div>
                                    <div
                                        style={{
                                            fontSize: 13,
                                            color: '#64748b',
                                            marginTop: 8,
                                            fontWeight: 500,
                                            lineHeight: 1.45,
                                            minHeight: 38,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            textAlign: 'center',
                                        }}
                                    >
                                        {s.label}
                                    </div>
                                </div>
                            </Reveal>
                        ))}
                    </div>
                </div>
            </section>

            {/* -------- UNIVERSITY DEPLOYMENT MODELS (HYBRID CAMPUS & BYOD) -------- */}
            <section id="deployment-models" style={{ padding: '76px 0', background: '#f8fafc', borderTop: '1px solid #f1f5f9' }}>
                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px' }}>
                    <Reveal>
                        <div style={{ textAlign: 'center', marginBottom: 44 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', ...grad }}>
                                Mô hình triển khai thực tế
                            </span>
                            <h2 style={{ fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 800, color: '#1e293b', marginTop: 6 }}>
                                Vận hành linh hoạt tại Trường Đại học &amp; Cao đẳng
                            </h2>
                            <p style={{ fontSize: 14, color: '#64748b', maxWidth: 640, margin: '8px auto 0', lineHeight: 1.6 }}>
                                Đáp ứng đồng thời kỳ thi kết thúc học phần tập trung tại phòng máy và kiểm tra đánh giá quá trình trên thiết bị cá nhân
                            </p>
                        </div>
                    </Reveal>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
                        {[
                            {
                                badge: 'Mô hình 01 · Phòng máy Tập trung',
                                title: 'Thi Kết thúc Học phần & Giữa kỳ tại Phòng Lab',
                                subtitle: 'Giám sát trực tuyến & Chống gian lận nghiêm ngặt',
                                text: 'Sinh viên dự thi trên máy tính phòng Lab của Nhà trường với mã PIN ca thi. Giám thị theo dõi tiến độ thời gian thực (Realtime Proctoring), tự động khóa bài khi rời tab quá giới hạn và cấp Mã cứu hộ 6 chữ số để đổi sang máy dự phòng khi có sự cố.',
                                highlight: 'Khóa thiết bị (Device Lock) & Mã cứu hộ đổi máy 1 lần',
                                tone: '#3E65FE',
                                bg: '#eff6ff',
                                icon: ShieldCheck,
                            },
                            {
                                badge: 'Mô hình 02 · Thiết bị cá nhân (BYOD)',
                                title: 'Kiểm tra Quá trình & Thường xuyên tại Giảng đường',
                                subtitle: 'Tương thích đa thiết bị (Laptop, Tablet, Smartphone)',
                                text: 'Giảng viên mở đề kiểm tra 15 phút hoặc bài tập quá trình ngay tại lớp học. Sinh viên đăng nhập trên điện thoại hoặc laptop cá nhân với giao diện tối ưu di động, cơ chế tự động lưu bài (Autosave) chống mất dữ liệu khi chuyển mạng Wi-Fi / 4G.',
                                highlight: 'Giao diện Mobile-First & Tự động đồng bộ phiên làm bài',
                                tone: '#8b5cf6',
                                bg: '#f5f3ff',
                                icon: Sparkles,
                            },
                            {
                                badge: 'Mô hình 03 · Kiểm định Chất lượng OBE',
                                title: 'Đo lường Chuẩn đầu ra (CLO) & Lưu trữ Học vụ',
                                subtitle: 'Báo cáo thực chứng theo chuẩn tín chỉ & AUN-QA',
                                text: 'Kết quả các bài kiểm tra thành phần và thi cuối kỳ được tự động quy đổi sang Thang điểm 10, Hệ 4, Điểm chữ (A+, A, B+... F) và đối chiếu với ma trận trọng số đề cương để đánh giá mức đạt từng CLO theo Rubric 4 mức.',
                                highlight: 'Xuất bảng điểm Excel (.xlsx) & Phiếu điểm học phần PDF',
                                tone: '#059669',
                                bg: '#ecfdf5',
                                icon: Award,
                            },
                        ].map((r, i) => {
                            const CardIcon = r.icon;
                            return (
                                <Reveal key={i} delay={i * 0.12}>
                                    <div
                                        style={{
                                            background: '#fff',
                                            borderRadius: 16,
                                            padding: 24,
                                            border: '1px solid #e2e8f0',
                                            boxShadow: '0 4px 16px rgba(0,0,0,0.03)',
                                            transition: 'box-shadow 0.3s, transform 0.3s',
                                            height: '100%',
                                            position: 'relative',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            justifyContent: 'space-between',
                                            boxSizing: 'border-box',
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.boxShadow = '0 10px 30px rgba(62,101,254,0.08)';
                                            e.currentTarget.style.transform = 'translateY(-3px)';
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.03)';
                                            e.currentTarget.style.transform = 'none';
                                        }}
                                    >
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
                                                <span
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        padding: '4px 10px',
                                                        borderRadius: 999,
                                                        fontSize: 11,
                                                        fontWeight: 700,
                                                        color: r.tone,
                                                        background: r.bg,
                                                    }}
                                                >
                                                    {r.badge}
                                                </span>
                                                <div
                                                    style={{
                                                        width: 38,
                                                        height: 38,
                                                        borderRadius: 10,
                                                        background: r.bg,
                                                        color: r.tone,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    <CardIcon size={19} />
                                                </div>
                                            </div>

                                            <div style={{ fontSize: 16, fontWeight: 750, color: '#1e293b', lineHeight: 1.35, marginBottom: 4 }}>
                                                {r.title}
                                            </div>
                                            <div style={{ fontSize: 12, fontWeight: 600, color: r.tone, marginBottom: 12 }}>
                                                {r.subtitle}
                                            </div>

                                            <p style={{ fontSize: 13.5, color: '#4a4a68', lineHeight: 1.68, margin: 0 }}>
                                                {r.text}
                                            </p>
                                        </div>

                                        <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px dashed #e2e8f0', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#0f172a', fontWeight: 650 }}>
                                            <CheckCircle2 size={14} style={{ color: '#10b981', flexShrink: 0 }} />
                                            <span>{r.highlight}</span>
                                        </div>
                                    </div>
                                </Reveal>
                            );
                        })}
                    </div>
                </div>
            </section>

            <PublicFooter />

            {/* Animations */}
            <style>{`
                @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
                @keyframes scrollLogos { 0%{transform:translateX(0)} 100%{transform:translateX(-50%)} }
            `}</style>
        </div>
    );
}
