import { useState } from 'react';
import { Link } from 'react-router-dom';
import PublicFooter from '@/shared/ui/PublicFooter';
import './FAQPage.css';

const faqGroups = [
    {
        title: 'Dành cho Sinh viên',
        items: [
            {
                question: 'Làm thế nào để tham gia phòng thi trực tuyến?',
                answer: 'Bạn chỉ cần truy cập trang Đăng nhập / Vào thi, chọn mục "Vào phòng thi (Sinh viên)", nhập mã PIN phòng thi do Giảng viên cung cấp cùng với Mã số sinh viên (MSSV) và Họ tên. Sau khi xác nhận, hệ thống sẽ đưa bạn vào giao diện làm bài chính thức.',
            },
            {
                question: 'Đang làm bài nếu mất mạng hoặc tắt nhầm trình duyệt có bị mất bài không?',
                answer: 'Không. Hệ thống tích hợp cơ chế Tự động lưu bài (Auto-save) liên tục theo thời gian thực về máy chủ. Nếu mạng bị ngắt quãng hoặc bạn vô tình tải lại trang, bạn chỉ cần mở lại đường dẫn phòng thi để tiếp tục. Đồng hồ đếm ngược thời gian làm bài vẫn được đồng bộ chính xác từ máy chủ.',
            },
            {
                question: 'Hệ thống ghi nhận và xử lý các hành vi vi phạm quy chế thi như thế nào?',
                answer: 'Trong suốt thời gian làm bài, hệ thống kích hoạt chế độ Toàn màn hình (Full-screen) và tự động ghi nhận nhật ký vi phạm: thoát toàn màn hình, chuyển sang tab khác hoặc mở ứng dụng bên ngoài. Mọi sự kiện vi phạm được hiển thị tức thì trên màn hình giám sát của Giảng viên.',
            },
            {
                question: 'Sau khi nộp bài tôi có thể xem điểm và đánh giá chuẩn đầu ra không?',
                answer: 'Tùy thuộc vào cấu hình bài thi của Giảng viên (cho phép xem kết quả ngay hoặc sau khi đóng phòng thi), bạn có thể xem điểm số tức thì, giải thích chi tiết từng câu hỏi, và biểu đồ đánh giá mức độ đạt Chuẩn đầu ra môn học (CLO) của bản thân.',
            },
        ],
    },
    {
        title: 'Dành cho Giảng viên',
        items: [
            {
                question: 'Hệ thống hỗ trợ những định dạng câu hỏi nào trong đề thi?',
                answer: 'EzQuizzz hỗ trợ 4 định dạng khảo thí chuẩn mực: (1) Trắc nghiệm 1 đáp án đúng (Single Choice), (2) Trắc nghiệm nhiều đáp án đúng (Multiple Choice), (3) Câu hỏi Đúng / Sai (True / False), và (4) Điền vào chỗ trống (Fill-in-the-Blank). Hỗ trợ công thức toán học KaTeX, hình ảnh minh họa và giải thích chi tiết.',
            },
            {
                question: 'Làm thế nào để tạo đề thi theo Chuẩn đầu ra (CLO / OBE) và Ma trận đề?',
                answer: 'Giảng viên có thể khai báo danh mục CLO theo đề cương môn học, sau đó gắn CLO và mức độ nhận thức Bloom (Nhớ, Hiểu, Vận dụng, Phân tích) cho từng câu hỏi. Khi tạo đề thi, hệ thống cho phép cấu hình Ma trận đề để tự động trích xuất số lượng câu hỏi chính xác theo từng CLO.',
            },
            {
                question: 'Tôi có thể nhập câu hỏi nhanh từ file Word (.docx) hoặc Excel không?',
                answer: 'Có. Nền tảng cung cấp bộ parser thông minh hỗ trợ import đề thi hàng loạt từ file Word (.docx) và Excel (.xlsx) chuẩn cấu trúc. Ngoài ra, Giảng viên có thể sử dụng Trợ lý AI để tự động sinh câu hỏi trắc nghiệm từ tài liệu bài giảng hoặc giáo trình chuyên ngành.',
            },
            {
                question: 'Giảng viên giám sát phòng thi trực tuyến theo thời gian thực như thế nào?',
                answer: 'Dashboard giám sát trực tiếp (Live Proctoring Dashboard) cung cấp thông tin theo thời gian thực: số lượng thí sinh có mặt, tiến độ hoàn thành câu hỏi, trạng thái nộp bài và cảnh báo ngay khi phát hiện sinh viên chuyển tab hoặc thoát toàn màn hình.',
            },
        ],
    },
    {
        title: 'Quy chế thi & Đánh giá CLO / OBE',
        items: [
            {
                question: 'Báo cáo đánh giá Chuẩn đầu ra (CLO) hỗ trợ kiểm định AUN-QA ra sao?',
                answer: 'Sau khi kỳ thi kết thúc, hệ thống tự động tổng hợp dữ liệu khảo thí thành biểu đồ Radar Chuẩn đầu ra và bảng phân tích mức độ đạt CLO của từng sinh viên và toàn khóa học. Dữ liệu này đáp ứng trực tiếp tiêu chuẩn kiểm định chất lượng giáo dục đại học (AUN-QA, MOET, ABET).',
            },
            {
                question: 'Giảng viên có thể cấu hình xáo trộn đề và thời gian thi như thế nào?',
                answer: 'Hệ thống hỗ trợ đảo ngẫu nhiên thứ tự câu hỏi và thứ tự các đáp án cho từng sinh viên, thiết lập thời gian bắt đầu - kết thúc mở phòng thi, giới hạn thời lượng làm bài và tự động thu bài khi đồng hồ đếm ngược kết thúc.',
            },
            {
                question: 'Quy định xử lý khi sinh viên gặp sự cố thiết bị nghiêm trọng?',
                answer: 'Giám thị / Giảng viên phụ trách phòng thi có toàn quyền trên màn hình Quản lý thi để mở quyền truy cập lại cho sinh viên, gia hạn thêm thời gian làm bài, hoặc cấp lượt làm lại căn cứ theo quy chế khảo thí của Khoa và Nhà trường.',
            },
        ],
    },
    {
        title: 'Hệ thống & Hỗ trợ kỹ thuật',
        items: [
            {
                question: 'Nền tảng EzQuizzz có yêu cầu cài đặt phần mềm phụ trợ không?',
                answer: 'Không. EzQuizzz hoạt động 100% trên nền tảng web hiện đại, tương thích với Google Chrome, Microsoft Edge, Cốc Cốc, Safari trên máy tính, laptop, máy tính bảng và smartphone mà không cần cài đặt thêm bất kỳ extension hay phần mềm nào.',
            },
            {
                question: 'Làm thế nào để xuất dữ liệu bảng điểm và báo cáo khảo thí?',
                answer: 'Giảng viên và Quản trị viên có thể xuất bảng điểm toàn diện ra định dạng Excel (.xlsx) gồm: thông tin sinh viên, điểm số, điểm quy đổi hệ 10/4, thời gian làm bài, số lần vi phạm và tỷ lệ đạt từng chuẩn CLO.',
            },
            {
                question: 'Khi gặp sự cố kỹ thuật trong phòng thi, liên hệ hỗ trợ bằng cách nào?',
                answer: 'Sinh viên và Giảng viên có thể sử dụng nút Hỗ trợ trực tuyến (Widget) ở góc phải màn hình, gửi tin nhắn trực tiếp qua form Liên hệ, hoặc liên hệ đường dây nóng của Trung tâm Khảo thí để được can thiệp kỹ thuật tức thì.',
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
                <span className="faq-badge">
                    <span className="faq-badge__dot"></span>
                    Trung tâm Giải đáp & Hướng dẫn Khảo thí
                </span>
                <h1>Câu hỏi thường gặp về Khảo thí & Chuẩn đầu ra</h1>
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
                    <strong>Bạn cần hỗ trợ thêm về quy chế hoặc kỹ thuật khảo thí?</strong>
                    <p>Gửi yêu cầu hỗ trợ hoặc phản hồi, ban quản trị EzQuizzz sẽ kiểm tra và giải đáp nhanh chóng.</p>
                </div>
                <Link to="/contact">Gửi yêu cầu hỗ trợ</Link>
            </section>

            <PublicFooter className="faq-page__footer" />

        </main>
    );
}

