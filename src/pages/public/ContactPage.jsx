import { useState } from 'react';
import { toast } from 'react-toastify';
import { CheckCircle2, Headphones, Send } from 'lucide-react';
import PublicFooter from '@/shared/ui/PublicFooter';
import { submitContactMessage } from '@/features/contact/api/contactApi';
import './ContactPage.css';

const INITIAL_FORM = {
    full_name: '',
    email: '',
    phone: '',
    message: '',
};

export default function ContactPage() {
    const [form, setForm] = useState(INITIAL_FORM);
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    const updateField = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setSubmitting(true);
        setSubmitted(false);

        try {
            const result = await submitContactMessage({
                ...form,
                subject: 'Yêu cầu hỗ trợ học vụ & khảo thí từ cổng thông tin',
            });
            toast.success(result.message || 'Đã gửi liên hệ.');
            setSubmitted(true);
            setForm(INITIAL_FORM);
        } catch (error) {
            toast.error(error.message || 'Không thể gửi liên hệ.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="contact-page page-fade-in">
            <section className="contact-heading">
                <span className="contact-badge">
                    <span className="contact-badge__dot"></span>
                    Kênh Hỗ trợ Khảo thí & Tiếp nhận Ý kiến
                </span>
                <h1>Liên hệ & Hỗ trợ Khảo thí</h1>
            </section>

            <section className="contact-card">
                <div className="contact-info">
                    <p className="contact-intro">
                        Hệ thống luôn sẵn sàng đồng hành cùng Giảng viên, Sinh viên và Khoa / Bộ môn trong
                        toàn bộ quy trình tổ chức thi trực tuyến, quản lý ngân hàng câu hỏi và thống kê chuẩn đầu ra CLO / OBE.
                    </p>
                    <strong className="contact-highlight">Đảm bảo kỳ thi diễn ra minh bạch, thông suốt và chuẩn hóa kiểm định</strong>

                    <div className="contact-divider" />

                    <div className="contact-details">
                        <div>
                            <span>Hotline kỹ thuật</span>
                            <strong>0788 633 677</strong>
                        </div>
                        <div>
                            <span>Email tiếp nhận</span>
                            <strong>contact@ezquizz.vn</strong>
                        </div>
                        <div className="contact-details__wide">
                            <span>Địa chỉ làm việc</span>
                            <strong>566 Núi Thành, Phường Hòa Cường, Thành phố Đà Nẵng</strong>
                        </div>
                    </div>

                    <div className="contact-social">
                        <span>Cộng đồng Khảo thí & Đào tạo OBE</span>
                        <div>
                            <a href="https://facebook.com" aria-label="Facebook">f</a>
                            <a href="https://tiktok.com" aria-label="TikTok">♪</a>
                            <a href="https://youtube.com" aria-label="YouTube">▶</a>
                        </div>
                    </div>

                    <div className="contact-visual" aria-hidden="true">
                        <div className="contact-visual__shape" />
                        <div className="contact-visual__agent">
                            <span><Headphones size={40} /></span>
                            <strong>Support</strong>
                        </div>
                    </div>
                </div>

                <form className="contact-form" onSubmit={handleSubmit}>
                    {submitted && (
                        <div className="contact-success" role="status">
                            <CheckCircle2 size={18} />
                            <span>Yêu cầu đã được lưu, ban quản trị sẽ liên hệ phản hồi sớm nhất.</span>
                        </div>
                    )}

                    <label>
                        Họ và tên
                        <input
                            name="full_name"
                            value={form.full_name}
                            onChange={updateField}
                            placeholder="Nhập họ và tên của bạn"
                            autoComplete="name"
                            required
                        />
                    </label>

                    <label>
                        Email liên hệ
                        <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={updateField}
                            placeholder="Nhập email (ưu tiên email trường / tổ chức)"
                            autoComplete="email"
                            required
                        />
                    </label>

                    <label>
                        Số điện thoại
                        <input
                            name="phone"
                            value={form.phone}
                            onChange={updateField}
                            placeholder="Nhập số điện thoại của bạn"
                            autoComplete="tel"
                        />
                    </label>

                    <label>
                        Nội dung yêu cầu hỗ trợ / Góp ý
                        <textarea
                            name="message"
                            value={form.message}
                            onChange={updateField}
                            placeholder="Mô tả chi tiết nội dung bạn cần hỗ trợ: phòng thi, tài khoản giảng viên, chuẩn đầu ra CLO, sự cố kỹ thuật..."
                            rows={6}
                            minLength={10}
                            required
                        />
                    </label>

                    <button type="submit" disabled={submitting}>
                        {submitting ? 'Đang gửi...' : 'Gửi yêu cầu hỗ trợ'}
                        <Send size={16} />
                    </button>
                </form>
            </section>

            <PublicFooter className="contact-page__footer" />

        </main>
    );
}
