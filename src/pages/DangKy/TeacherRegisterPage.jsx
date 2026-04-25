import Joi from 'joi';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { addTeacherRequest } from '../../services/teacherRequestService';
import { toast } from 'react-toastify';

const TITLES = ['Giảng viên', 'Thạc sĩ', 'Tiến sĩ', 'Phó Giáo sư', 'Giáo sư', 'Trợ giảng', 'Khác'];

export default function TeacherRegisterPage() {
    const [form, setForm] = useState({
        fullName: '', email: '', phone: '',
        institution: '', department: '', employeeId: '',
        title: '', reason: '',
    });

    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    const update = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

    const handleSubmit = async (e) => {
        e.preventDefault();

        const schema = Joi.object({
            fullName: Joi.string().pattern(/^[a-zA-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂÂÊÔƠƯ\s]+$/).min(2).required().messages({
                'string.empty': 'Vui lòng nhập Họ và tên',
                'string.min': 'Họ và tên phải có ít nhất 2 ký tự',
                'string.pattern.base': 'Họ và tên chỉ được chứa chữ cái'
            }),
            phone: Joi.string().pattern(/^[0-9]{10}$/).required().messages({
                'string.empty': 'Vui lòng nhập số điện thoại',
                'string.pattern.base': 'Số điện thoại không hợp lệ'
            }),
            email: Joi.string().email({ tlds: { allow: false } }).required().messages({
                'string.empty': 'Vui lòng nhập email',
                'string.email': 'Email không hợp lệ'
            }),
            institution: Joi.string().required().messages({ 'string.empty': 'Vui lòng nhập trường/đơn vị' }),
            department: Joi.string().required().messages({ 'string.empty': 'Vui lòng nhập khoa/bộ môn' }),
            employeeId: Joi.string().allow(''),
            title: Joi.string().required().messages({ 'string.empty': 'Vui lòng chọn chức danh' }),
            reason: Joi.string().min(10).required().messages({
                'string.empty': 'Vui lòng nhập lý do yêu cầu',
                'string.min': 'Lý do yêu cầu phải có ít nhất 10 ký tự'
            })
        });

        const { error: validationError } = schema.validate(form);
        if (validationError) {
            toast.error(validationError.details[0].message);
            return;
        }

        setLoading(true);
        try {
            await addTeacherRequest(form);
            toast.success('Yêu cầu đã được gửi thành công!');
            setSubmitted(true);
        } catch (err) {
            toast.error(err.message || 'Lỗi gửi yêu cầu');
        }
        setLoading(false);
    };



    const inputStyle = {

        width: '100%', padding: '11px 14px', fontSize: 14, color: '#1a1a2e',

        border: '1px solid #d1d5db', borderRadius: 10, outline: 'none',

        transition: 'border-color 0.2s, box-shadow 0.2s',

        fontFamily: "'Inter', sans-serif", boxSizing: 'border-box', background: '#fff',

    };

    const labelStyle = { display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 5 };

    const focusInput = (e) => { e.target.style.borderColor = '#059669'; e.target.style.boxShadow = '0 0 0 3px rgba(5,150,105,0.1)'; };

    const blurInput = (e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; };



    /* -- Success state -- */

    if (submitted) {

        return (

            <div style={{

                minHeight: 'calc(100vh - 72px)', display: 'flex', alignItems: 'center', justifyContent: 'center',

                fontFamily: "'Inter', sans-serif", background: '#f0fdf4', padding: '40px 20px',

            }}>

                <div style={{

                    maxWidth: 480, textAlign: 'center', background: '#fff', borderRadius: 20,

                    padding: '48px 36px', border: '1px solid #e2e8f0',

                    boxShadow: '0 4px 20px rgba(0,0,0,0.04)',

                }}>

                    <div style={{

                        width: 72, height: 72, borderRadius: '50%', margin: '0 auto 20px',

                        background: 'linear-gradient(135deg, #059669, #0d9488)',

                        display: 'flex', alignItems: 'center', justifyContent: 'center',

                        boxShadow: '0 4px 16px rgba(5,150,105,0.2)',

                    }}>

                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">

                            <polyline points="20 6 9 17 4 12" />

                        </svg>

                    </div>

                    <h2 style={{ fontSize: 22, fontWeight: 700, color: '#1a1a2e', margin: '0 0 8px' }}>

                        Yêu cầu đã được gửi!

                    </h2>

                    <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.7, margin: '0 0 6px' }}>

                        Cảm ơn bạn đã đăng ký. Yêu cầu của bạn sẽ được đội ngũ quản trị viên xem xét trong vòng <strong style={{ color: '#059669' }}>1-2 ngày làm việc</strong>.

                    </p>

                    <p style={{ fontSize: 13, color: '#94a3b8', margin: '0 0 28px' }}>

                        Kết quả sẽ được gửi qua email: <strong>{form.email}</strong>

                    </p>



                    {/* Timeline */}

                    <div style={{

                        background: '#f8fafc', borderRadius: 12, padding: '20px 24px', textAlign: 'left',

                        marginBottom: 28, border: '1px solid #f1f5f9',

                    }}>

                        <div style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>

                            Quy trình xử lý

                        </div>

                        {[

                            { step: 1, text: 'Gửi yêu cầu', status: 'done' },

                            { step: 2, text: 'Admin xem xét & xác minh', status: 'current' },

                            { step: 3, text: 'Nhận email thông báo kết quả', status: 'pending' },

                            { step: 4, text: 'Đăng nhập & bắt đầu giảng dạy', status: 'pending' },

                        ].map((item, i) => (

                            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: i < 3 ? 12 : 0 }}>

                                <div style={{

                                    width: 24, height: 24, borderRadius: '50%', flexShrink: 0,

                                    display: 'flex', alignItems: 'center', justifyContent: 'center',

                                    fontSize: 11, fontWeight: 700,

                                    ...(item.status === 'done'

                                        ? { background: '#059669', color: '#fff' }

                                        : item.status === 'current'

                                            ? { background: '#fff', border: '2px solid #059669', color: '#059669' }

                                            : { background: '#f1f5f9', color: '#94a3b8' }),

                                }}>

                                    {item.status === 'done' ? '✓' : item.step}

                                </div>

                                <span style={{

                                    fontSize: 13, paddingTop: 2,

                                    color: item.status === 'pending' ? '#94a3b8' : '#1a1a2e',

                                    fontWeight: item.status === 'current' ? 600 : 400,

                                }}>{item.text}</span>

                            </div>

                        ))}

                    </div>



                    <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>

                        <Link to="/teacher/login" style={{

                            padding: '11px 24px', borderRadius: 10, fontSize: 14, fontWeight: 600,

                            background: 'linear-gradient(90deg, #059669, #0891b2)', color: '#fff',

                            textDecoration: 'none', boxShadow: '0 2px 8px rgba(5,150,105,0.2)',

                            transition: 'transform 0.2s', display: 'inline-flex', alignItems: 'center', gap: 6,

                        }}

                            onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}

                            onMouseLeave={e => e.currentTarget.style.transform = 'none'}

                        >

                            ⬅ Về trang đăng nhập

                        </Link>

                        <Link to="/" style={{

                            padding: '11px 24px', borderRadius: 10, fontSize: 14, fontWeight: 600,

                            background: '#fff', color: '#4a4a68', border: '1px solid #e2e8f0',

                            textDecoration: 'none', transition: 'all 0.2s',

                        }}

                            onMouseEnter={e => { e.currentTarget.style.borderColor = '#d1d5db'; e.currentTarget.style.background = '#f8fafc'; }}

                            onMouseLeave={e => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.background = '#fff'; }}

                        >

                            Về trang chủ

                        </Link>

                    </div>

                </div>

            </div>

        );

    }



    /* -- Form state -- */

    return (

        <div style={{

            display: 'flex', flexDirection: 'row', minHeight: 'calc(100vh - 72px)',

            fontFamily: "'Inter', sans-serif", background: '#fff',

        }}>

            {/* -- Left panel: Process info -- */}

            <div style={{

                flex: '0 0 42%', position: 'relative', overflow: 'hidden',

                background: 'linear-gradient(135deg, #059669 0%, #0d9488 40%, #0891b2 100%)',

                display: 'flex', alignItems: 'center', justifyContent: 'center',

            }}

                className="hidden-mobile"

            >

                {/* Decorative */}

                <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>

                    <div style={{ position: 'absolute', top: '10%', right: '10%', width: 220, height: 220, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />

                    <div style={{ position: 'absolute', bottom: '15%', left: '8%', width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.04)' }} />

                    <div style={{ position: 'absolute', inset: 0, opacity: 0.03, backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '28px 28px' }} />

                </div>



                <div style={{ position: 'relative', zIndex: 1, padding: '40px 36px', maxWidth: 380 }}>

                    <div style={{ fontSize: 42, marginBottom: 16 }}>📋</div>

                    <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 800, marginBottom: 8, letterSpacing: '-0.01em' }}>

                        Yêu cầu cấp tài khoản

                    </h2>

                    <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 1.6, marginBottom: 28 }}>

                        Điền thông tin bên dưới để đăng ký trở thành Giảng viên trên QuizzOnline

                    </p>



                    {/* Process steps */}

                    <div style={{

                        background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(16px)',

                        borderRadius: 16, padding: '24px 22px', border: '1px solid rgba(255,255,255,0.15)',

                    }}>

                        <div style={{ fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>

                            Quy trình cấp tài khoản

                        </div>

                        {[

                            { icon: '📝', title: 'Điền form yêu cầu', desc: 'Cung cấp thông tin cá nhân & công tác' },

                            { icon: '🔍', title: 'Admin xem xét', desc: 'Xác minh thông tin trong 1-2 ngày' },

                            { icon: '📧', title: 'Nhận kết quả qua email', desc: 'Thông báo duyệt hoặc yêu cầu bổ sung' },

                            { icon: '🚀', title: 'Bắt đầu sử dụng', desc: 'Đăng nhập & tạo đề thi' },

                        ].map((step, i) => (

                            <div key={i} style={{

                                display: 'flex', alignItems: 'flex-start', gap: 12,

                                marginBottom: i < 3 ? 14 : 0, position: 'relative',

                            }}>

                                <div style={{

                                    width: 36, height: 36, borderRadius: 10, flexShrink: 0,

                                    background: 'rgba(255,255,255,0.12)',

                                    display: 'flex', alignItems: 'center', justifyContent: 'center',

                                    fontSize: 16,

                                }}>{step.icon}</div>

                                <div style={{ paddingTop: 1 }}>

                                    <div style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>{step.title}</div>

                                    <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 2 }}>{step.desc}</div>

                                </div>

                            </div>

                        ))}

                    </div>



                    {/* Note */}

                    <div style={{

                        marginTop: 24, padding: '14px 16px', borderRadius: 10,

                        background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)',

                    }}>

                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>

                            <span style={{ fontSize: 14 }}>💻</span>

                            <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: 12, lineHeight: 1.6, margin: 0 }}>

                                Vui lòng sử dụng <strong style={{ color: '#fff' }}>email trường/đơn vị</strong> để quá trình xác minh được nhanh hơn.

                            </p>

                        </div>

                    </div>

                </div>

            </div>



            {/* -- Right panel: Registration form -- */}

            <div style={{

                flex: 1, display: 'flex', alignItems: 'flex-start', justifyContent: 'center',

                padding: '36px 24px', background: '#fff', overflowY: 'auto',

            }}>

                <div style={{ width: '100%', maxWidth: 480 }}>

                    {/* Breadcrumb */}

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 20 }}>

                        <Link to="/teacher/login" style={{ fontSize: 13, color: '#94a3b8', textDecoration: 'none', transition: 'color 0.15s' }}
                            onMouseEnter={e => e.currentTarget.style.color = '#059669'}
                            onMouseLeave={e => e.currentTarget.style.color = '#94a3b8'}
                        >Đăng nhập</Link>

                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>

                        <span style={{ fontSize: 13, fontWeight: 600, color: '#059669' }}>Yêu cầu cấp tài khoản</span>

                    </div>



                    <h1 style={{ fontSize: 24, fontWeight: 800, color: '#1a1a2e', margin: '0 0 4px', letterSpacing: '-0.02em' }}>

                        Đăng ký Giảng viên

                    </h1>

                    <p style={{ fontSize: 14, color: '#94a3b8', marginBottom: 26 }}>

                        Vui lòng cung cấp đầy đủ thông tin để chúng tôi xác minh

                    </p>






                    <form onSubmit={handleSubmit}>

                        {/* Section: Thông tin cá nhân */}

                        <div style={{

                            fontSize: 12, fontWeight: 700, color: '#059669', textTransform: 'uppercase',

                            letterSpacing: '0.06em', marginBottom: 14,

                            display: 'flex', alignItems: 'center', gap: 8,

                        }}>

                            <div style={{ width: 20, height: 2, borderRadius: 1, background: 'linear-gradient(90deg, #059669, #0891b2)' }} />

                            Thông tin cá nhân

                        </div>



                        {/* Name & Phone */}

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>

                            <div>

                                <label style={labelStyle}>Họ và tên <span style={{ color: '#ef4444' }}>*</span></label>

                                <input value={form.fullName} onChange={e => update('fullName', e.target.value)}

                                    placeholder="Nguyễn Văn A" style={inputStyle}

                                    onFocus={focusInput} onBlur={blurInput} />

                            </div>

                            <div>

                                <label style={labelStyle}>Số điện thoại <span style={{ color: '#ef4444' }}>*</span></label>

                                <input value={form.phone} onChange={e => update('phone', e.target.value)}

                                    placeholder="0901234567" style={inputStyle}

                                    onFocus={focusInput} onBlur={blurInput} />

                            </div>

                        </div>



                        {/* Email */}

                        <div style={{ marginBottom: 14 }}>

                            <label style={labelStyle}>Email công tác <span style={{ color: '#ef4444' }}>*</span></label>

                            <input type="email" value={form.email} onChange={e => update('email', e.target.value)}

                                placeholder="teacher@university.edu.vn" style={inputStyle}

                                onFocus={focusInput} onBlur={blurInput} />

                        </div>



                        {/* Section: Thông tin công tác */}

                        <div style={{

                            fontSize: 12, fontWeight: 700, color: '#059669', textTransform: 'uppercase',

                            letterSpacing: '0.06em', margin: '22px 0 14px',

                            display: 'flex', alignItems: 'center', gap: 8,

                        }}>

                            <div style={{ width: 20, height: 2, borderRadius: 1, background: 'linear-gradient(90deg, #059669, #0891b2)' }} />

                            Thông tin công tác

                        </div>



                        {/* Institution & Department */}

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>

                            <div>

                                <label style={labelStyle}>Trường / Đơn vị <span style={{ color: '#ef4444' }}>*</span></label>

                                <input value={form.institution} onChange={e => update('institution', e.target.value)}

                                    placeholder="Đại Học Bách Khoa Đà Nẵng" style={inputStyle}

                                    onFocus={focusInput} onBlur={blurInput} />

                            </div>

                            <div>

                                <label style={labelStyle}>Khoa / Bộ môn <span style={{ color: '#ef4444' }}>*</span></label>

                                <input value={form.department} onChange={e => update('department', e.target.value)}

                                    placeholder="Khoa Công nghệ Thông tin" style={inputStyle}

                                    onFocus={focusInput} onBlur={blurInput} />

                            </div>

                        </div>



                        {/* Employee ID & Title */}

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>

                            <div>

                                <label style={labelStyle}>Mã giảng viên <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 400 }}>(nếu có)</span></label>

                                <input value={form.employeeId} onChange={e => update('employeeId', e.target.value)}

                                    placeholder="GV2024001" style={inputStyle}

                                    onFocus={focusInput} onBlur={blurInput} />

                            </div>

                            <div>

                                <label style={labelStyle}>Chức danh <span style={{ color: '#ef4444' }}>*</span></label>

                                <select value={form.title} onChange={e => update('title', e.target.value)}

                                    style={{ ...inputStyle, color: form.title ? '#1a1a2e' : '#94a3b8', cursor: 'pointer' }}

                                    onFocus={focusInput} onBlur={blurInput}

                                >

                                    <option value="" disabled>Chọn chức danh</option>

                                    {TITLES.map(t => <option key={t} value={t}>{t}</option>)}

                                </select>

                            </div>

                        </div>



                        {/* Reason */}

                        <div style={{ marginBottom: 22 }}>

                            <label style={labelStyle}>Lý do yêu cầu <span style={{ color: '#ef4444' }}>*</span></label>

                            <textarea value={form.reason} onChange={e => update('reason', e.target.value)}

                                placeholder="Mô tả ngắn gọn lý do bạn cần tài khoản giảng viên và dự định sử dụng hệ thống..."

                                rows={3}

                                style={{ ...inputStyle, resize: 'vertical', minHeight: 80, lineHeight: 1.5 }}

                                onFocus={focusInput} onBlur={blurInput}

                            />

                        </div>



                        {/* Submit */}

                        <button type="submit" disabled={loading} style={{

                            width: '100%', padding: '13px 0', fontSize: 15, fontWeight: 600,

                            color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer',

                            background: 'linear-gradient(90deg, #059669, #0891b2)',

                            transition: 'all 0.2s', fontFamily: "'Inter', sans-serif",

                            boxShadow: '0 2px 10px rgba(5,150,105,0.25)',

                            opacity: loading ? 0.7 : 1,

                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,

                        }}

                            onMouseEnter={e => { if (!loading) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(5,150,105,0.3)'; } }}

                            onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 2px 10px rgba(5,150,105,0.25)'; }}

                        >

                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4 20-7z" /></svg>

                            {loading ? 'Đang gửi...' : 'Gửi yêu cầu'}

                        </button>



                        <p style={{ textAlign: 'center', fontSize: 12, color: '#94a3b8', marginTop: 16, lineHeight: 1.5 }}>

                            Bằng việc gửi yêu cầu, bạn đồng ý với{' '}

                            <span style={{ color: '#059669', fontWeight: 500, cursor: 'pointer' }}>Điều khoản sử dụng</span>

                            {' '}và{' '}

                            <span style={{ color: '#059669', fontWeight: 500, cursor: 'pointer' }}>Chính sách bảo mật</span>

                        </p>

                    </form>

                </div>

            </div>



            <style>{`

                @media (max-width: 768px) {

                    .hidden-mobile { display: none !important; }

                }

            `}</style>

        </div>

    );

}



