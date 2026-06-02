import { useState } from 'react';
import { Link } from 'react-router-dom';
import PublicFooter from '../../components/PublicFooter';
import './FAQPage.css';

const faqGroups = [
    {
        title: 'Về tính năng',
        items: [
            {
                question: 'Làm thế nào để tạo bài tập và đề thi tự động bằng AI?',
                answer: 'Bạn chỉ cần upload đề thi trắc nghiệm, tài liệu giảng dạy như PDF, Word, hình ảnh hoặc nhập prompt. AI của EzQuizzz sẽ phân tích nội dung và tạo câu hỏi trắc nghiệm trong vài phút. Bạn vẫn có thể chỉnh độ khó, số lượng câu hỏi và dạng bài theo nhu cầu.',
            },
            {
                question: 'Hệ thống hỗ trợ tối đa bao nhiêu học sinh trong một lớp?',
                answer: 'EzQuizzz có thể dùng cho lớp nhỏ, trung tâm hoặc nhiều lớp cùng lúc. Giảng viên có thể quản lý danh sách bài thi, lượt làm bài và kết quả theo từng nhóm học viên.',
            },
            {
                question: 'Tôi có thể theo dõi tiến độ học tập của học sinh không?',
                answer: 'Có. Dashboard học viên và giảng viên hỗ trợ xem điểm số, lịch sử làm bài, kết quả từng lượt thi và các thông tin cần thiết để theo dõi tiến độ.',
            },
        ],
    },
    {
        title: 'Về giá cả & gói dịch vụ',
        items: [
            {
                question: 'Có hỗ trợ thanh toán theo tháng không?',
                answer: 'Có. Bạn có thể liên hệ đội ngũ EzQuizzz để được tư vấn gói dùng theo tháng hoặc theo nhu cầu triển khai của lớp học, trung tâm và nhà trường.',
            },
            {
                question: 'Có chương trình dùng thử miễn phí không?',
                answer: 'Có. Bạn có thể đăng ký tài khoản để trải nghiệm các chức năng chính trước khi quyết định triển khai lâu dài.',
            },
            {
                question: 'Có chương trình giảm giá cho trường học và tổ chức giáo dục không?',
                answer: 'Có. Với trường học, trung tâm hoặc tổ chức giáo dục, EzQuizzz có thể tư vấn gói phù hợp theo quy mô sử dụng.',
            },
        ],
    },
    {
        title: 'Về bảo mật & dữ liệu',
        items: [
            {
                question: 'Dữ liệu học sinh có được bảo mật không?',
                answer: 'Dữ liệu người dùng được lưu trong hệ thống và chỉ dùng cho các chức năng học tập, kiểm tra, quản lý kết quả. Các quyền truy cập được phân theo vai trò học viên, giảng viên và quản trị viên.',
            },
            {
                question: 'EzQuizzz có tuân thủ quy định về bảo vệ dữ liệu cá nhân không?',
                answer: 'EzQuizzz được thiết kế theo hướng hạn chế thu thập dữ liệu không cần thiết, phân quyền rõ ràng và ghi nhận các thao tác quản trị quan trọng để hỗ trợ kiểm soát hệ thống.',
            },
        ],
    },
    {
        title: 'Về hỗ trợ',
        items: [
            {
                question: 'Làm sao để liên hệ đội ngũ hỗ trợ kỹ thuật?',
                answer: 'Bạn có thể gửi yêu cầu tại trang Liên hệ, hoặc gửi email tới contact@ezquizzz.vn. Nội dung liên hệ sẽ được lưu lại để đội ngũ hỗ trợ theo dõi và phản hồi.',
            },
            {
                question: 'Thời gian phản hồi hỗ trợ là bao lâu?',
                answer: 'Thông thường đội ngũ EzQuizzz sẽ phản hồi trong vòng 24 giờ làm việc. Các yêu cầu có đủ email, số điện thoại và mô tả cụ thể sẽ được xử lý nhanh hơn.',
            },
        ],
    },
];

function FAQItem({ item, open, onToggle }) {
    return (
        <button className={`faq-item ${open ? 'is-open' : ''}`} type="button" onClick={onToggle} aria-expanded={open}>
            <span className="faq-item__top">
                <strong>{item.question}</strong>
                <span className="faq-item__icon">{open ? '−' : '+'}</span>
            </span>
            {open && <span className="faq-item__answer">{item.answer}</span>}
        </button>
    );
}

export default function FAQPage() {
    const [openKey, setOpenKey] = useState('');

    return (
        <main className="faq-page page-fade-in">
            <section className="faq-hero">
                <h1>Câu hỏi thường gặp</h1>
                <p>
                    Tìm câu trả lời cho các thắc mắc về EzQuizzz LMS. Không tìm thấy câu trả lời
                    bạn đang tìm? Vui lòng liên hệ với đội ngũ hỗ trợ của chúng tôi.
                </p>
            </section>

            <section className="faq-grid">
                {faqGroups.map((group, groupIndex) => (
                    <div className="faq-group" key={group.title}>
                        <h2>{group.title}</h2>
                        <div className="faq-list">
                            {group.items.map((item, itemIndex) => {
                                const key = `${groupIndex}-${itemIndex}`;
                                return (
                                    <FAQItem
                                        key={item.question}
                                        item={item}
                                        open={openKey === key}
                                        onToggle={() => setOpenKey(openKey === key ? '' : key)}
                                    />
                                );
                            })}
                        </div>
                    </div>
                ))}
            </section>

            <section className="faq-cta">
                <div>
                    <strong>Vẫn còn thắc mắc?</strong>
                    <p>Gửi nội dung cần tư vấn, đội ngũ EzQuizzz sẽ phản hồi và lưu lại yêu cầu hỗ trợ của bạn.</p>
                </div>
                <Link to="/contact">Liên hệ hỗ trợ</Link>
            </section>

            <PublicFooter className="faq-page__footer" />

        </main>
    );
}
