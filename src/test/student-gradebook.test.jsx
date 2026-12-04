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

test('GradebookPanel hiển thị KPI theo từng bài thi, danh sách bài thi của học phần và mở được modal chi tiết', async () => {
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
                totalExams: 3,
                completedExamsCount: 3,
                passedExamsCount: 3,
                highestExamScore10: 10.0,
                totalClosAssessed: 3,
                totalClosMet: 3,
                overallAttainmentRate: 100,
            },
            courses: [mockCourseData],
        },
    });

    render(<GradebookPanel />);

    // Kiểm tra render tiêu đề và thông số KPI theo từng bài thi (trên có tiêu đề, dưới chỉ hiển thị số)
    expect(await screen.findByText('Bảng điểm Bài thi & Chuẩn đầu ra (CLO)')).toBeInTheDocument();
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(screen.getByText('10.0 / 10')).toBeInTheDocument();

    // Kiểm tra dòng học phần, các bài thi độc lập và không còn nút Biểu đồ điểm ở ngoài thanh lọc
    expect(screen.getAllByText('DBS201').length).toBeGreaterThan(0);
    expect(screen.getByText('Hệ cơ sở dữ liệu')).toBeInTheDocument();
    expect(screen.getByText('Giữa kỳ SQL & Thiết kế CSDL')).toBeInTheDocument();
    expect(screen.getByText('Cuối kỳ Hệ CSDL')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Biểu đồ điểm/i })).not.toBeInTheDocument();

    // Mở modal chi tiết học phần từ nút Chi tiết ở dòng bài thi
    const detailBtns = screen.getAllByRole('button', { name: /^Chi tiết$/i });
    fireEvent.click(detailBtns[0]);

    // Modal hiển thị bảng điểm từng bài thi và biểu đồ so sánh điểm
    expect(await screen.findByText(/Bảng điểm từng Bài thi/i)).toBeInTheDocument();
    expect(screen.getByText('So sánh Điểm từng Bài thi với Điểm TB Lớp (Hệ 10)')).toBeInTheDocument();
});

test('GradebookPanel hiển thị đúng trạng thái bài thi đã chấm và bài thi chưa thi (của bài nào ra bài đó)', async () => {
    const partialCourse = {
        ...mockCourseData,
        courseId: 2,
        exams: [
            { quizId: 1, quizTitle: 'Kiểm tra thường xuyên', examSetCode: 'MĐ-02', score10: 6.7, scorePercent: 67, isPassed: true },
            { quizId: 2, quizTitle: 'Kiểm tra giữa kỳ', examSetCode: null, score10: null, scorePercent: null, isPassed: false },
        ],
    };

    vi.spyOn(gradebookApi, 'getStudentGradebook').mockResolvedValue({
        data: {
            summary: {
                totalCourses: 1,
                totalExams: 2,
                completedExamsCount: 1,
                passedExamsCount: 1,
                highestExamScore10: 6.7,
                totalClosAssessed: 3,
                totalClosMet: 1,
                overallAttainmentRate: 33,
            },
            courses: [partialCourse],
        },
    });

    render(<GradebookPanel user={{ id: 999 }} />);

    expect(await screen.findByText('1 / 1')).toBeInTheDocument();
    expect(screen.getByText('6.7 / 10')).toBeInTheDocument();
    expect(screen.getAllByText('Kiểm tra thường xuyên').length).toBeGreaterThan(0);
    expect(screen.getByText('MĐ-02')).toBeInTheDocument();
    expect(screen.getAllByText('Kiểm tra giữa kỳ').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Chưa thi').length).toBeGreaterThan(0);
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

test('GradebookPanel gộp 1 màn hình duy nhất hiển thị Số câu đúng, Thời gian làm, điểm tổng hợp trọng số và nút Xem bài', async () => {
    vi.spyOn(gradebookApi, 'getStudentGradebook').mockResolvedValue({
        data: {
            summary: {
                totalCourses: 1,
                totalExams: 1,
                completedExamsCount: 1,
                passedExamsCount: 1,
                highestExamScore10: 8.5,
                overallAttainmentRate: 100,
            },
            courses: [
                {
                    ...mockCourseData,
                    managedWeightPercent: 50,
                    assessedWeightPercent: 50,
                    isPartialCourseWeight: true,
                    weightedCourseScore10: 8.5,
                    weightedLetterGrade: 'A',
                    weightedPassed: true,
                    exams: [
                        {
                            ...mockCourseData.components[0],
                            quizId: 301,
                            attemptId: 901,
                            quizTitle: 'Thi cuối kỳ Hệ CSDL',
                            componentName: 'Thi cuối kỳ',
                            componentWeight: 50,
                            isFinalExam: true,
                            correctAnswers: 17,
                            questionCount: 20,
                            timeTakenSeconds: 1800,
                            canReviewAnswers: true,
                        },
                    ],
                },
            ],
        },
    });

    const navigateMock = vi.fn();
    render(<GradebookPanel user={{ id: 888 }} navigate={navigateMock} />);

    expect(await screen.findByText(/Tạm tính: 8\.5\/10 \(A\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Thi cuối kỳ \(50%\) · KTHP/i)).toBeInTheDocument();
    expect(screen.getByText('17/20 câu')).toBeInTheDocument();
    expect(screen.getByText('30 phút')).toBeInTheDocument();

    // Không còn 2 tab con và không còn nút Biểu đồ điểm bên ngoài
    expect(screen.queryByRole('tab', { name: /Lịch sử nộp bài/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Biểu đồ điểm/i })).not.toBeInTheDocument();

    // Bấm nút Xem bài để mở thẳng trang chi tiết đúng/sai của lượt làm bài
    const reviewBtn = screen.getByRole('button', { name: /Xem bài/i });
    fireEvent.click(reviewBtn);
    expect(navigateMock).toHaveBeenCalledWith('/quiz/301/result/901');
});
