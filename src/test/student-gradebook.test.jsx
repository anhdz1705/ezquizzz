import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import GradebookPanel from '@/features/student/gradebook/ui/GradebookPanel';
import CourseGradebookDetailModal from '@/features/student/gradebook/ui/CourseGradebookDetailModal';
import { buildCourseTranscriptHtml } from '@/features/student/gradebook/lib/printCourseTranscript';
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

test('GradebookPanel hiển thị KPI theo bài thi (không hiển thị CLO/Rubric) và mở được modal chi tiết', async () => {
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

    // Tiêu đề mới sạch sẽ, không còn CLO hay Rubric
    expect(await screen.findByText('Bảng điểm & Lịch sử bài thi')).toBeInTheDocument();
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(screen.getByText('10.0 / 10')).toBeInTheDocument();
    expect(screen.queryByText(/Mức độ đạt chuẩn CLO/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Rubric/i)).not.toBeInTheDocument();

    // Kiểm tra dòng học phần, các bài thi độc lập
    expect(screen.getAllByText('DBS201').length).toBeGreaterThan(0);
    expect(screen.getByText('Hệ cơ sở dữ liệu')).toBeInTheDocument();
    expect(screen.getByText('Giữa kỳ SQL & Thiết kế CSDL')).toBeInTheDocument();
    expect(screen.getByText('Cuối kỳ Hệ CSDL')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Biểu đồ điểm/i })).not.toBeInTheDocument();

    // Mở modal chi tiết học phần từ nút Chi tiết ở dòng bài thi
    const detailBtns = screen.getAllByRole('button', { name: /^Chi tiết$/i });
    fireEvent.click(detailBtns[0]);

    // Modal hiển thị bảng điểm từng bài thi, nút In Phiếu điểm và biểu đồ so sánh điểm
    expect(await screen.findByRole('table', { name: /Bảng điểm từng bài thi của học phần/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In Phiếu điểm/i })).toBeInTheDocument();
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

    expect(await screen.findByText('1 / 2')).toBeInTheDocument();
    expect(screen.getAllByText('6.7 / 10').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Kiểm tra thường xuyên').length).toBeGreaterThan(0);
    expect(screen.getByText('MĐ-02')).toBeInTheDocument();
    expect(screen.getAllByText('Kiểm tra giữa kỳ').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Chưa thi').length).toBeGreaterThan(0);
});

test('CourseGradebookDetailModal hiển thị bảng điểm từng bài thi, biểu đồ so sánh lớp và in phiếu A4 sạch (không CLO/Rubric/Dự báo)', async () => {
    const partialForecastCourse = {
        ...mockCourseData,
        weightedCourseScore10: 8.5,
        weightedLetterGrade: 'A',
        isPartialCourseWeight: true,
        assessedWeightPercent: 40,
        exams: [
            {
                quizId: 11,
                quizTitle: 'Điểm danh & Thái độ',
                componentId: 1,
                componentName: 'Đánh giá chuyên cần',
                componentWeight: 10,
                timeTakenSeconds: 321,
                score10: 10.0,
                correctAnswers: 10,
                questionCount: 10,
            },
            {
                quizId: 12,
                quizTitle: 'Giữa kỳ SQL',
                componentId: 2,
                componentName: 'Kiểm tra giữa kỳ',
                componentWeight: 30,
                score10: 8.0,
                correctAnswers: 16,
                questionCount: 20,
            },
            {
                quizId: 13,
                quizTitle: 'Thi kết thúc học phần',
                componentId: 3,
                componentName: 'Thi KTHP',
                componentWeight: 60,
                score10: null,
            },
        ],
    };

    render(
        <CourseGradebookDetailModal
            course={partialForecastCourse}
            isOpen={true}
            onClose={vi.fn()}
        />
    );

    // Không hiển thị tab CLO, Dự báo điểm hay cột Rubric
    expect(screen.queryByRole('button', { name: /Năng lực CLO/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Phân tích & Dự báo điểm/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Đánh giá Rubric/i)).not.toBeInTheDocument();

    // Hiển thị bảng điểm tách rõ cột Bài thi, Thành phần, Trọng số, Thời gian làm
    expect(screen.getByRole('columnheader', { name: 'Bài thi' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Thành phần' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Trọng số' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Thời gian làm' })).toBeInTheDocument();
    expect(screen.getByText('Đánh giá chuyên cần')).toBeInTheDocument();
    expect(screen.getByText('10%')).toBeInTheDocument();
    expect(screen.getByText('5p 21s')).toBeInTheDocument();

    // Hiển thị bảng điểm, nút In Phiếu điểm và biểu đồ so sánh lớp
    expect(screen.getByRole('button', { name: /In Phiếu điểm/i })).toBeInTheDocument();
    expect(screen.getByText('So sánh Điểm từng Bài thi với Điểm TB Lớp (Hệ 10)')).toBeInTheDocument();

    // Không hiển thị điểm chữ ở modal hay phiếu in A4
    expect(screen.getByText('8.5 / 10')).toBeInTheDocument();
    expect(screen.queryByText(/8\.5 \/ 10 \(A\)/i)).not.toBeInTheDocument();

    // Kiểm tra Phiếu in A4 không chứa CLO, Rubric hay Điểm chữ
    const html = buildCourseTranscriptHtml(partialForecastCourse, { name: 'Nguyễn Văn A', studentCode: '22001' });
    expect(html).not.toContain('CHUẨN ĐẦU RA HỌC PHẦN (CLO)');
    expect(html).not.toContain('Đánh giá Rubric');
    expect(html).not.toContain('Điểm chữ');
    expect(html).toContain('PHIẾU KẾT QUẢ BÀI THI HỌC PHẦN');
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

test('GradebookPanel gộp 1 màn hình duy nhất hiển thị Số câu đúng, Thời gian làm, bỏ nút Xem bài bên ngoài và xem lại bài trong modal Chi tiết', async () => {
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

    expect(await screen.findByText(/Tạm tính: 8\.5\/10/i)).toBeInTheDocument();
    expect(screen.queryByText(/Tạm tính: 8\.5\/10 \(A\)/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Thi cuối kỳ \(50%\) · KTHP/i)).toBeInTheDocument();
    expect(screen.getByText('17/20 câu')).toBeInTheDocument();
    expect(screen.getByText('30 phút')).toBeInTheDocument();

    // Không còn 2 tab con, không còn nút Biểu đồ điểm và không còn nút Xem bài bên ngoài
    expect(screen.queryByRole('tab', { name: /Lịch sử nộp bài/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Biểu đồ điểm/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Xem bài$/i })).not.toBeInTheDocument();

    // Bấm nút Chi tiết để mở modal, sau đó bấm Xem lại bài bên trong modal
    fireEvent.click(screen.getByRole('button', { name: /^Chi tiết$/i }));
    const reviewBtn = await screen.findByRole('button', { name: /Xem lại bài/i });
    fireEvent.click(reviewBtn);
    expect(navigateMock).toHaveBeenCalledWith('/quiz/301/result/901');
});

test('CourseGradebookDetailModal hiển thị Điểm tạm tính (10% HP) khi học phần đủ 100% thành phần nhưng sinh viên mới thi 10%', () => {
    const partialAssessedCourse = {
        ...mockCourseData,
        managedWeightPercent: 100,
        assessedWeightPercent: 10,
        isPartialCourseWeight: false,
        weightedCourseScore10: 5.0,
        exams: [
            {
                quizId: 401,
                quizTitle: 'Kiểm tra Thường xuyên',
                componentId: 1,
                componentName: 'Chuyên cần',
                componentWeight: 10,
                score10: 5.0,
                correctAnswers: 5,
                questionCount: 10,
            },
            {
                quizId: 402,
                quizTitle: 'Kiểm tra giữa kỳ',
                componentId: 2,
                componentName: 'Thi giữa kỳ',
                componentWeight: 40,
                score10: null,
            },
        ],
    };

    render(
        <CourseGradebookDetailModal
            course={partialAssessedCourse}
            isOpen={true}
            onClose={vi.fn()}
        />
    );

    expect(screen.getByText('Điểm tạm tính (10% HP)')).toBeInTheDocument();
    expect(screen.queryByText('Điểm tổng hợp (100% HP)')).not.toBeInTheDocument();
});
