import { Link } from 'react-router-dom';

import { useState, useEffect, useRef, useCallback } from 'react';

import AutoQuizFlow from '../../components/home/AutoQuizFlow';



/* -- Typed\u2018text effect ----------------------------------- */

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

                if (text.length === 0) { setDeleting(false); setWordIdx(p => p + 1); }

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



/* -- Scroll\u2018reveal hook ---------------------------------- */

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



/* reusable reveal wrapper */

function Reveal({ children, delay = 0, direction = 'up', style = {} }) {

    const [ref, visible] = useReveal(0.12);

    const transforms = { up: 'translateY(40px)', down: 'translateY(-30px)', left: 'translateX(50px)', right: 'translateX(-50px)' };

    return (

        <div ref={ref} style={{

            ...style,

            opacity: visible ? 1 : 0,

            transform: visible ? 'none' : transforms[direction],

            transition: `opacity 0.7s ease ${delay}s, transform 0.7s ease ${delay}s`,

        }}>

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

        const obs = new IntersectionObserver(([entry]) => {

            if (entry.isIntersecting && !hasRun.current) {

                hasRun.current = true;

                const duration = 1500;

                const start = performance.now();

                const step = (now) => {

                    const progress = Math.min((now - start) / duration, 1);

                    const eased = 1 - Math.pow(1 - progress, 3);   // ease-out cubic

                    setCount(Math.round(eased * target));

                    if (progress < 1) requestAnimationFrame(step);

                };

                requestAnimationFrame(step);

                obs.unobserve(el);

            }

        }, { threshold: 0.3 });

        obs.observe(el);

        return () => obs.disconnect();

    }, [target]);



    return <span ref={ref}>{count}{suffix}</span>;

}



/* -- Gradient text helper -------------------------------- */

const grad = { backgroundImage: 'linear-gradient(90deg,#3E65FE,#D23CFF)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' };



/* ------------------------------------------------------- */

export default function LandingPage() {



    return (

        <div style={{ fontFamily: "'Inter', sans-serif", color: '#1a1a2e', background: '#fff', overflowX: 'hidden' }}>



            {/* -------- HERO -------- */}

            <section style={{ background: 'linear-gradient(170deg, #f0f4ff 0%, #fff 55%, #faf5ff 100%)', padding: '56px 0 72px' }}>

                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px', display: 'flex', alignItems: 'center', gap: 48, flexWrap: 'wrap' }}>



                    {/* Left */}

                    <div style={{ flex: '1 1 460px', minWidth: 300 }}>

                        <Reveal delay={0}>

                            <span style={{

                                display: 'inline-block', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)',

                                borderRadius: 50, padding: 1,

                            }}>

                                <span style={{ display: 'inline-block', background: '#fff', borderRadius: 50, padding: '6px 18px' }}>

                                    <span style={{ fontSize: 12, fontWeight: 600, ...grad }}>

                                        #1 Nền tảng thi trắc nghiệm online tốt nhất

                                    </span>

                                </span>

                            </span>

                        </Reveal>



                        <Reveal delay={0.1}>

                            <h1 style={{ fontSize: 'clamp(28px, 3.8vw, 44px)', fontWeight: 800, lineHeight: 1.18, margin: '22px 0 0' }}>

                                Có một cách đơn giản hơn để

                            </h1>

                        </Reveal>

                        <Reveal delay={0.15}>

                            <h1 style={{ fontSize: 'clamp(28px, 3.8vw, 44px)', fontWeight: 800, lineHeight: 1.18, margin: '4px 0', ...grad, minHeight: 'clamp(34px,4.4vw,52px)' }}>

                                <TypedText words={['tạo nhanh đề thi', 'kiểm tra kiến thức', 'ôn luyện hiệu quả']} />

                            </h1>

                        </Reveal>

                        <Reveal delay={0.2}>

                            <h1 style={{ fontSize: 'clamp(28px, 3.8vw, 44px)', fontWeight: 800, lineHeight: 1.18, margin: 0 }}>

                                trắc nghiệm online

                            </h1>

                        </Reveal>



                        <Reveal delay={0.25}>

                            <div style={{ width: 72, height: 4, borderRadius: 4, background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', margin: '22px 0' }} />

                        </Reveal>



                        <Reveal delay={0.3}>

                            <p style={{ fontSize: 15, color: '#4a4a68', lineHeight: 1.75, maxWidth: 460, margin: '0 0 18px' }}>

                                Tạo câu hỏi và đề thi nhanh với những giải pháp thông minh. QuizzOnline tận dụng sức mạnh công nghệ để nâng cao trình độ học tập của bạn.

                            </p>

                        </Reveal>



                        {/* Avatars + rating */}

                        <Reveal delay={0.35}>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>

                                <div style={{ display: 'flex' }}>
                                    {['/assets/avatars/avatar_1.png', '/assets/avatars/avatar_2.png', '/assets/avatars/avatar_3.png', '/assets/avatars/avatar_1.png'].map((src, i) => (
                                        <div key={i} style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg,#3E65FE,#D23CFF)', padding: 2, marginLeft: i ? -10 : 0, position: 'relative', zIndex: 5 - i }}>
                                            <img src={src} alt="User" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', border: '1px solid #fff' }} />
                                        </div>
                                    ))}
                                </div>
                                <span style={{ fontSize: 13, fontWeight: 600, ...grad }}>Hơn 200.000+ khách hàng đã yêu thích sử dụng</span>

                            </div>

                            <div style={{ display: 'flex', gap: 3, marginBottom: 20 }}>

                                {[1, 2, 3, 4, 5].map(i => <svg key={i} width="17" height="17" viewBox="0 0 24 24" fill="#FEC73B"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>)}

                            </div>

                        </Reveal>



                        {/* CTA */}

                        <Reveal delay={0.4}>

                            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>

                                <Link to="/register" style={{

                                    display: 'inline-flex', alignItems: 'center', gap: 8, padding: '13px 26px',

                                    background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', color: '#fff', fontWeight: 600,

                                    fontSize: 14, borderRadius: 50, textDecoration: 'none', boxShadow: '0 4px 16px rgba(62,101,254,0.22)',

                                    transition: 'transform 0.2s, box-shadow 0.2s',

                                }}

                                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(62,101,254,0.32)'; }}

                                    onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(62,101,254,0.22)'; }}

                                >🚀 Bắt đầu miễn phí</Link>

                                <Link to="/login" style={{

                                    display: 'inline-flex', alignItems: 'center', gap: 8, padding: '13px 26px',

                                    background: '#fff', color: '#4a4a68', fontWeight: 600, fontSize: 14,

                                    borderRadius: 50, textDecoration: 'none', border: '1px solid #e2e8f0',

                                    transition: 'border-color 0.2s, color 0.2s',

                                }}

                                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#3E65FE'; e.currentTarget.style.color = '#3E65FE'; }}

                                    onMouseLeave={e => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = '#4a4a68'; }}

                                >🔍 Tìm kiếm đề thi</Link>

                            </div>

                        </Reveal>

                    </div>



                    {/* Right - preview */}

                    <Reveal delay={0.3} direction="left" style={{ flex: '1 1 440px', minWidth: 280 }}>

                        <div style={{ borderRadius: 18, padding: 3, background: 'linear-gradient(135deg,#3E65FE,#D23CFF)', boxShadow: '0 24px 64px rgba(62,101,254,0.12)' }}>

                            <div style={{ background: '#fff', borderRadius: 16, padding: '22px 26px' }}>

                                <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>

                                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#ff5f57' }} />

                                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#febc2e' }} />

                                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#28c840' }} />

                                    <span style={{ flex: 1 }} />

                                    <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'monospace', background: '#f6f8ff', padding: '2px 10px', borderRadius: 6 }}>quizzonline.vn</span>

                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>

                                    {[

                                        { icon: '📐', title: 'Toán Đại số', info: '10 câu · 30 phút', badge: 'Trung bình', bg: '#fef3c7', bc: '#d97706' },

                                        { icon: '💻', title: 'JavaScript', info: '10 câu · 25 phút', badge: 'Dễ', bg: '#d1fae5', bc: '#059669' },

                                        { icon: '📝', title: 'Tiếng Anh TOEIC', info: '10 câu · 20 phút', badge: 'Khó', bg: '#fee2e2', bc: '#dc2626' },

                                    ].map((c, i) => (

                                        <div key={i} style={{ background: '#f6f8ff', borderRadius: 12, padding: 14, border: '1px solid #eef0f4', transition: 'border-color 0.2s' }}

                                            onMouseEnter={e => e.currentTarget.style.borderColor = '#c7d2fe'}

                                            onMouseLeave={e => e.currentTarget.style.borderColor = '#eef0f4'}>

                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>

                                                <span style={{ fontSize: 20 }}>{c.icon}</span>

                                                <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 4, background: c.bg, color: c.bc, textTransform: 'uppercase' }}>{c.badge}</span>

                                            </div>

                                            <div style={{ fontSize: 13, fontWeight: 600, color: '#1a1a2e' }}>{c.title}</div>

                                            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{c.info}</div>

                                        </div>

                                    ))}

                                </div>

                            </div>

                        </div>

                    </Reveal>

                </div>

            </section>


            <AutoQuizFlow />



            {/* -------- TRUSTED BY -------- */}

            <section style={{ padding: '56px 0', overflow: 'hidden' }}>

                <Reveal>

                    <p style={{ textAlign: 'center', fontSize: 'clamp(18px, 2.6vw, 26px)', fontWeight: 700, color: '#1a1a2e', maxWidth: 620, margin: '0 auto 36px', padding: '0 24px', lineHeight: 1.5 }}>

                        Được cộng đồng sinh viên, trường đại học và doanh nghiệp trên{' '}

                        <span style={grad}>cả nước tin cậy</span>

                    </p>

                </Reveal>



                {/* Logo carousel - just images, like EduQuiz */}

                <div style={{ display: 'flex', gap: 16, animation: 'scrollLogos 30s linear infinite', whiteSpace: 'nowrap', alignItems: 'center' }}>

                    {[...Array(3)].map((_, set) => (

                        <div key={set} style={{ display: 'flex', gap: 16, flexShrink: 0, alignItems: 'center' }}>

                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (

                                <div key={n} style={{ flexShrink: 0, width: 88, height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>

                                    <img

                                        src={`/assets/partners/partner_${n}.${n === 4 ? 'jpg' : 'png'}`}

                                        alt="Đối tác"

                                        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}

                                    />

                                </div>

                            ))}

                        </div>

                    ))}

                </div>

            </section>



            {/* -------- TARGET USERS (EduQuiz style) -------- */}

            <section style={{ padding: '48px 0', borderTop: '1px solid #eef0f4' }}>

                <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px' }}>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 0 }}>

                        {[

                            {

                                title: 'Sinh viên',

                                desc: 'Nền tảng trao đổi đề thi, tài liệu học tập. Thông qua việc tự tạo đề, sinh viên có thể tự học với bộ tài liệu phù hợp đồng thời chia sẻ cho nhóm học tập.',

                                iconPath: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 3a4 4 0 100 8 4 4 0 000-8zM22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75',

                            },

                            {

                                title: 'Giảng viên',

                                desc: 'Thao tác tạo đề đơn giản, chính xác cùng phương pháp đánh giá hiệu quả, giúp giảng viên dễ dàng quản lý bài giảng và chất lượng giảng dạy.',

                                iconPath: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',

                            },

                            {

                                title: 'Trung tâm đào tạo',

                                desc: 'Nền tảng hỗ trợ chi tiết về kỹ thuật giúp các doanh nghiệp nhanh chóng tổ chức và sắp xếp các nội dung đào tạo cho cán bộ công nhân viên.',

                                iconPath: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',

                            },

                        ].map((item, i) => (

                            <Reveal key={i} delay={i * 0.12} style={{

                                flex: '1 1 300px', padding: '0 28px',

                                borderLeft: i > 0 ? '1px solid #eef0f4' : 'none',

                            }}>

                                <div>

                                    {/* Icon */}

                                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>

                                        <div style={{

                                            width: 36, height: 36, borderRadius: '50%',

                                            background: '#f0f4ff', display: 'flex',

                                            alignItems: 'center', justifyContent: 'center',

                                            color: '#3E65FE', flexShrink: 0,

                                        }}>

                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">

                                                <path d={item.iconPath} />

                                            </svg>

                                        </div>

                                        <span style={{ fontSize: 16, fontWeight: 700, color: '#1a1a2e' }}>{item.title}</span>

                                    </div>



                                    {/* Description */}

                                    <p style={{ fontSize: 14, color: '#4a4a68', lineHeight: 1.75, margin: '0 0 18px', minHeight: 80 }}>

                                        {item.desc}

                                    </p>



                                    {/* CTA link */}

                                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}

                                        onMouseEnter={e => e.currentTarget.querySelector('svg').style.transform = 'translateX(3px)'}

                                        onMouseLeave={e => e.currentTarget.querySelector('svg').style.transform = 'none'}>

                                        <span style={{ fontSize: 14, fontWeight: 600, ...grad }}>Bắt đầu</span>

                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D23CFF" strokeWidth="2" style={{ transition: 'transform 0.2s' }}>

                                            <path d="M9 18l6-6-6-6" />

                                        </svg>

                                    </div>

                                </div>

                            </Reveal>

                        ))}

                    </div>

                </div>

            </section>



            {/* -------- FEATURES -------- */}

            <section id="features" style={{ padding: '80px 0', background: 'linear-gradient(180deg, #fff 0%, #f6f8ff 50%, #fff 100%)' }}>

                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px' }}>

                    <Reveal>

                        <h2 style={{ textAlign: 'center', fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 700, marginBottom: 56, ...grad }}>

                            Nền tảng học tập linh hoạt và dễ sử dụng

                        </h2>

                    </Reveal>



                    {/* Feature 1 \u201d text left, image right */}

                    <div style={{ display: 'flex', gap: 48, alignItems: 'center', marginBottom: 80, flexWrap: 'wrap' }}>

                        <Reveal delay={0} style={{ flex: '1 1 420px', minWidth: 280 }}>

                            <span style={{ display: 'inline-block', padding: '7px 18px', borderRadius: 50, fontSize: 11, fontWeight: 700, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>NHANH</span>

                            <h3 style={{ fontSize: 'clamp(20px, 2.6vw, 26px)', fontWeight: 700, margin: '0 0 4px' }}>

                                <span style={grad}>Tự động</span> tạo câu hỏi và đề thi trắc nghiệm

                            </h3>

                            <div style={{ marginTop: 18 }}>

                                {['Tạo đề nhanh với vài cú nhấp chuột. Bằng cách nhập file tài liệu định dạng WORD hoặc PDF, AI sẽ giúp bạn tạo đề chính xác 100% trong vài phút.', 'Tối ưu trải nghiệm, tiết kiệm thời gian, công sức, đảm bảo tính khách quan và có thêm thời gian nghiên cứu, học tập.'].map((t, i) => (

                                    <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 14 }}>

                                        <div style={{ width: 20, height: 20, borderRadius: 6, background: 'linear-gradient(135deg,#a855f7,#d946ef)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 3 }}>
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
                                        </div>

                                        <span style={{ fontSize: 14, color: '#4a4a68', lineHeight: 1.7 }}>{t}</span>

                                    </div>

                                ))}

                            </div>

                            <Link to="/register" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 8, padding: '11px 22px', borderRadius: 50, fontSize: 13, fontWeight: 600, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textDecoration: 'none', boxShadow: '0 2px 8px rgba(62,101,254,0.18)', transition: 'transform 0.2s' }}

                                onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}

                                onMouseLeave={e => e.currentTarget.style.transform = 'none'}>Bắt đầu ngay</Link>

                        </Reveal>

                        {/* 👨\u201cố Thay hình: public/assets/features/feature_1.png */}

                        <Reveal delay={0.2} direction="left" style={{ flex: '1 1 420px', minWidth: 280 }}>

                            <div style={{ borderRadius: 16, overflow: 'hidden', boxShadow: '0 8px 40px rgba(62,101,254,0.1)' }}>

                                <img src="/assets/features/feature_1.png" alt="Tự động tạo đề thi" style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 16 }} />

                            </div>

                        </Reveal>

                    </div>



                    {/* Feature 2 \u201d image left, text right */}

                    <div style={{ display: 'flex', gap: 48, alignItems: 'center', marginBottom: 80, flexWrap: 'wrap' }}>

                        {/* 👨\u201cố Thay hình: public/assets/features/feature_2.png */}

                        <Reveal delay={0} direction="right" style={{ flex: '1 1 420px', minWidth: 280, order: 0 }}>

                            <div style={{ borderRadius: 16, overflow: 'hidden', boxShadow: '0 8px 40px rgba(62,101,254,0.1)' }}>

                                <img src="/assets/features/feature_2.png" alt="Cá nhân hóa học tập" style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 16 }} />

                            </div>

                        </Reveal>

                        <Reveal delay={0.2} style={{ flex: '1 1 420px', minWidth: 280, order: 1 }}>

                            <span style={{ display: 'inline-block', padding: '7px 18px', borderRadius: 50, fontSize: 11, fontWeight: 700, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>TỐI ƯU</span>

                            <h3 style={{ fontSize: 'clamp(20px, 2.6vw, 26px)', fontWeight: 700, margin: '0 0 4px' }}>

                                Thân thiện dễ sử dụng, <span style={grad}>cá nhân hóa</span> việc học tập

                            </h3>

                            <div style={{ marginTop: 18 }}>

                                {['Giao diện được thiết kế trực quan, thân thiện giúp người dùng thực hiện thao tác nhanh chóng và sử dụng được tối đa các tính năng hữu ích.', 'Bằng cách cá nhân hóa, mỗi người dùng có trải nghiệm riêng và xây dựng lộ trình học tập phù hợp cho chính mình.'].map((t, i) => (

                                    <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 14 }}>

                                        <div style={{ width: 20, height: 20, borderRadius: 6, background: 'linear-gradient(135deg,#a855f7,#d946ef)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 3 }}>
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
                                        </div>

                                        <span style={{ fontSize: 14, color: '#4a4a68', lineHeight: 1.7 }}>{t}</span>

                                    </div>

                                ))}

                            </div>

                            <Link to="/register" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 8, padding: '11px 22px', borderRadius: 50, fontSize: 13, fontWeight: 600, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textDecoration: 'none', boxShadow: '0 2px 8px rgba(62,101,254,0.18)', transition: 'transform 0.2s' }}

                                onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}

                                onMouseLeave={e => e.currentTarget.style.transform = 'none'}>Bắt đầu ngay</Link>

                        </Reveal>

                    </div>



                    {/* Feature 3 \u201d text left, image right */}

                    <div style={{ display: 'flex', gap: 48, alignItems: 'center', flexWrap: 'wrap' }}>

                        <Reveal delay={0} style={{ flex: '1 1 420px', minWidth: 280 }}>

                            <span style={{ display: 'inline-block', padding: '7px 18px', borderRadius: 50, fontSize: 11, fontWeight: 700, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>LINH HOẠT</span>

                            <h3 style={{ fontSize: 'clamp(20px, 2.6vw, 26px)', fontWeight: 700, margin: '0 0 4px' }}>

                                Học tập <span style={grad}>mọi lúc mọi nơi</span>

                            </h3>

                            <div style={{ marginTop: 18 }}>

                                {['Bất kể bạn đang ở đâu, chỉ cần có thiết bị kết nối internet, bạn đều có thể học tập.', 'Bạn có thể học trên điện thoại thông minh, máy tính bảng, laptop hoặc máy tính để bàn.'].map((t, i) => (

                                    <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 14 }}>

                                        <div style={{ width: 20, height: 20, borderRadius: 6, background: 'linear-gradient(135deg,#a855f7,#d946ef)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 3 }}>
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
                                        </div>

                                        <span style={{ fontSize: 14, color: '#4a4a68', lineHeight: 1.7 }}>{t}</span>

                                    </div>

                                ))}

                            </div>

                            <Link to="/register" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 8, padding: '11px 22px', borderRadius: 50, fontSize: 13, fontWeight: 600, color: '#fff', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)', textDecoration: 'none', boxShadow: '0 2px 8px rgba(62,101,254,0.18)', transition: 'transform 0.2s' }}

                                onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}

                                onMouseLeave={e => e.currentTarget.style.transform = 'none'}>Bắt đầu ngay</Link>

                        </Reveal>

                        {/* 👨\u201cố Thay hình: public/assets/features/feature_3.png */}

                        <Reveal delay={0.2} direction="left" style={{ flex: '1 1 420px', minWidth: 280 }}>

                            <div style={{ borderRadius: 16, overflow: 'hidden', boxShadow: '0 8px 40px rgba(62,101,254,0.1)' }}>

                                <img src="/assets/features/feature_3.png" alt="Học mọi lúc mọi nơi" style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 16 }} />

                            </div>

                        </Reveal>

                    </div>

                </div>

            </section>



            {/* -------- STATS (animated count-up) -------- */}

            <section id="about" style={{ padding: '64px 0', background: '#fff' }}>

                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px' }}>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>

                        {[{ value: 100, suffix: '+', label: 'Bài thi', icon: '📝' }, { value: 10, suffix: 'K+', label: 'Người dùng', icon: '👥' }, { value: 5, suffix: 'K+', label: 'Câu hỏi', icon: '💡' }, { value: 50, suffix: 'K+', label: 'Lượt thi', icon: '🎯' }].map((s, i) => (

                            <Reveal key={i} delay={i * 0.1}>

                                <div style={{ textAlign: 'center', padding: 26, borderRadius: 16, border: '1px solid #eef0f4', background: '#f6f8ff', transition: 'transform 0.3s, box-shadow 0.3s' }}

                                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(62,101,254,0.06)'; }}

                                    onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'none'; }}>

                                    <div style={{ fontSize: 26, marginBottom: 6 }}>{s.icon}</div>

                                    <div style={{ fontSize: 30, fontWeight: 800, color: '#1a1a2e' }}>

                                        <CountUp target={s.value} suffix={s.suffix} />

                                    </div>

                                    <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>{s.label}</div>

                                </div>

                            </Reveal>

                        ))}

                    </div>

                </div>

            </section>



            {/* -------- TESTIMONIALS -------- */}

            <section id="testimonials" style={{ padding: '72px 0', background: '#f6f8ff' }}>

                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px' }}>

                    <Reveal>

                        <h2 style={{ textAlign: 'center', fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 700, marginBottom: 36 }}>

                            <span style={grad}>Phản hồi</span> từ người dùng

                        </h2>

                    </Reveal>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>

                        {[

                            { name: 'Trần Minh Anh', school: 'ĐH Bách khoa Hà Nội', text: 'QuizzOnline giúp mình ôn thi cuối kỳ cực hiệu quả. Kho đề phong phú, giao diện dễ sử dụng. Mình đã đạt điểm A nhờ luyện tập trên đây!', avatar: '/assets/avatars/avatar_1.png' },

                            { name: 'Nguyễn Hải Yến', school: 'ĐH Kinh tế Quốc dân', text: 'Tính năng xem lại đáp án và giải thích chi tiết là điều mình thích nhất. Giúp mình hiểu sai ở đâu và cải thiện nhanh chóng.', avatar: '/assets/avatars/avatar_2.png' },

                            { name: 'Phạm Đức Hùng', school: 'ĐH Công nghệ TP.HCM', text: 'Giao diện trực quan, phòng thi ảo như thi thật. Đồng hồ đếm ngược tạo áp lực vừa đủ để mình làm quen với kỳ thi thực tế.', avatar: '/assets/avatars/avatar_3.png' },

                        ].map((r, i) => (

                            <Reveal key={i} delay={i * 0.12}>

                                <div style={{

                                    background: '#fff', borderRadius: 16, padding: 24, border: '1px solid #eef0f4',

                                    transition: 'box-shadow 0.3s, transform 0.3s', height: '100%', position: 'relative',

                                }}

                                    onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 8px 30px rgba(62,101,254,0.07)'; e.currentTarget.style.transform = 'translateY(-3px)'; }}

                                    onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.transform = 'none'; }}>

                                    {/* Quote icon */}

                                    <div style={{ position: 'absolute', top: 16, right: 20, fontSize: 32, opacity: 0.06, fontWeight: 900, color: '#3E65FE' }}>"</div>



                                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>

                                        {/* Avatar with gradient ring */}

                                        <div style={{

                                            width: 48, height: 48, borderRadius: '50%', padding: 2, flexShrink: 0,

                                            background: 'linear-gradient(135deg,#3E65FE,#D23CFF)',

                                        }}>

                                            <img src={r.avatar} alt={r.name} style={{

                                                width: '100%', height: '100%', borderRadius: '50%',

                                                objectFit: 'cover', border: '2px solid #fff',

                                            }} />

                                        </div>

                                        <div>

                                            <div style={{ fontSize: 14, fontWeight: 600, color: '#1a1a2e' }}>{r.name}</div>

                                            <div style={{ fontSize: 12, color: '#94a3b8' }}>{r.school}</div>

                                        </div>

                                    </div>

                                    <div style={{ display: 'flex', gap: 3, marginBottom: 12 }}>

                                        {[1, 2, 3, 4, 5].map(s => <svg key={s} width="15" height="15" viewBox="0 0 24 24" fill="#FEC73B"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>)}

                                    </div>

                                    <p style={{ fontSize: 13, color: '#4a4a68', lineHeight: 1.7, margin: 0, fontStyle: 'italic' }}>"{r.text}"</p>

                                </div>

                            </Reveal>

                        ))}

                    </div>

                </div>

            </section>



            {/* -------- FOOTER -------- */}

            <footer style={{ background: '#0f172a', color: '#fff', padding: '52px 0 0' }}>

                <div style={{ maxWidth: 1140, margin: '0 auto', padding: '0 24px' }}>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 32, paddingBottom: 36 }}>

                        {/* Brand column */}

                        <div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>

                                <div style={{ width: 32, height: 32, borderRadius: 10, background: 'linear-gradient(135deg,#3E65FE,#D23CFF)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 14 }}>Q</div>

                                <span style={{ fontSize: 17, fontWeight: 700 }}>Quizz<span style={{ color: '#818cf8' }}>Online</span></span>

                            </div>

                            <p style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.7, marginBottom: 16 }}>Nền tảng thi trắc nghiệm online hàng đầu Việt Nam. Hỗ trợ tạo đề thi, ôn luyện và kiểm tra kiến thức.</p>

                            {/* Social icons */}

                            <div style={{ display: 'flex', gap: 8 }}>

                                {[

                                    { label: 'FB', path: 'M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z' },

                                    { label: 'YT', path: 'M22.54 6.42a2.78 2.78 0 00-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 00-1.94 2A29 29 0 001 11.75a29 29 0 00.46 5.33A2.78 2.78 0 003.4 19.1C5.12 19.56 12 19.56 12 19.56s6.88 0 8.6-.46a2.78 2.78 0 001.94-2A29 29 0 0023 11.75a29 29 0 00-.46-5.33zM9.75 15V8.5l5.75 3.25L9.75 15z' },

                                    { label: 'TW', path: 'M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2c9 5 20 0 20-11.5a4.5 4.5 0 00-.08-.83A7.72 7.72 0 0023 3z' },

                                ].map((social, i) => (

                                    <div key={i} style={{

                                        width: 32, height: 32, borderRadius: 8,

                                        background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)',

                                        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',

                                        transition: 'background 0.2s',

                                    }}

                                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(62,101,254,0.2)'}

                                        onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}>

                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">

                                            <path d={social.path} />

                                        </svg>

                                    </div>

                                ))}

                            </div>

                        </div>



                        {/* Link columns */}

                        {[

                            { title: 'Sản phẩm', links: ['Tính năng', 'Bảng giá', 'Đăng ký', 'API'] },

                            { title: 'Hỗ trợ', links: ['Trung tâm hỗ trợ', 'Liên hệ', 'FAQ', 'Tin tức'] },

                            { title: 'Pháp lý', links: ['Điều khoản sử dụng', 'Chính sách bảo mật', 'Cookie'] },

                        ].map((col, i) => (

                            <div key={i}>

                                <h4 style={{ fontSize: 13, fontWeight: 700, color: '#e2e8f0', marginBottom: 14, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{col.title}</h4>

                                {col.links.map((l, j) => (

                                    <div key={j} style={{ fontSize: 13, color: '#64748b', marginBottom: 10, cursor: 'pointer', transition: 'color 0.15s' }}

                                        onMouseEnter={e => e.currentTarget.style.color = '#c7d2fe'}

                                        onMouseLeave={e => e.currentTarget.style.color = '#64748b'}>{l}</div>

                                ))}

                            </div>

                        ))}

                    </div>



                    {/* Bottom bar */}

                    <div style={{

                        borderTop: '1px solid rgba(255,255,255,0.06)', padding: '18px 0',

                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12,

                    }}>

                        <span style={{ fontSize: 12, color: '#475569' }}>© 2026 QuizzOnline. All rights reserved.</span>

                        <div style={{ display: 'flex', gap: 16 }}>

                            {['Điều khoản', 'Bảo mật', 'Sitemap'].map((l, i) => (

                                <span key={i} style={{ fontSize: 12, color: '#475569', cursor: 'pointer', transition: 'color 0.15s' }}

                                    onMouseEnter={e => e.currentTarget.style.color = '#94a3b8'}

                                    onMouseLeave={e => e.currentTarget.style.color = '#475569'}>{l}</span>

                            ))}

                        </div>

                    </div>

                </div>

            </footer>



            {/* -- animations -- */}

            <style>{`

        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }

        @keyframes scrollLogos { 0%{transform:translateX(0)} 100%{transform:translateX(-50%)} }

      `}</style>

        </div>

    );

}


