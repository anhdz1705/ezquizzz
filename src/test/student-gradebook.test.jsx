import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import GradebookPanel from '@/features/student/gradebook/ui/GradebookPanel';
import CloRadarChart from '@/features/student/gradebook/ui/CloRadarChart';
import CourseGradebookDetailModal from '@/features/student/gradebook/ui/CourseGradebookDetailModal';
import ExamTimelineSection from '@/features/student/my-quizzes/ui/ExamTimelineSection';
import * as gradebookApi from '@/features/student/gradebook/api/gradebookApi';

const mockCourseData = {
    courseId: 1,
    courseCode: 'DBS201',
    courseName: 'Hệ cơ sở dữ liệu',
    credits: 3,
    classCode: '22CT1',
    className: 'Hệ cơ sở dữ liệu',
    semesterCode: '2026-2027_HK1',
    semesterName: 'Học kỳ 1 (2026-2027)',
    teacherName: 'ThS Nguyễn Tất Phú Cường',
    studentThreshold: 50,
    classTarget: 70,
    finalScore10: 8.5,
    letterGrade: 'A',
    gpa4: 4.0,
    gradeLabel: 'Giỏi / Xuất sắc',
    isPassed: true,
    status: 'passed',
    components: [
        {
            componentId: 1,
            name: 'Đánh giá chuyên cần',
            weight: 10,
            score10: 10.0,
            quizTitle: 'Điểm danh & Thái độ',
        },
        {
            componentId: 2,
            name: 'Kiểm tra giữa kỳ',
            weight: 30,
            score10: 8.0,
            quizTitle: 'Giữa kỳ SQL & Thiết kế CSDL',
        },
        {
            componentId: 3,
            name: 'Thi kết thúc học phần',
            weight: 60,
            score10: 8.5,
            quizTitle: 'Cuối kỳ Hệ CSDL',
        },
    ],
    cloSummary: {
        totalClos: 3,
        metClos: 3,
        attainmentRate: 100,
    },
    clos: [
        {
            code: 'CLO1',
            description: 'Hiểu mô hình dữ liệu quan hệ và cú pháp SQL',
            bloomLevel: 'Mức 2 - Hiểu',
            scorePercent: 90,
            threshold: 50,
            target: 70,
            status: 'exceeded',
        },
        {
            code: 'CLO2',
            description: 'Viết truy vấn SQL phức hợp và chỉ mục',
            bloomLevel: 'Mức 3 - Vận dụng',
            scorePercent: 82,
            threshold: 50,
            target: 70,
            status: 'exceeded',
        },
        {
            code: 'CLO3',
            description: 'Chuẩn hóa CSDL và phân tích Transaction',
            bloomLevel: 'Mức 4 - Phân tích',
            scorePercent: 75,
            threshold: 50,
            target: 70,
            status: 'exceeded',
        },
    ],
};

test('GradebookPanel hiển thị KPI tổng kết, danh sách môn học và mở được modal chi tiết', async () => {
    vi.spyOn(gradebookApi, 'getStudentCourseCloRadar').mockResolvedValue({
        data: {
            course: mockCourseData,
            radarData: mockCourseData.clos,
            summary: mockCourseData.cloSummary,
        },
    });

    vi.spyOn(gradebookApi, 'getStudentGradebook').mockResolvedValue({
        data: {
            summary: {
                totalCourses: 1,
                totalCredits: 3,
                accumulatedCredits: 3,
                gpa10: 8.5,
                gpa4: 4.0,
                overallLetterGrade: 'A',
                totalClosAssessed: 3,
                totalClosMet: 3,
                overallAttainmentRate: 100,
            },
            courses: [mockCourseData],
        },
    });

    render(<GradebookPanel />);

    // Kiểm tra render tiêu đề và thông số KPI
    expect(await screen.findByText('Bảng điểm Học phần & Chuẩn đầu ra (CLO)')).toBeInTheDocument();
    expect(screen.getByText('3 / 3 TC')).toBeInTheDocument();
    expect(screen.getByText('8.5 đ')).toBeInTheDocument();
    expect(screen.getByText('4 (A)')).toBeInTheDocument();

    // Kiểm tra dòng học phần
    expect(screen.getByText('DBS201')).toBeInTheDocument();
    expect(screen.getByText('Hệ cơ sở dữ liệu')).toBeInTheDocument();

    // Mở modal chi tiết học phần
    const detailBtn = screen.getByRole('button', { name: /Chi tiết/i });
    fireEvent.click(detailBtn);

    // Modal hiển thị bảng điểm thành phần
    expect(await screen.findByText('Bảng điểm Thành phần & Trọng số')).toBeInTheDocument();
    expect(screen.getByText('Đánh giá chuyên cần')).toBeInTheDocument();
    expect(screen.getByText('Kiểm tra giữa kỳ')).toBeInTheDocument();
    expect(screen.getByText('Thi kết thúc học phần')).toBeInTheDocument();
});

test('CourseGradebookDetailModal chuyển đổi mượt mà giữa Bảng điểm thành phần và Đa giác năng lực CLO', async () => {
    vi.spyOn(gradebookApi, 'getStudentCourseCloRadar').mockResolvedValue({
        data: {
            course: {
                code: 'DBS201',
                name: 'Hệ cơ sở dữ liệu',
                studentThreshold: 50,
                classTarget: 70,
            },
            radarData: mockCourseData.clos.map((c) => ({
                code: c.code,
                name: c.code,
                fullDescription: c.description,
                bloomLevel: c.bloomLevel,
                studentScore: c.scorePercent,
                threshold: c.threshold,
                target: c.target,
                status: c.status,
            })),
            summary: mockCourseData.cloSummary,
        },
    });

    render(
        <CourseGradebookDetailModal
            course={mockCourseData}
            isOpen={true}
            onClose={vi.fn()}
        />
    );

    // Click chuyển sang subtab Năng lực CLO & Đánh giá Rubric (4 mức)
    const radarTabBtn = screen.getByRole('button', { name: /Năng lực CLO/i });
    fireEvent.click(radarTabBtn);

    // Chờ loading biến mất
    await waitFor(() => {
        expect(screen.queryByText('Đang nạp phân tích đa giác năng lực chuẩn đầu ra...')).not.toBeInTheDocument();
    });

    expect(await screen.findByText(/Đa giác Năng lực Chuẩn đầu ra/i)).toBeInTheDocument();
    expect(screen.getByText('CLO1')).toBeInTheDocument();
    expect(screen.getByText('CLO2')).toBeInTheDocument();
    expect(screen.getByText('CLO3')).toBeInTheDocument();
});

test('ExamTimelineSection hiển thị ca thi sắp diễn ra và ca thi đang mở thi với Live Badge', async () => {
    vi.spyOn(gradebookApi, 'getExamTimeline').mockResolvedValue({
        data: [
            {
                id: 101,
                title: 'Thi thử Giữa kỳ Hệ CSDL',
                courseCode: 'DBS201',
                classCode: '22CT1',
                componentName: 'Giữa kỳ',
                duration: 45,
                teacherName: 'ThS Nguyễn Tất Phú Cường',
                examStatus: 'open',
                countdownSeconds: 3600,
            },
        ],
    });

    const onStartQuiz = vi.fn();
    render(<ExamTimelineSection onStartQuiz={onStartQuiz} />);

    expect(await screen.findByText('Lịch thi & Ca thi Trực tuyến')).toBeInTheDocument();
    expect(screen.getByText('ĐANG MỞ THI')).toBeInTheDocument();
    expect(screen.getByText('Thi thử Giữa kỳ Hệ CSDL')).toBeInTheDocument();

    const startBtn = screen.getByRole('button', { name: /Vào phòng thi ngay/i });
    fireEvent.click(startBtn);
    expect(onStartQuiz).toHaveBeenCalledOnce();
});
