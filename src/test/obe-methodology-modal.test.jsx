import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ObeMethodologyModal from '@/features/teacher/course-outcomes/ui/ObeMethodologyModal';

describe('ObeMethodologyModal (Hạng mục 4 — Minh bạch hóa công thức OBE)', () => {
    it('hiển thị đầy đủ quy trình 4 bước và bảng giải trình ký hiệu toán học', () => {
        const handleClose = vi.fn();
        render(
            <ObeMethodologyModal
                open={true}
                onClose={handleClose}
                course={{
                    code: 'DBS201',
                    name: 'Hệ cơ sở dữ liệu',
                    student_threshold: 50,
                    class_target: 70,
                }}
            />
        );

        expect(
            screen.getByText(/Phương pháp & Công thức Đo lường Chuẩn đầu ra \(CLO\)/i)
        ).toBeInTheDocument();
        expect(screen.getByText(/DBS201 — Hệ cơ sở dữ liệu/i)).toBeInTheDocument();
        expect(screen.getByText('BƯỚC 01')).toBeInTheDocument();
        expect(screen.getByText('BƯỚC 02')).toBeInTheDocument();
        expect(screen.getByText('BƯỚC 03')).toBeInTheDocument();
        expect(screen.getByText('BƯỚC 04')).toBeInTheDocument();
        expect(
            screen.getByText(/Bảng giải trình ký hiệu toán học trong báo cáo OBE/i)
        ).toBeInTheDocument();
        expect(document.body.querySelectorAll('.katex').length).toBeGreaterThan(15);
    });

    it('cho phép chuyển sang tab Mô phỏng & Kiểm chứng số liệu trực tiếp và tự động tính toán lại', () => {
        render(
            <ObeMethodologyModal
                open={true}
                onClose={() => {}}
                course={{
                    code: 'DBS201',
                    name: 'Hệ cơ sở dữ liệu',
                    student_threshold: 50,
                    class_target: 70,
                }}
            />
        );

        const simTabBtn = screen.getByRole('button', {
            name: /Mô phỏng & Kiểm chứng số liệu trực tiếp/i,
        });
        fireEvent.click(simTabBtn);

        expect(screen.getByText(/Đánh giá thường xuyên \(Chuyên cần\)/i)).toBeInTheDocument();
        expect(screen.getByText(/Kiểm tra Giữa kỳ/i)).toBeInTheDocument();
        expect(screen.getByText(/Thi kết thúc học phần \(Cuối kỳ\)/i)).toBeInTheDocument();
        expect(screen.getByText(/Đạt chuẩn cá nhân \(75.5%\)/i)).toBeInTheDocument();
        expect(screen.getByText(/Đạt chỉ tiêu kiểm định \(80%\)/i)).toBeInTheDocument();
    });
});

