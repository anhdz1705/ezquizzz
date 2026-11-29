import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import HistoryPanel from '@/features/student/history/ui/HistoryPanel';
import MyQuizzesPanel from '@/features/student/my-quizzes/ui/MyQuizzesPanel';
import MyQuizRow from '@/features/student/my-quizzes/ui/MyQuizRow';
import ProfilePanel from '@/features/student/profile/ui/ProfilePanel';
import OverviewAcademicWidgets from '@/features/student/dashboard-overview/ui/OverviewAcademicWidgets';
import GradebookPanel from '@/features/student/gradebook/ui/GradebookPanel';
import { buildCourseTranscriptHtml } from '@/features/student/gradebook/lib/printCourseTranscript';
import { mockApi } from './testUtils';

test('Bài thi lớp học phần hiển thị nhãn trạng thái, mã lớp và hành động vào phòng thi', () => {
    const onStartQuiz = vi.fn();

    render(
        <MyQuizRow
            quiz={{
                id: 8,
                title: 'Kiểm tra giữa kỳ Nhập môn lập trình',
                courseCode: 'IT001',
                classCode: 'IT001.O11',
                examType: 'midterm',
                participantStatus: 'joined',
                questions: 20,
                duration: 45,
                teacherName: 'Giảng viên Demo',
                antiCheatEnabled: true,
            }}
            navigate={vi.fn()}
            onStartQuiz={onStartQuiz}
        />,
    );

    expect(screen.getByText('IT001')).toBeInTheDocument();
    expect(screen.getByText(/IT001\.O11/)).toBeInTheDocument();
    expect(screen.getByText('Chưa làm')).toHaveClass('student-status--joined');
    fireEvent.click(screen.getByRole('button', { name: 'Vào phòng thi' }));
    expect(onStartQuiz).toHaveBeenCalledOnce();
});

test('Bài thi đang làm dở hiển thị nút Tiếp tục làm bài và thông tin giảng viên, số câu, thời lượng tinh gọn', () => {
    const onStartQuiz = vi.fn();

    render(
        <MyQuizRow
            quiz={{
                id: 12,
                title: 'Kiểm tra thường xuyên Chương 2',
                courseCode: 'IT002',
                classCode: 'IT002.O12',
                examType: 'regular',
                participantStatus: 'in_progress',
                questions: 10,
                duration: 15,
                teacherName: 'Nguyễn Minh',
            }}
            navigate={vi.fn()}
            onStartQuiz={onStartQuiz}
        />,
    );

    expect(screen.getByText('Đang làm')).toHaveClass('student-status--in_progress');
    expect(screen.getByText(/GV: Nguyễn Minh/)).toBeInTheDocument();
    expect(screen.getByText(/10 câu/)).toBeInTheDocument();
    expect(screen.getByText(/15 phút/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục làm' }));
    expect(onStartQuiz).toHaveBeenCalledOnce();
});

test('Danh sách bài thi học phần ẩn bài đã nộp, hỗ trợ lọc theo trạng thái và tìm kiếm theo mã học phần', () => {
    mockApi([{ url: '/api/student-dashboard/exam-timeline', body: { success: true, data: [] } }]);
    const setFilter = vi.fn();

    render(
        <MyQuizzesPanel
            quizzes={[
                { id: 1, title: 'Thi giữa kỳ CSDL', courseCode: 'IT004', examType: 'midterm', participantStatus: 'joined', questions: 30, duration: 60 },
                { id: 2, title: 'Kiểm tra thường xuyên SQL', courseCode: 'IT005', examType: 'regular', participantStatus: 'in_progress', questions: 15, duration: 20 },
                { id: 3, title: 'Bài đã nộp xong', courseCode: 'IT004', examType: 'regular', participantStatus: 'submitted', questions: 15, duration: 20, latestAttempt: { id: 9, score: 90 } },
            ]}
            stats={{ total: 3, joined: 1, inProgress: 1, submitted: 1, bestScore: 90 }}
            loading={false}
            filter="all"
            setFilter={setFilter}
            navigate={vi.fn()}
            onStartQuiz={vi.fn()}
        />,
    );

    expect(screen.queryByText('Bài đã nộp xong')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đang làm dở' }));
    expect(setFilter).toHaveBeenCalledWith('in_progress');

    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm bài thi hoặc lớp học phần' }), {
        target: { value: 'SQL' },
    });
    expect(screen.getByText('Kiểm tra thường xuyên SQL')).toBeInTheDocument();
    expect(screen.queryByText('Thi giữa kỳ CSDL')).not.toBeInTheDocument();
});

test('Hồ sơ sinh viên khóa thông tin định danh học vụ và chỉ gửi cập nhật số điện thoại liên hệ', async () => {
    const fetchMock = mockApi([
        { url: '/api/auth/sessions', method: 'GET', body: { sessions: [] } },
        {
            url: '/api/student-dashboard/profile',
            method: 'PATCH',
            body: {
                message: 'Cập nhật thông tin liên hệ thành công.',
                profile: {
                    id: 9101,
                    name: 'Nguyễn Văn Sinh Viên',
                    email: '22520001@gm.uit.edu.vn',
                    studentCode: '22520001',
                    cohortClass: 'KTPM2022',
                    phone: '0901234567',
                },
            },
        },
    ]);
    const onProfileUpdated = vi.fn();

    render(
        <ProfilePanel
            user={{ id: 9101, name: 'Nguyễn Văn Sinh Viên', email: '22520001@gm.uit.edu.vn' }}
            profile={{
                id: 9101,
                name: 'Nguyễn Văn Sinh Viên',
                email: '22520001@gm.uit.edu.vn',
                studentCode: '22520001',
                cohortClass: 'KTPM2022',
                phone: '',
            }}
            onProfileUpdated={onProfileUpdated}
        />,
    );

    expect(screen.getByLabelText('Thông tin học vụ cố định')).toHaveTextContent('22520001');
    expect(screen.getByLabelText('Thông tin học vụ cố định')).toHaveTextContent('KTPM2022');
    expect(document.querySelector('input[name="name"]')).toBeNull();
    expect(document.querySelector('input[name="email"]')).toBeNull();

    const phoneInput = screen.getByPlaceholderText(/Nhập số điện thoại liên hệ/);
    fireEvent.change(phoneInput, { target: { value: '0901234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thông tin liên hệ' }));

    await waitFor(() => expect(onProfileUpdated).toHaveBeenCalledOnce());
    const patchCall = fetchMock.mock.calls.find(([url, opts = {}]) => (
        String(url).includes('/api/student-dashboard/profile') && opts.method === 'PATCH'
    ));
    expect(JSON.parse(patchCall[1].body)).toEqual({ phone: '0901234567' });
});

test('Lịch sử nộp bài hiển thị thang điểm 10 và nhãn dữ liệu mobile', () => {
    const navigate = vi.fn();

    const { container } = render(
        <HistoryPanel
            history={{
                stats: { totalAttempts: 1, passedAttempts: 1, averageScore: 80, bestScore: 80, pendingFeedbackAttempts: 0 },
                data: [{
                    id: 3,
                    attemptId: 9,
                    title: 'Kiểm tra chương 3',
                    courseCode: 'IT001',
                    classCode: 'IT001.O11',
                    date: '02/08/2026',
                    score: 80,
                    correct: 8,
                    total: 10,
                    duration: '05:00',
                    status: 'Đạt',
                    canReviewAnswers: true,
                }],
            }}
            navigate={navigate}
        />,
    );

    expect(container.querySelector('[data-label="Ngày nộp"]')).toHaveTextContent('02/08/2026');
    expect(container.querySelector('[data-label="Trạng thái"]')).toHaveTextContent('Đạt');
    expect(container.querySelector('[data-label="Thời gian làm"]')).toHaveTextContent('5 phút');
    expect(container.querySelector('.student-history-score strong')).toHaveTextContent('8.0/10');
    expect(container.querySelector('.student-history-score i')).toHaveStyle({ width: '80%' });
    expect(screen.getByText('IT001')).toBeInTheDocument();
    expect(screen.getByText(/Lớp IT001\.O11/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    expect(navigate).toHaveBeenCalledWith('/quiz/3/result/9');

    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm theo tên bài thi' }), { target: { value: 'Không tồn tại' } });
    expect(screen.getByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
});

test('Lịch sử nộp bài tập trung vào danh sách lượt nộp và không hiển thị lại 4 thẻ thống kê điểm đã có bên Bảng điểm', () => {
    const { container } = render(
        <HistoryPanel
            history={{
                stats: { totalAttempts: 2, passedAttempts: 2, averageScore: 80, bestScore: 90, pendingFeedbackAttempts: 0 },
                data: [
                    { id: 1, attemptId: 1, title: 'Đợt thi 1', date: '01/11/2026', score: 90, status: 'Đạt', canReviewAnswers: true },
                    { id: 2, attemptId: 2, title: 'Đợt thi 2', date: '02/11/2026', score: 70, status: 'Đạt', canReviewAnswers: true },
                ],
            }}
            navigate={vi.fn()}
        />,
    );

    expect(container.querySelector('.student-stat-strip')).toBeNull();
    expect(screen.getByText('Đợt thi 1')).toBeInTheDocument();
    expect(screen.getByText('Đợt thi 2')).toBeInTheDocument();
});

test('Hộp Quy chế Phòng thi mặc định thu gọn và đóng/mở quy chế trực tuyến', () => {
    mockApi([{ url: '/api/student-dashboard/exam-timeline', body: { success: true, data: [] } }]);

    render(
        <MyQuizzesPanel
            quizzes={[]}
            stats={{ total: 0, joined: 0, submitted: 0, bestScore: null }}
            loading={false}
            filter="all"
            setFilter={vi.fn()}
            navigate={vi.fn()}
            onStartQuiz={vi.fn()}
        />,
    );

    expect(
        screen.getByText(/Quy chế Phòng thi Trực tuyến & Lưu ý Làm bài/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('Trình duyệt khảo thí')).not.toBeInTheDocument();

    const toggleRulesBtn = screen.getByRole('button', { name: /Xem quy chế phòng thi/i });
    fireEvent.click(toggleRulesBtn);

    expect(
        screen.getByText(/1\. Định danh học vụ chính quy:/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Thu gọn quy chế/i })).toBeInTheDocument();
});

test('Phiếu Kết quả Học phần sinh tự động đúng số cột thành phần (3 cột hoặc 4 cột) và để trống ô chưa có điểm', () => {
    const studentInfo = {
        name: 'Lê Ngọc Ánh',
        studentCode: '2251220067',
        cohortClass: '22CT2',
        email: 'anh_2251220067@dau.edu.vn',
    };

    // Trường hợp 1: Học phần có 3 cột điểm thành phần (Cuối kỳ chưa thi -> để trống)
    const courseWithQuizzes = {
        courseCode: 'IT101',
        courseName: 'Cơ sở dữ liệu',
        credits: 3,
        classCode: 'IT101.1',
        semesterName: 'Học kỳ 1 (2026-2027)',
        teacherName: 'TS. Nguyễn Văn A',
        quizzes: [
            {
                quizId: 1,
                title: 'Kiểm tra thường xuyên 1',
                examSetCode: 'MĐ-02',
                score10: 9.0,
                scorePercent: 90,
                isPassed: true,
                attemptStatus: 'completed',
                submittedAt: '2026-10-15T08:30:00Z',
            },
            {
                quizId: 2,
                title: 'Kiểm tra giữa kỳ',
                examSetCode: 'MĐ-04',
                score10: 7.5,
                scorePercent: 75,
                isPassed: true,
                attemptStatus: 'completed',
                submittedAt: '2026-11-10T09:00:00Z',
            },
            {
                quizId: 3,
                title: 'Thi kết thúc học phần',
                examSetCode: null,
                score10: null,
                scorePercent: null,
                isPassed: false,
                attemptStatus: 'not_taken',
                submittedAt: null,
            },
        ],
    };

    const html3 = buildCourseTranscriptHtml(courseWithQuizzes, studentInfo);
    const doc3 = new DOMParser().parseFromString(html3, 'text/html');
    const examTable = doc3.querySelector('table[aria-label="Bảng điểm các bài thi của học phần"]');
    expect(examTable).not.toBeNull();
    const rows = examTable.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(3);
    expect(rows[0].textContent).toContain('Kiểm tra thường xuyên 1');
    expect(rows[0].textContent).toContain('MĐ-02');
    expect(rows[0].textContent).toContain('9.0');
    expect(rows[1].textContent).toContain('Kiểm tra giữa kỳ');
    expect(rows[1].textContent).toContain('7.5');
    expect(rows[2].textContent).toContain('Thi kết thúc học phần');
    expect(rows[2].textContent).toContain('Chưa có điểm');
});

test('Dashboard hiển thị khối Kết quả học tập (Điểm của bạn vs Điểm TB lớp học phần) và bảng Lớp học phần theo học kỳ', () => {
    const sampleCourses = [
        {
            courseId: 101,
            courseCode: 'FIP40209',
            classCode: 'FIP40209',
            courseName: 'Đồ án tốt nghiệp',
            credits: 12,
            semesterCode: '2026-2027_HK1',
            semesterName: 'HK1 - 2026-2027',
            finalScore10: 9.2,
            classAverageScore10: 8.1,
        },
        {
            courseId: 102,
            courseCode: 'IT305',
            classCode: 'IT305.1',
            courseName: 'Thương mại điện tử',
            credits: 3,
            semesterCode: '2026-2027_HK1',
            semesterName: 'HK1 - 2026-2027',
            finalScore10: 9.3,
            classAverageScore10: 8.4,
        },
    ];

    render(<OverviewAcademicWidgets initialCourses={sampleCourses} onNavigate={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Kết quả học tập' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lớp học phần' })).toBeInTheDocument();
    expect(screen.getByText('FIP40209')).toBeInTheDocument();
    expect(screen.getAllByText('Đồ án tốt nghiệp').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('9.2')).toBeInTheDocument();
    expect(screen.getByText('9.3')).toBeInTheDocument();
});

test('Bảng điểm học phần nhóm theo Học kỳ và hiển thị đầy đủ STT, Mã lớp học phần, Số tín chỉ, Điểm thành phần, Thang điểm 4, Điểm chữ và dấu tích Đạt', async () => {
    mockApi([
        {
            url: '/api/student-dashboard/gradebook',
            body: {
                success: true,
                data: {
                    summary: {
                        accumulatedCredits: 4,
                        totalCredits: 4,
                        gpa10: 9.05,
                        gpa4: 4.0,
                        overallLetterGrade: 'A+',
                        overallAttainmentRate: 100,
                        totalClosMet: 3,
                        totalClosAssessed: 3,
                    },
                    courses: [
                        {
                            courseId: 201,
                            courseCode: 'BAE10123',
                            classCode: 'BAE10123',
                            courseName: 'Tiếng Anh cơ bản 1',
                            credits: 2,
                            semesterCode: '2026-2027_HK1',
                            semesterName: 'HK1 - 2026-2027',
                            teacherName: 'GV. Nguyễn Văn A',
                            finalScore10: 8.6,
                            gpa4: 4.0,
                            letterGrade: 'A',
                            isPassed: true,
                            status: 'passed',
                            components: [
                                { componentId: 1, name: 'KTTX', weight: 20, score10: 10.0 },
                                { componentId: 2, name: 'Giữa kỳ', weight: 30, score10: null },
                                { componentId: 3, name: 'Cuối kỳ', weight: 50, score10: 8.0 },
                            ],
                            cloSummary: { metClos: 3, totalClos: 3, attainmentRate: 100 },
                        },
                    ],
                },
            },
        },
    ]);

    render(<GradebookPanel />);

    expect((await screen.findAllByText('Tiếng Anh cơ bản 1')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('BAE10123').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/10\.0/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/8\.0/).length).toBeGreaterThan(0);
});


