import { Link } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import {
    ArrowRight,
    Award,
    BarChart3,
    BookOpen,
    CheckCircle2,
    FileSpreadsheet,
    FileText,
    GraduationCap,
    ListChecks,
    PieChart,
    RotateCcw,
    ShieldAlert,
    ShieldCheck,
    Sliders,
    Sparkles,
} from 'lucide-react';
import PublicFooter from '@/shared/ui/PublicFooter';

/* -- Scroll-reveal ------------------------------------- */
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
                transition: `opacity 0.6s ease ${delay}s, transform 0.6s ease ${delay}s`,
            }}
        >
            {children}
        </div>
    );
}

const grad = {
    backgroundImage: 'linear-gradient(90deg,#3E65FE,#D23CFF)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
};

/* -- Tabbed Solution Block Component ---------------- */
function SolutionBlock({ badge: blockBadge = 'Tối ưu', title, desc, tabs, details, bgColor = '#fff' }) {
    const [active, setActive] = useState(0);
    const d = details[active] || details[0];

    return (
        <Reveal>
            <div>
                {/* Badge */}
                <div style={{ display: 'inline-block', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', borderRadius: 50, padding: 1, marginBottom: 14 }}>
                    <div style={{ background: '#fff', borderRadius: 50, padding: '5px 16px' }}>
                        <span style={{ fontSize: 12, fontWeight: 700, ...grad }}>{blockBadge}</span>
                    </div>
                </div>

                <h3 style={{ fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 800, color: '#1a1a2e', margin: '0 0 10px' }}>{title}</h3>
                <p style={{ fontSize: 15, color: '#64748b', lineHeight: 1.7, maxWidth: 740, margin: '0 0 28px' }}>{desc}</p>

                {/* Tab bar */}
                <div style={{ display: 'flex', flexWrap: 'wrap', borderRadius: 16, overflow: 'hidden', background: '#f4f5fa', marginBottom: 32 }}>
                    {tabs.map((t, i) => (
                        <div
                            key={i}
                            onClick={() => setActive(i)}
                            style={{
                                flex: '1 1 220px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 12,
                                padding: '14px 16px',
                                cursor: 'pointer',
                                background: i === active ? 'linear-gradient(135deg,#3E65FE,#D23CFF)' : 'transparent',
                                color: i === active ? '#fff' : '#4a4a68',
                                transition: 'all 0.25s ease',
                                borderRadius: i === active ? 12 : 0,
                            }}
                        >
                            <span
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: 34,
                                    height: 34,
                                    borderRadius: 8,
                                    flexShrink: 0,
                                    background: i === active ? 'rgba(255,255,255,0.2)' : '#e2e5ee',
                                    color: i === active ? '#fff' : '#64748b',
                                }}
                            >
                                {t.icon}
                            </span>
                            <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.35, wordBreak: 'break-word' }}>{t.label}</div>
                                <div style={{ fontSize: 11, opacity: 0.8, lineHeight: 1.3, marginTop: 2 }}>{t.sublabel}</div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Detail panel */}
                <div
                    style={{
                        display: 'flex',
                        gap: 36,
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        background: bgColor === '#fff' ? '#f8fafc' : '#fff',
                        borderRadius: 18,
                        padding: 'clamp(20px, 3.5vw, 40px)',
                        border: '1px solid #e2e8f0',
                    }}
                >
                    {/* Left: text */}
                    <div style={{ flex: '1 1 340px' }}>
                        <div style={{ display: 'inline-block', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', borderRadius: 50, padding: 1, marginBottom: 14 }}>
                            <div style={{ background: bgColor === '#fff' ? '#f8fafc' : '#fff', borderRadius: 50, padding: '5px 14px' }}>
                                <span style={{ fontSize: 12, fontWeight: 600, ...grad }}>{d.badge}</span>
                            </div>
                        </div>

                        <h4 style={{ fontSize: 'clamp(20px, 2.5vw, 26px)', fontWeight: 800, color: '#1a1a2e', margin: '0 0 12px' }}>
                            <span style={grad}>{d.heading}</span>
                        </h4>

                        <p style={{ fontSize: 14.5, color: '#475569', lineHeight: 1.75, margin: '0 0 24px', maxWidth: 440 }}>
                            {d.text}
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
                            {d.bullets?.map((b, idx) => (
                                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155' }}>
                                    <CheckCircle2 size={15} style={{ color: '#3E65FE', flexShrink: 0 }} />
                                    <span>{b}</span>
                                </div>
                            ))}
                        </div>

                        <Link
                            to={d.link || '/teacher/login'}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                padding: '10px 22px',
                                fontSize: 13,
                                fontWeight: 700,
                                color: '#fff',
                                borderRadius: 50,
                                textDecoration: 'none',
                                background: 'linear-gradient(90deg,#3E65FE,#7C5CFF)',
                                transition: 'transform 0.2s, box-shadow 0.2s',
                                boxShadow: '0 4px 14px rgba(62,101,254,0.2)',
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
                            onMouseLeave={(e) => (e.currentTarget.style.transform = 'none')}
                        >
                            <span>{d.ctaText || 'Trải nghiệm tính năng'}</span>
                            <ArrowRight size={15} />
                        </Link>
                    </div>

                    {/* Right: image */}
                    <div style={{ flex: '1 1 400px', position: 'relative' }}>
                        <div
                            style={{
                                borderRadius: 16,
                                overflow: 'hidden',
                                boxShadow: '0 12px 36px rgba(0,0,0,0.08)',
                                border: '1px solid #e2e8f0',
                            }}
                        >
                            <img src={d.image} alt={d.heading} style={{ width: '100%', height: 'auto', display: 'block' }} />
                        </div>
                    </div>
                </div>
            </div>
        </Reveal>
    );
}

export default function FeaturesPage() {
    return (
        <div style={{ fontFamily: "'Inter', sans-serif", color: '#1a1a2e', background: '#fff', overflowX: 'hidden' }}>
            {/* -------- HERO BANNER -------- */}
            <section
                style={{
                    background: 'linear-gradient(135deg, #4158D0 0%, #6C63FF 30%, #C850C0 70%, #D23CFF 100%)',
                    padding: '64px 24px 0',
                    textAlign: 'center',
                    position: 'relative',
                    overflow: 'hidden',
                    minHeight: 480,
                }}
            >
                {/* Overlay patterns */}
                <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.08) 0%, transparent 50%)', pointerEvents: 'none' }} />
                <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 80% 30%, rgba(255,255,255,0.06) 0%, transparent 40%)', pointerEvents: 'none' }} />

                <div style={{ position: 'relative', zIndex: 1, maxWidth: 840, margin: '0 auto' }}>
                    <Reveal>
                        <span
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 8,
                                border: '2px solid rgba(255,255,255,0.6)',
                                borderRadius: 50,
                                padding: '8px 24px',
                                fontSize: 13.5,
                                fontWeight: 600,
                                color: '#fff',
                                marginBottom: 20,
                            }}
                        >
                            <span
                                className="live-pulse-dot"
                                style={{ width: 8, height: 8, borderRadius: '50%', background: '#34d399', display: 'inline-block' }}
                            />
                            Chuẩn Khảo thí & Kiểm định Giáo dục Đại học
                        </span>
                    </Reveal>

                    <Reveal delay={0.1}>
                        <h1 style={{ fontSize: 'clamp(26px, 4vw, 42px)', fontWeight: 800, color: '#fff', lineHeight: 1.25, margin: '0 0 16px' }}>
                            Hệ thống giải pháp khảo thí toàn diện <br />tích hợp Chuẩn đầu ra CLO / OBE
                        </h1>
                    </Reveal>

                    <Reveal delay={0.15}>
                        <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.85)', maxWidth: 620, margin: '0 auto 40px', lineHeight: 1.7 }}>
                            Khám phá bộ công cụ chuyên sâu từ ngân hàng câu hỏi, bóc tách đề thi AI, cấu hình ma trận đề bám sát chuẩn CLO,
                            đến giám sát phòng thi trực tuyến chống gian lận.
                        </p>
                    </Reveal>

                    {/* Preview banner */}
                    <Reveal delay={0.25}>
                        <div
                            style={{
                                maxWidth: 900,
                                margin: '0 auto',
                                borderRadius: '16px 16px 0 0',
                                overflow: 'hidden',
                                boxShadow: '0 -4px 40px rgba(0,0,0,0.25)',
                                transform: 'translateY(40px)',
                                border: '1px solid rgba(255,255,255,0.3)',
                                borderBottom: 'none',
                            }}
                        >
                            <img src="/assets/features/banner.png" alt="Hệ thống Khảo thí & Chuẩn đầu ra" style={{ width: '100%', height: 'auto', display: 'block' }} />
                        </div>
                    </Reveal>
                </div>

                {/* Curved bottom edge */}
                <svg
                    style={{ position: 'absolute', bottom: -1, left: 0, width: '100%', height: 160, pointerEvents: 'none' }}
                    viewBox="0 0 1440 160"
                    preserveAspectRatio="none"
                >
                    <path d="M0,160 L0,0 Q720,160 1440,0 L1440,160 Z" fill="#fff" />
                </svg>
            </section>

            <div style={{ height: 40, background: '#fff' }} />

            {/* -------- SOLUTIONS SECTION -------- */}
            <section style={{ padding: '48px 0 72px', background: '#fff' }}>
                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px' }}>
                    <Reveal>
                        <h2 style={{ textAlign: 'center', fontSize: 'clamp(24px, 3vw, 34px)', fontWeight: 800, marginBottom: 52, color: '#1a1a2e' }}>
                            Các trụ cột giải pháp <span style={grad}>Khảo thí &amp; Đánh giá OBE</span>
                        </h2>
                    </Reveal>

                    {/* -- Khối 1: Ngân hàng câu hỏi & Biên soạn thông minh -- */}
                    <SolutionBlock
                        badge="Biên soạn thông minh"
                        title="Ngân hàng câu hỏi & Soạn đề đa định dạng"
                        desc="Hỗ trợ đầy đủ 4 dạng câu hỏi khảo thí chuẩn mực, nhập dữ liệu hàng loạt từ file Word, Excel hoặc phân tích tự động bằng AI."
                        tabs={[
                            {
                                icon: <ListChecks size={18} />,
                                label: '4 Dạng câu hỏi chuẩn',
                                sublabel: 'Single, Multiple, Đúng/Sai, Điền khuyết',
                            },
                            {
                                icon: <FileText size={18} />,
                                label: 'Nhập từ Word & Excel',
                                sublabel: 'Tự động bóc tách câu hỏi và đáp án',
                            },
                            {
                                icon: <Sparkles size={18} />,
                                label: 'Trợ lý AI sinh đề',
                                sublabel: 'Sinh câu hỏi phân tầng theo mức độ',
                            },
                            {
                                icon: <Sliders size={18} />,
                                label: 'Trình soạn thảo trực quan',
                                sublabel: 'Công thức KaTeX, ảnh và xáo trộn đề',
                            },
                        ]}
                        details={[
                            {
                                badge: 'Chuẩn khảo thí',
                                heading: 'Hỗ trợ 4 định dạng câu hỏi chuẩn hóa',
                                text: 'Phục vụ đa dạng môn học từ khoa học tự nhiên, xã hội đến công nghệ thông tin. Các định dạng được chuẩn hóa chặt chẽ trong cơ sở dữ liệu bảo đảm tính khách quan.',
                                bullets: [
                                    'Trắc nghiệm 1 đáp án đúng (Single Choice) có xáo trộn',
                                    'Trắc nghiệm nhiều đáp án đúng (Multiple Choice)',
                                    'Trắc nghiệm Đúng / Sai (True / False)',
                                    'Điền khuyết chuỗi đáp án (Fill in the Blank)',
                                ],
                                image: '/assets/features/feature_1.png',
                                link: '/teacher/login',
                                ctaText: 'Thử nghiệm tạo câu hỏi',
                            },
                            {
                                badge: 'Tiết kiệm thời gian',
                                heading: 'Nhập đề thi từ file Word (.docx) & Excel',
                                text: 'Giảng viên không cần gõ lại từng câu. Thuật toán phân tích cú pháp tự động trích xuất nội dung câu hỏi, danh sách lựa chọn, đáp án đúng và lời giải thích từ file văn bản có sẵn.',
                                bullets: [
                                    'Hỗ trợ file Word (.docx) chuẩn định dạng thi',
                                    'Hỗ trợ file bảng tính Excel (.xlsx)',
                                    'Kiểm tra và cảnh báo lỗi cú pháp trước khi lưu',
                                    'Tự động đối soát phát hiện câu trùng lặp',
                                ],
                                image: '/assets/features/solution_ai.png',
                                link: '/teacher/login',
                                ctaText: 'Xem tài liệu định dạng file',
                            },
                            {
                                badge: 'Công nghệ AI',
                                heading: 'Trợ lý AI bóc tách & sinh câu hỏi theo đề cương',
                                text: 'Tích hợp mô hình AI phân tích tài liệu bài giảng, giáo trình PDF. Trợ lý tự động sinh câu hỏi bám sát mục tiêu bài học với 4 cấp độ tư duy theo thang đo Bloom.',
                                bullets: [
                                    'Sinh câu hỏi theo chủ đề và số lượng yêu cầu',
                                    'Phân bổ mức độ: Nhận biết, Thông hiểu, Vận dụng',
                                    'Tự động gợi ý giải thích chi tiết cho từng phương án',
                                    'Giảng viên toàn quyền chỉnh sửa và duyệt bản nháp',
                                ],
                                image: '/assets/features/feature_2.png',
                                link: '/teacher/login',
                                ctaText: 'Khám phá AI Assistant',
                            },
                            {
                                badge: 'Trực quan',
                                heading: 'Trình soạn thảo công thức toán KaTeX & đa phương tiện',
                                text: 'Hỗ trợ chèn công thức toán học, vật lý, hóa học bằng chuẩn LaTeX/KaTeX thời gian thực. Chèn ảnh minh họa cho câu hỏi và cấu hình xáo trộn ngẫu nhiên thứ tự câu và đáp án.',
                                bullets: [
                                    'Render công thức toán KaTeX sắc nét, chuẩn mực học thuật',
                                    'Tải ảnh đính kèm câu hỏi với tối ưu nén ảnh',
                                    'Xáo trộn hoán vị đáp án ngẫu nhiên cho từng thí sinh',
                                ],
                                image: '/assets/features/feature_3.png',
                                link: '/teacher/login',
                                ctaText: 'Vào cổng biên soạn',
                            },
                        ]}
                    />

                    {/* Spacer */}
                    <div style={{ height: 64 }} />

                    {/* -- Khối 2: Chuẩn đầu ra CLO & OBE -- */}
                    <SolutionBlock
                        badge="Trọng tâm OBE"
                        title="Đo lường & Đánh giá Chuẩn đầu ra (CLO / OBE)"
                        desc="Điểm sáng cốt lõi của hệ thống: Gắn từng câu hỏi với chuẩn đầu ra môn học, cấu hình ma trận đề thi phân tầng và đo lường đa giác năng lực sinh viên phục vụ kiểm định chất lượng."
                        bgColor="#f8fafc"
                        tabs={[
                            {
                                icon: <Award size={18} />,
                                label: 'Cấu hình chuẩn CLO',
                                sublabel: 'Xây dựng cây chuẩn CLO theo học phần',
                            },
                            {
                                icon: <Sliders size={18} />,
                                label: 'Ma trận đề thi',
                                sublabel: 'Phân bổ tỷ lệ điểm và chuẩn đầu ra',
                            },
                            {
                                icon: <PieChart size={18} />,
                                label: 'Đa giác năng lực',
                                sublabel: 'Trực quan hóa mức độ đạt của sinh viên',
                            },
                            {
                                icon: <FileSpreadsheet size={18} />,
                                label: 'Báo cáo kiểm định AUN-QA',
                                sublabel: 'Tổng hợp số liệu thực chứng OBE',
                            },
                        ]}
                        details={[
                            {
                                badge: 'OBE Framework',
                                heading: 'Xây dựng danh mục chuẩn CLO theo đề cương môn học',
                                text: 'Mỗi học phần có danh sách chuẩn đầu ra (CLO1, CLO2, CLO3...) được khai báo trực tiếp. Giảng viên phân loại câu hỏi trong ngân hàng theo đúng chuẩn đầu ra tương ứng.',
                                bullets: [
                                    'Quản lý chuẩn CLO tập trung theo từng mã học phần',
                                    'Phân tầng 4 cấp độ nhận thức Bloom cho mỗi chuẩn',
                                    'Dễ dàng gán chuẩn CLO khi tạo mới hoặc duyệt câu hỏi',
                                ],
                                image: '/assets/features/solution_ai.png',
                                link: '/teacher/login',
                                ctaText: 'Xem mô hình chuẩn CLO',
                            },
                            {
                                badge: 'Khoa học',
                                heading: 'Cấu hình ma trận đề thi phân tầng chuẩn mực',
                                text: 'Đảm bảo đề thi phản ánh trung thực đề cương chi tiết: Giảng viên chỉ định số lượng câu hỏi và tỷ lệ điểm bắt buộc cho từng chuẩn CLO, hệ thống tự động sinh đề thi khớp 100% ma trận.',
                                bullets: [
                                    'Thiết lập tỷ lệ điểm phần trăm cho từng chuẩn CLO',
                                    'Phân bổ câu hỏi theo độ khó: Dễ, Trung bình, Khó',
                                    'Tự động chọn ngẫu nhiên câu hỏi từ ngân hàng khớp ma trận',
                                ],
                                image: '/assets/features/feature_2.png',
                                link: '/teacher/login',
                                ctaText: 'Khám phá ma trận đề',
                            },
                            {
                                badge: 'Trực quan hóa',
                                heading: 'Biểu đồ đa giác năng lực chuẩn CLO cho sinh viên',
                                text: 'Sau mỗi bài thi, sinh viên và giảng viên được xem biểu đồ Radar (đa giác năng lực) thể hiện trực quan tỷ lệ % đạt được ở từng chuẩn đầu ra môn học.',
                                bullets: [
                                    'Biểu đồ đa giác năng lực CLO cá nhân hóa cho từng sinh viên',
                                    'Nhận diện rõ chuẩn nào sinh viên đã thành thạo, chuẩn nào còn yếu',
                                    'Căn cứ khách quan để cải tiến phương pháp dạy và học',
                                ],
                                image: '/assets/features/solution_ai.png',
                                link: '/login',
                                ctaText: 'Xem bảng điểm mẫu',
                            },
                            {
                                badge: 'Kiểm định',
                                heading: 'Báo cáo tổng hợp chuẩn OBE phục vụ kiểm định chất lượng',
                                text: 'Số liệu kiểm định không còn là nỗi ám ảnh cuối kỳ: Hệ thống tự động tổng hợp tỷ lệ sinh viên đạt từng chuẩn CLO theo lớp học phần, xuất file Excel sẵn sàng nộp cho phòng Đảm bảo chất lượng.',
                                bullets: [
                                    'Báo cáo thống kê chuẩn đầu ra theo lớp học phần',
                                    'Xuất báo cáo định dạng Excel phục vụ hồ sơ kiểm định AUN-QA',
                                    'Lưu vết lịch sử điểm số và bài thi minh bạch, bảo mật',
                                ],
                                image: '/assets/features/feature_1.png',
                                link: '/teacher/login',
                                ctaText: 'Xem báo cáo kiểm định',
                            },
                        ]}
                    />

                    {/* Spacer */}
                    <div style={{ height: 64 }} />

                    {/* -- Khối 3: Tổ chức phòng thi trực tuyến & Giám sát an toàn -- */}
                    <SolutionBlock
                        badge="Bảo mật & Giám sát"
                        title="Phòng thi trực tuyến có giám sát & Chống gian lận"
                        desc="Tổ chức ca thi nghiêm ngặt theo mã PIN phòng thi, kiểm soát danh sách sinh viên theo lớp học phần và ghi nhận nhật ký vi phạm thời gian thực."
                        tabs={[
                            {
                                icon: <ShieldCheck size={18} />,
                                label: 'Mã PIN phòng thi',
                                sublabel: 'Giới hạn theo danh sách lớp học phần',
                            },
                            {
                                icon: <ShieldAlert size={18} />,
                                label: 'Chống gian lận',
                                sublabel: 'Toàn màn hình & ghi nhận chuyển tab',
                            },
                            {
                                icon: <RotateCcw size={18} />,
                                label: 'Autosave liên tục',
                                sublabel: 'Lưu bài tức thời, chống rớt mạng',
                            },
                            {
                                icon: <ListChecks size={18} />,
                                label: 'Đồng bộ thời gian',
                                sublabel: 'Đếm ngược & tự động nộp bài khi hết giờ',
                            },
                        ]}
                        details={[
                            {
                                badge: 'Bảo mật',
                                heading: 'Kiểm soát ca thi chặt chẽ theo mã phòng PIN',
                                text: 'Giảng viên mở phòng thi và cung cấp mã PIN. Hệ thống tự động xác thực sinh viên có nằm trong danh sách lớp học phần được phép tham gia hay không.',
                                bullets: [
                                    'Truy cập nhanh qua mã PIN 6 số hoặc liên kết trực tiếp',
                                    'Chỉ sinh viên thuộc lớp học phần mới có quyền vào phòng',
                                    'Giảng viên có quyền đóng mở hoặc gia hạn ca thi linh hoạt',
                                ],
                                image: '/assets/features/feature_3.png',
                                link: '/login',
                                ctaText: 'Vào cổng thi trực tuyến',
                            },
                            {
                                badge: 'Giám sát',
                                heading: 'Chế độ khóa màn hình & Cảnh báo chuyển tab',
                                text: 'Khi bắt đầu thi, hệ thống yêu cầu chế độ toàn màn hình. Mọi hành vi mở tab mới, chuyển ứng dụng hoặc thu nhỏ cửa sổ đều bị hệ thống phát hiện và ghi nhận số lần vi phạm.',
                                bullets: [
                                    'Yêu cầu toàn màn hình khi làm bài kiểm tra chính quy',
                                    'Tự động ghi nhận số lần chuyển tab vi phạm vào nhật ký ca thi',
                                    'Giảng viên tra cứu biên bản ca thi để xử lý điểm số',
                                ],
                                image: '/assets/features/feature_2.png',
                                link: '/features',
                                ctaText: 'Tìm hiểu quy chế phòng thi',
                            },
                            {
                                badge: 'Chống mất dữ liệu',
                                heading: 'Lưu bài liên tục thời gian thực (Autosave)',
                                text: 'Mỗi thao tác chọn đáp án của sinh viên đều được tự động lưu tạm ngay lập tức. Nếu gặp sự cố mất điện, mất wifi, sinh viên chỉ cần tải lại trang và tiếp tục làm bài mà không mất kết quả.',
                                bullets: [
                                    'Lưu câu trả lời vào LocalStorage và Server tức thời',
                                    'Tự khôi phục trạng thái làm bài khi kết nối lại mạng',
                                    'Đồng hồ đếm ngược được đồng bộ từ Server chính xác',
                                ],
                                image: '/assets/features/solution_ai.png',
                                link: '/login',
                                ctaText: 'Trải nghiệm phòng thi',
                            },
                            {
                                badge: 'Công bằng',
                                heading: 'Đếm ngược đồng bộ & Tự động thu bài khi hết giờ',
                                text: 'Hệ thống đếm ngược thời gian chính xác tới từng giây. Khi thời gian thi kết thúc, hệ thống tự động khóa bài thi và thu nộp bài ngay lập tức, đảm bảo 100% tính công bằng.',
                                bullets: [
                                    'Đồng hồ đếm ngược hiển thị rõ ràng, cảnh báo khi sắp hết giờ',
                                    'Tự động nộp bài khi hết giờ kể cả khi thí sinh chưa bấm nộp',
                                    'Chấm điểm tự động và phản hồi ngay lập tức',
                                ],
                                image: '/assets/features/feature_1.png',
                                link: '/login',
                                ctaText: 'Xem giao diện làm bài',
                            },
                        ]}
                    />

                    {/* Spacer */}
                    <div style={{ height: 64 }} />

                    {/* -- Khối 4: Ôn tập thông minh & Thống kê kết quả -- */}
                    <SolutionBlock
                        badge="Thống kê & Cải tiến"
                        title="Phân tích kết quả khảo thí & Ôn tập cá nhân hóa"
                        desc="Sau ca thi, hệ thống cung cấp báo cáo thống kê đa chiều cho giảng viên và thuật toán lặp lại ngắt quãng (Spaced Repetition) giúp sinh viên củng cố kiến thức."
                        bgColor="#f8fafc"
                        tabs={[
                            {
                                icon: <BarChart3 size={18} />,
                                label: 'Phổ điểm lớp học',
                                sublabel: 'Thống kê điểm TB, độ khó câu hỏi',
                            },
                            {
                                icon: <Sparkles size={18} />,
                                label: 'Ôn tập thông minh',
                                sublabel: 'Lặp lại ngắt quãng củng cố câu sai',
                            },
                            {
                                icon: <CheckCircle2 size={18} />,
                                label: 'Xem lại bài & Lời giải',
                                sublabel: 'Giải thích chi tiết từng phương án',
                            },
                            {
                                icon: <FileSpreadsheet size={18} />,
                                label: 'Xuất phiếu điểm Excel',
                                sublabel: 'Xuất danh sách điểm lớp học phần',
                            },
                        ]}
                        details={[
                            {
                                badge: 'Khoa học dữ liệu',
                                heading: 'Báo cáo phổ điểm & Phân tích chỉ số câu hỏi',
                                text: 'Giảng viên theo dõi được phổ điểm phân bố chuẩn của lớp, điểm trung bình, tỷ lệ qua môn. Hệ thống tính toán chỉ số độ khó và độ phân cách để đánh giá chất lượng câu hỏi.',
                                bullets: [
                                    'Biểu đồ phổ điểm trực quan (điểm giỏi, khá, trung bình, yếu)',
                                    'Phân tích câu hỏi nào sinh viên hay trả lời sai nhất',
                                    'Đánh giá chất lượng đề thi để cải tiến ngân hàng câu hỏi',
                                ],
                                image: '/assets/features/feature_2.png',
                                link: '/teacher/login',
                                ctaText: 'Xem báo cáo phổ điểm',
                            },
                            {
                                badge: 'Học tập thích ứng',
                                heading: 'Ôn tập thông minh theo thuật toán Spaced Repetition',
                                text: 'Dựa trên đường cong quên lãng Ebbinghaus: Các câu hỏi sinh viên làm sai trong ca thi sẽ được đưa vào hàng đợi ôn tập thông minh, tự động nhắc nhở sinh viên làm lại theo chu kỳ.',
                                bullets: [
                                    'Tập trung củng cố đúng những phần kiến thức chưa nắm vững',
                                    'Chu kỳ ôn tập tối ưu giúp ghi nhớ sâu kiến thức môn học',
                                    'Nâng cao tỷ lệ đạt chuẩn đầu ra CLO của sinh viên',
                                ],
                                image: '/assets/features/solution_ai.png',
                                link: '/login',
                                ctaText: 'Trải nghiệm ôn tập thông minh',
                            },
                            {
                                badge: 'Minh bạch',
                                heading: 'Xem lại bài làm & Giải thích chi tiết đáp án',
                                text: 'Sau khi hoàn thành bài thi, sinh viên có thể xem lại bài làm của mình. Các câu đúng/sai được phân màu rõ ràng, kèm lời giải thích chi tiết giúp sinh viên hiểu rõ bản chất vấn đề.',
                                bullets: [
                                    'Hiển thị trực quan câu làm đúng (xanh lá), câu sai (đỏ), câu chưa làm (xám)',
                                    'Xem phần giải thích chi tiết đáp án do giảng viên hoặc AI biên soạn',
                                    'Tự đánh giá năng lực và rút kinh nghiệm cho các kỳ thi tiếp theo',
                                ],
                                image: '/assets/features/feature_3.png',
                                link: '/login',
                                ctaText: 'Xem kết quả bài thi mẫu',
                            },
                            {
                                badge: 'Bàn giao dễ dàng',
                                heading: 'Xuất file Excel bảng điểm & Phiếu tài khoản lớp học',
                                text: 'Đơn giản hóa công tác hành chính: Giảng viên và Quản trị viên có thể xuất bảng điểm chính thức theo danh sách lớp, hoặc xuất Phiếu bàn giao tài khoản và mật khẩu định dạng in ấn.',
                                bullets: [
                                    'Xuất bảng điểm Excel đầy đủ MSSV, Họ tên, Điểm số và chuẩn CLO',
                                    'Xuất Phiếu bàn giao tài khoản có chia ô mật khẩu tạm thời cho sinh viên',
                                    'Tương thích hoàn toàn với hệ thống quản lý đào tạo của nhà trường',
                                ],
                                image: '/assets/features/feature_1.png',
                                link: '/admin/login',
                                ctaText: 'Vào cổng quản trị',
                            },
                        ]}
                    />
                </div>
            </section>

            <PublicFooter />
        </div>
    );
}
