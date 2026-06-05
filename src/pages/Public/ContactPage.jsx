import { useState } from 'react';
import { toast } from 'react-toastify';
import { CheckCircle2, Headphones, Send } from 'lucide-react';
import PublicFooter from '../../components/PublicFooter';
import { submitContactMessage } from '../../services/contactService';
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
                subject: 'Tư vấn liên hệ từ website',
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
                <h1>Liên hệ với chúng tôi</h1>
                <p>Việc liên lạc với EzQuizzz chưa bao giờ dễ dàng hơn thế.</p>
            </section>

            <section className="contact-card">
                <div className="contact-info">
                    <p className="contact-intro">
                        Chúng tôi đang giúp cho 100000+ khách hàng và đối tác tổ chức các kỳ
                        thi đánh giá năng lực, nâng cao chất lượng đào tạo nhân sự và học viên.
                    </p>
                    <strong className="contact-highlight">Hãy để chúng tôi tư vấn giải pháp cho bạn</strong>

                    <div className="contact-divider" />

                    <div className="contact-details">
                        <div>
                            <span>Số điện thoại</span>
                            <strong>0788 633 677</strong>
                        </div>
                        <div>
                            <span>Email</span>
                            <strong>contact@ezquizzz.vn</strong>
                        </div>
                        <div className="contact-details__wide">
                            <span>Văn phòng</span>
                            <strong>566 Núi Thành, Phường Hòa Cường, Thành phố Đà Nẵng</strong>
                        </div>
                    </div>

                    <div className="contact-social">
                        <span>Nghe cộng đồng nói về chúng tôi</span>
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
                            <span>Thông tin đã được lưu, chúng tôi sẽ phản hồi sớm.</span>
                        </div>
                    )}

                    <label>
                        Họ và tên
                        <input
                            name="full_name"
                            value={form.full_name}
                            onChange={updateField}
                            placeholder="Nhập tên của bạn"
                            autoComplete="name"
                            required
                        />
                    </label>

                    <label>
                        Email
                        <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={updateField}
                            placeholder="Nhập email của bạn"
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
                        Nhập mong muốn cần tư vấn
                        <textarea
                            name="message"
                            value={form.message}
                            onChange={updateField}
                            placeholder="Nhập mong muốn cần tư vấn"
                            rows={6}
                            minLength={10}
                            required
                        />
                    </label>

                    <button type="submit" disabled={submitting}>
                        {submitting ? 'Đang gửi...' : 'Gửi liên hệ'}
                        <Send size={16} />
                    </button>
                </form>
            </section>

            <PublicFooter className="contact-page__footer" />

        </main>
    );
}
