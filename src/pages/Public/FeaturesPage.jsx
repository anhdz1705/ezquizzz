import { Link } from 'react-router-dom';

import { useState, useEffect, useRef } from 'react';



/* -- Scroll-reveal ------------------------------------- */

function useReveal(threshold = 0.15) {

    const ref = useRef(null);

    const [visible, setVisible] = useState(false);

    useEffect(() => {

        const el = ref.current;

        if (!el) return;

        const obs = new IntersectionObserver(

            ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.unobserve(el); } },

            { threshold },

        );

        obs.observe(el);

        return () => obs.disconnect();

    }, [threshold]);

    return [ref, visible];

}



function Reveal({ children, delay = 0, direction = 'up', style = {} }) {

    const [ref, visible] = useReveal(0.12);

    const transforms = { up: 'translateY(40px)', down: 'translateY(-30px)', left: 'translateX(50px)', right: 'translateX(-50px)' };

    return (

        <div ref={ref} style={{

            ...style, opacity: visible ? 1 : 0,

            transform: visible ? 'none' : transforms[direction],

            transition: `opacity 0.6s ease ${delay}s, transform 0.6s ease ${delay}s`,

        }}>

            {children}

        </div>

    );

}



const grad = { backgroundImage: 'linear-gradient(90deg,#3E65FE,#D23CFF)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' };



/* ------------------------------------------------------- */



/* -- Tabbed solution block component ---------------- */

function SolutionBlock({ badge: blockBadge = 'Tối ưu', title, desc, tabs, details, bgColor = '#fff' }) {

    const [active, setActive] = useState(0);

    const d = details[active];



    return (

        <Reveal>

            <div>

                {/* Badge */}

                <div style={{ display: 'inline-block', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', borderRadius: 50, padding: 1, marginBottom: 14 }}>

                    <div style={{ background: '#fff', borderRadius: 50, padding: '5px 14px' }}>

                        <span style={{ fontSize: 12, fontWeight: 600, ...grad }}>{blockBadge}</span>

                    </div>

                </div>



                <h3 style={{ fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 800, color: '#1a1a2e', margin: '0 0 10px' }}>{title}</h3>

                <p style={{ fontSize: 15, color: '#64748b', lineHeight: 1.7, maxWidth: 700, margin: '0 0 28px' }}>{desc}</p>



                {/* Tab bar */}

                <div style={{ display: 'flex', flexWrap: 'wrap', borderRadius: 16, overflow: 'hidden', background: '#f4f5fa', marginBottom: 32 }}>

                    {tabs.map((t, i) => (

                        <div key={i} onClick={() => setActive(i)} style={{

                            flex: '1 1 220px', display: 'flex', alignItems: 'center', gap: 12,

                            padding: '14px 16px', cursor: 'pointer',

                            background: i === active ? 'linear-gradient(135deg,#3E65FE,#D23CFF)' : 'transparent',

                            color: i === active ? '#fff' : '#4a4a68',

                            transition: 'all 0.25s ease',

                            borderRadius: i === active ? 12 : 0,

                        }}>

                            <span style={{

                                display: 'flex', alignItems: 'center', justifyContent: 'center',

                                width: 34, height: 34, borderRadius: 8, flexShrink: 0,

                                background: i === active ? 'rgba(255,255,255,0.2)' : '#e2e5ee',

                                color: i === active ? '#fff' : '#64748b',

                            }}>{t.icon}</span>

                            <div style={{ minWidth: 0 }}>

                                <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>{t.label}</div>

                                <div style={{ fontSize: 11, opacity: 0.75, lineHeight: 1.3, marginTop: 2 }}>{t.sublabel}</div>

                            </div>

                        </div>

                    ))}

                </div>



                {/* Detail panel */}

                <div style={{

                    display: 'flex', gap: 32, flexWrap: 'wrap', alignItems: 'center',

                    background: bgColor === '#fff' ? '#f6f8ff' : '#fff', borderRadius: 16, padding: 'clamp(20px, 3vw, 40px)',

                    transition: 'opacity 0.3s',

                }}>

                    {/* Left: text */}

                    <div style={{ flex: '1 1 320px' }}>

                        <div style={{ display: 'inline-block', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', borderRadius: 50, padding: 1, marginBottom: 14 }}>

                            <div style={{ background: bgColor === '#fff' ? '#f6f8ff' : '#fff', borderRadius: 50, padding: '5px 14px' }}>

                                <span style={{ fontSize: 12, fontWeight: 600, ...grad }}>{d.badge}</span>

                            </div>

                        </div>

                        <h4 style={{ fontSize: 'clamp(20px, 2.5vw, 28px)', fontWeight: 800, color: '#1a1a2e', margin: '0 0 12px' }}>

                            <span style={grad}>{d.heading}</span>

                        </h4>

                        <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.75, margin: '0 0 20px', maxWidth: 400 }}>{d.text}</p>

                        <button style={{

                            display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 24px',

                            fontSize: 13, fontWeight: 700, color: '#fff', borderRadius: 50, border: 'none',

                            background: 'linear-gradient(90deg,#3E65FE,#7C5CFF)', cursor: 'pointer',

                            transition: 'transform 0.2s', boxShadow: '0 4px 14px rgba(62,101,254,0.15)',

                        }}

                            onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}

                            onMouseLeave={e => e.currentTarget.style.transform = 'none'}

                        >Tìm hiểu thêm <span style={{ fontSize: 16 }}></span></button>

                    </div>



                    {/* Right: image */}

                    <div style={{ flex: '1 1 400px', position: 'relative' }}>

                        <img src={d.image} alt={d.heading} style={{

                            width: '100%', height: 'auto', borderRadius: 12,

                            boxShadow: '0 8px 32px rgba(0,0,0,0.08)',

                        }} />

                    </div>

                </div>

            </div>

        </Reveal>

    );

}



export default function FeaturesPage() {



    const features = [

        {

            icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',

            title: 'Tạo đề thi thông minh',

            desc: 'Tạo đề thi trắc nghiệm nhanh chóng với nhiều dạng câu hỏi: nhiều lựa ch?n, đúng/sai, điền khuyết. Hỗ trợ nhập từ file Word, PDF.',

            highlights: ['Tự động trộn đề', 'Ngân hàng câu hỏi', 'Nhập từ Word/PDF'],

        },

        {

            icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',

            title: 'Thi trực tuyến real-time',

            desc: 'Giao diện thi trực tuyến chuyên nghiệp với đồng hồ đếm ngược, đi�?u hướng câu hỏi, và nộp bài tự động khi hết gi�?.',

            highlights: ['�?ồng hồ đếm ngược', 'Nộp bài tự động', 'Chống gian lận'],

        },

        {

            icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',

            title: 'Thống kê & Phân tích',

            desc: 'Biểu đồ trực quan thể hiện kết quả thi, điểm mạnh, điểm yếu. Giúp sinh viên và giảng viên đánh giá hiệu quả học tập.',

            highlights: ['Biểu đồ tiến trình', 'Phân tích điểm yếu', 'Báo cáo chi tiết'],

        },

        {

            icon: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',

            title: 'Xem lại & Giải thích',

            desc: 'Sau khi nộp bài, xem lại toàn bộ đáp án với phần giải thích chi tiết. Câu đúng hiển thị xanh, câu sai hiển thị đề kèm đáp án đúng.',

            highlights: ['Giải thích chi tiết', '�?ánh dấu đúng/sai', 'Học từ sai lầm'],

        },

        {

            icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z',

            title: 'Quản lý lớp học',

            desc: 'Tạo và quản lý nhóm lớp, chia sẻ đề thi cho nhóm. Theo dõi tiến độ học tập của từng thành viên trong lớp.',

            highlights: ['Tạo lớp học', 'Chia sẻ đề thi', 'Theo dõi tiến độ'],

        },

        {

            icon: 'M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z',

            title: 'Học m?i lúc m?i nơi',

            desc: 'Giao diện responsive tương thích m?i thiết bị. Học tập và ôn luyện trên điện thoại, máy tính bảng hay laptop đều mượt mà.',

            highlights: ['Responsive 100%', 'Offline mode', '�?ồng bộ đa thiết bị'],

        },

    ];



    return (

        <div style={{ fontFamily: "'Be Vietnam Pro', 'Inter', sans-serif", color: '#1a1a2e', background: '#fff', overflowX: 'hidden' }}>



            {/* -------- HERO BANNER -------- */}

            <section style={{

                background: 'linear-gradient(135deg, #4158D0 0%, #6C63FF 30%, #C850C0 70%, #D23CFF 100%)',

                padding: '64px 24px 0', textAlign: 'center', position: 'relative', overflow: 'hidden',

                minHeight: 480,

            }}>

                {/* Subtle overlay pattern */}

                <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.06) 0%, transparent 50%)', pointerEvents: 'none' }} />

                <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 80% 30%, rgba(255,255,255,0.04) 0%, transparent 40%)', pointerEvents: 'none' }} />



                <div style={{ position: 'relative', zIndex: 1, maxWidth: 800, margin: '0 auto' }}>

                    <Reveal>

                        <span style={{

                            display: 'inline-block', border: '2px solid rgba(255,255,255,0.5)',

                            borderRadius: 50, padding: '8px 24px', fontSize: 14, fontWeight: 500,

                            color: '#fff', marginBottom: 24, cursor: 'default',

                        }}>

                            Tối ưu cho trắc nghiệm

                        </span>

                    </Reveal>



                    <Reveal delay={0.1}>

                        <h1 style={{

                            fontSize: 'clamp(26px, 4vw, 42px)', fontWeight: 800, color: '#fff',

                            lineHeight: 1.2, margin: '0 0 16px',

                        }}>

                            Đa dạng tính năng thân thiện <br />và dễ sử dụng

                        </h1>

                    </Reveal>



                    <Reveal delay={0.15}>

                        <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.8)', maxWidth: 560, margin: '0 auto 40px', lineHeight: 1.7 }}>

                            Khám phá bộ tính năng vượt trội của QuizzOnline giúp bạn quản lý, học tập và thi trắc nghiệm hiệu quả hơn

                        </p>

                    </Reveal>



                    {/* Preview screenshot */}

                    <Reveal delay={0.25}>

                        <div style={{

                            maxWidth: 900, margin: '0 auto', borderRadius: '16px 16px 0 0', overflow: 'hidden',

                            boxShadow: '0 -4px 40px rgba(0,0,0,0.2)',

                            transform: 'translateY(40px)',

                        }}>

                            {/* 👨\u201cố Thay hình: public/assets/features/banner.png */}

                            <img src="/assets/features/banner.png" alt="QuizzOnline Dashboard"

                                style={{ width: '100%', height: 'auto', display: 'block' }} />

                        </div>

                    </Reveal>

                </div>



                {/* -- Curved bottom edge (smooth symmetric arc) -- */}

                <svg style={{ position: 'absolute', bottom: -1, left: 0, width: '100%', height: 160, pointerEvents: 'none' }}

                    viewBox="0 0 1440 160" preserveAspectRatio="none">

                    <path d="M0,160 L0,0 Q720,160 1440,0 L1440,160 Z" fill="#fff" />

                </svg>

            </section>



            {/* Spacer for overlapping image */}

            <div style={{ height: 40, background: '#fff' }} />



            {/* -------- SOLUTIONS SECTION -------- */}

            <section style={{ padding: '48px 0 72px', background: '#fff' }}>

                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px' }}>



                    <Reveal>

                        <h2 style={{ textAlign: 'center', fontSize: 'clamp(24px, 3vw, 34px)', fontWeight: 800, marginBottom: 48, color: '#1a1a2e' }}>

                            Toàn bộ giải pháp từ <span style={grad}>QuizzOnline</span>

                        </h2>

                    </Reveal>



                    {/* -- Solution block: Tạo đề thi nhanh -- */}

                    <SolutionBlock

                        title="Tạo đề thi nhanh"

                        desc="Chỉ vài thao tác đơn giản, nhanh chóng, bạn đã có thể biên tập được bộ đề thi trắc nghiệm của mình và chia sẻ đến cộng đồng, nhóm học tập hoặc tự học."

                        tabs={[

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" /></svg>,

                                label: 'Tạo đề thi với AI',

                                sublabel: 'Sử dụng tài liệu có sẵn và tạo đề với AI.',

                            },

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>,

                                label: 'Tự động tạo đề với AI',

                                sublabel: 'Hãy đưa ra yêu cầu về đề thi của bạn.',

                            },

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>,

                                label: 'Tạo đề nhanh bằng văn bản',

                                sublabel: 'Tạo hàng loạt câu hỏi trắc nghiệm.',

                            },

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="21" x2="9" y2="9" /></svg>,

                                label: 'Tạo đề bằng trình soạn thảo',

                                sublabel: 'Chỉnh sửa chi tiết từng câu hỏi trắc nghiệm.',

                            },

                        ]}

                        details={[

                            {

                                badge: 'Tối ưu', heading: 'Tạo đề thi với AI',

                                text: 'QuizzOnline đã tích hợp công cụ AI thông minh giúp bạn tối ưu hoá quá trình tạo đề thi. AI có thể phân tích đề thi từ tài liệu dạng văn bản hoặc chụp ảnh và xuất trên hệ thống.',

                                image: '/assets/features/solution_ai.png',

                            },

                            {

                                badge: 'Nhanh', heading: 'Tự động tạo đề với AI',

                                text: 'Chỉ cần mô tả yêu cầu, AI sẽ tự động tạo ra bộ câu hỏi trắc nghiệm hoàn chỉnh. Tiết kiệm th?i gian biên soạn lên tới 90%.',

                                image: '/assets/features/feature_1.png',

                            },

                            {

                                badge: 'Linh hoạt', heading: 'Tạo đề nhanh bằng văn bản',

                                text: 'Nhập văn bản câu hỏi theo định dạng có sẵn và hệ thống sẽ tự động chuyển đổi thành đề thi trắc nghiệm hoàn chỉnh.',

                                image: '/assets/features/feature_2.png',

                            },

                            {

                                badge: 'Chi tiết', heading: 'Tạo đề bằng trình soạn thảo',

                                text: 'Trình soạn thảo câu hỏi trực quan giúp bạn tuỳ chỉnh từng chi tiết: thêm hình ảnh, công thức toán, giải thích đáp án.',

                                image: '/assets/features/feature_3.png',

                            },

                        ]}

                    />



                    {/* Spacer */}

                    <div style={{ height: 56 }} />



                    {/* -- Solution block 2: Mọi hình thức trắc nghiệm -- */}

                    <SolutionBlock

                        badge="Đa dạng"

                        title="Mọi hình thức trắc nghiệm"

                        desc="Hệ thống đề thi trên QuizzOnline đa dạng các lĩnh vực của nhiều cấp học, trường đại học. đọc thi luôn được cập nhật đa dạng, mới nhất bởi người dùng là các giảng viên, học viên."

                        bgColor="#f6f8ff"

                        tabs={[

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></svg>,

                                label: 'Một đáp án, nhiều đáp án',

                                sublabel: 'Câu hỏi trắc nghiệm 1 đáp án, nhiều đáp án.',

                            },

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 11 12 14 22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>,

                                label: 'Trắc nghiệm đúng sai',

                                sublabel: 'Lựa ch?n đáp án đúng - sai.',

                            },

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="17" y1="10" x2="3" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="17" y1="18" x2="3" y2="18" /></svg>,

                                label: 'Trắc nghiệm điền từ, nối từ',

                                sublabel: 'Tạo thành câu có nghĩa.',

                            },

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>,

                                label: 'Trắc nghiệm đọc hiểu',

                                sublabel: 'Đọc đoạn văn và trả lời câu hỏi.',

                            },

                        ]}

                        details={[

                            {

                                badge: 'Đa dạng', heading: 'Một đáp án, nhiều đáp án',

                                text: 'Là loại câu hỏi trắc nghiệm phổ biến nhất, bạn có thể tạo câu hỏi với 1 đáp án đúng hoặc nhiều đáp án đúng.',

                                image: '/assets/features/solution_ai.png',

                            },

                            {

                                badge: 'Đa dạng', heading: 'Trắc nghiệm đúng sai',

                                text: 'Dạng câu hỏi đúng/sai giúp kiểm tra nhanh kiến thức cơ bản. Sinh viên ch?n đúng hoặc sai cho mỗi phát biểu.',

                                image: '/assets/features/solution_ai.png',

                            },

                            {

                                badge: 'Đa dạng', heading: 'Trắc nghiệm điền từ, nối từ',

                                text: 'Bài tập điền từ và nối từ giúp kiểm tra khả năng hiểu ngữ cảnh và vốn từ vựng của người học.',

                                image: '/assets/features/solution_ai.png',

                            },

                            {

                                badge: 'Đa dạng', heading: 'Trắc nghiệm đọc hiểu',

                                text: 'đọc đoạn văn bản và trả lời các câu hỏi liên quan. Kiểm tra khả năng phân tích và suy luận của người học.',

                                image: '/assets/features/solution_ai.png',

                            },

                        ]}

                    />



                    {/* Spacer */}

                    <div style={{ height: 56 }} />



                    {/* -- Solution block 3: Chế độ thi -- */}

                    <SolutionBlock

                        badge="Hiệu quả"

                        title="Chế độ thi"

                        desc="Với nhiều hình thức thi, QuizzOnline mang lại cho bạn trải nghiệm thi như thi thật, đồng th?i giúp bạn ôn bài tốt trước khi vào phòng thi."

                        tabs={[

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>,

                                label: 'Ôn thi',

                                sublabel: 'Tổng ôn kiến thức nhanh, hiệu quả.',

                            },

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 11 12 14 22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>,

                                label: 'Thi thử',

                                sublabel: 'Làm quen với hình thức thi thật.',

                            },

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>,

                                label: 'Học với Flashcard',

                                sublabel: 'Ghi nhớ kiến thức thần tốc.',

                            },

                            {

                                icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>,

                                label: 'Kiểm tra, giao bài tập',

                                sublabel: 'Quản lý lớp học, nhóm học tập hiệu quả.',

                            },

                        ]}

                        details={[

                            {

                                badge: 'Hiệu quả', heading: 'Ôn thi',

                                text: 'Tính năng Ôn thi giúp bạn tổng ôn khối lượng kiến thức khổng lồ. Phương pháp này hỗ trợ người học nắm được kiến thức trọng tâm và tổng quan của chương trình học.',

                                image: '/assets/features/solution_ai.png',

                            },

                            {

                                badge: 'Hiệu quả', heading: 'Thi thử',

                                text: 'Chế độ thi thử mô ph�?ng phòng thi thật với đồng hồ đếm ngược, giới hạn th?i gian và chấm điểm tự động. Giúp bạn sẵn sàng cho kỳ thi chính thức.',

                                image: '/assets/features/solution_ai.png',

                            },

                            {

                                badge: 'Hiệu quả', heading: 'Học với Flashcard',

                                text: 'Flashcard giúp ghi nhớ kiến thức nhanh chóng qua phương pháp lặp lại ngắt quãng. Lật thẻ, ôn tập và kiểm tra bản thân m?i lúc m?i nơi.',

                                image: '/assets/features/solution_ai.png',

                            },

                            {

                                badge: 'Hiệu quả', heading: 'Kiểm tra, giao bài tập',

                                text: 'Giảng viên có thể tạo bài kiểm tra và giao bài tập cho lớp học. Theo dõi tiến độ, điểm số và đánh giá kết quả học tập của sinh viên.',

                                image: '/assets/features/solution_ai.png',

                            },

                        ]}

                    />

                </div>

            </section>



            {/* -------- FOOTER -------- */}

            <footer style={{ background: '#0f172a', color: '#fff', padding: '44px 0 0' }}>

                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px' }}>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 32, paddingBottom: 28 }}>

                        <div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>

                                <div style={{ width: 32, height: 32, borderRadius: 10, background: 'linear-gradient(135deg,#3E65FE,#D23CFF)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 14 }}>Q</div>

                                <span style={{ fontSize: 17, fontWeight: 700 }}>Quizz<span style={{ color: '#818cf8' }}>Online</span></span>

                            </div>

                            <p style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.7 }}>Nền tảng thi trắc nghiệm online hàng đầu Việt Nam.</p>

                        </div>

                        {[

                            { title: 'Sản phẩm', links: ['Tính năng', 'Bảng giá', 'Đăng ký'] },

                            { title: 'Hỗ trợ', links: ['Liên hệ', 'FAQ', 'Tin tức'] },

                            { title: 'Pháp lý', links: ['Điều khoản', 'Bảo mật'] },

                        ].map((col, i) => (

                            <div key={i}>

                                <h4 style={{ fontSize: 13, fontWeight: 700, color: '#e2e8f0', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{col.title}</h4>

                                {col.links.map((l, j) => (

                                    <div key={j} style={{ fontSize: 13, color: '#64748b', marginBottom: 8, cursor: 'pointer', transition: 'color 0.15s' }}

                                        onMouseEnter={e => e.currentTarget.style.color = '#c7d2fe'}

                                        onMouseLeave={e => e.currentTarget.style.color = '#64748b'}>{l}</div>

                                ))}

                            </div>

                        ))}

                    </div>

                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '16px 0', textAlign: 'center', fontSize: 12, color: '#475569' }}>

                        © 2026 QuizzOnline. All rights reserved.

                    </div>

                </div>

            </footer>

        </div>

    );

}


