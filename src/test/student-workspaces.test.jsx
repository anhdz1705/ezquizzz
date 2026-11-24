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
    expect(screen.getByText('Giám sát thi')).toBeInTheDocument();
    expect(screen.getByText('Chưa làm')).toHaveClass('student-status--joined');
    fireEvent.click(screen.getByRole('button', { name: 'Vào phòng thi' }));
    expect(onStartQuiz).toHaveBeenCalledOnce();
});

test('Bài tự luyện lớp đã nộp cho phép cả Xem kết quả lẫn Luyện lại và hiển thị điểm hệ 10', () => {
    const onStartQuiz = vi.fn();
    const navigate = vi.fn();

    render(
        <MyQuizRow
            quiz={{
                id: 12,
                title: 'Bài tự luyện Chương 2',
                courseCode: 'IT002',
                classCode: 'IT002.O12',
                examType: 'practice',
                participantStatus: 'submitted',
                questions: 10,
                duration: 15,
                latestAttempt: { id: 55, score: 85 },
            }}
            navigate={navigate}
            onStartQuiz={onStartQuiz}
        />,
    );

    expect(screen.getByText('Điểm gần nhất: 8.5/10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    expect(navigate).toHaveBeenCalledWith('/quiz/12/result/55');

    fireEvent.click(screen.getByRole('button', { name: 'Luyện lại' }));
    expect(onStartQuiz).toHaveBeenCalledOnce();
});

test('Danh sách bài thi & tự luyện hỗ trợ lọc theo loại bài và tìm kiếm theo mã học phần', () => {
    mockApi([{ url: '/api/student-dashboard/exam-timeline', body: { success: true, data: [] } }]);
    const setFilter = vi.fn();

    render(
        <MyQuizzesPanel
            quizzes={[
                { id: 1, title: 'Thi giữa kỳ CSDL', courseCode: 'IT004', examType: 'midterm', participantStatus: 'joined', questions: 30, duration: 60 },
                { id: 2, title: 'Tự luyện SQL', courseCode: 'IT004', examType: 'practice', participantStatus: 'submitted', questions: 15, duration: 20, latestAttempt: { id: 9, score: 90 } },
            ]}
            stats={{ total: 2, joined: 1, submitted: 1, bestScore: 90 }}
            loading={false}
            filter="all"
            setFilter={setFilter}
            navigate={vi.fn()}
            onStartQuiz={vi.fn()}
        />,
    );

    expect(screen.getByText('9.0/10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tự luyện lớp' }));
    expect(setFilter).toHaveBeenCalledWith('practice');

    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm bài thi hoặc lớp học phần' }), {
        target: { value: 'SQL' },
    });
    expect(screen.getByText('Tự luyện SQL')).toBeInTheDocument();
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
    expect(screen.getAllByText('8.0/10').length).toBeGreaterThanOrEqual(3);
    expect(container.querySelector('.student-history-score i')).toHaveStyle({ width: '80%' });
    expect(screen.getByText('IT001 · IT001.O11')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    expect(navigate).toHaveBeenCalledWith('/quiz/3/result/9');

    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm theo tên bài thi' }), { target: { value: 'Không tồn tại' } });
    expect(screen.getByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
});

test('Lịch sử hiển thị xu hướng điểm hệ 10 khi đủ dữ liệu hai tuần', () => {
    const formatDate = (date) => [
        String(date.getDate()).padStart(2, '0'),
        String(date.getMonth() + 1).padStart(2, '0'),
        date.getFullYear(),
    ].join('/');
    const currentDate = new Date();
    const previousWeekDate = new Date();
    previousWeekDate.setDate(previousWeekDate.getDate() - 8);

    render(
        <HistoryPanel
            history={{
                stats: { totalAttempts: 2, passedAttempts: 2, averageScore: 80, bestScore: 90, pendingFeedbackAttempts: 0 },
                data: [
                    { id: 1, attemptId: 1, title: 'Tuần này', date: formatDate(currentDate), score: 90, status: 'Đạt', canReviewAnswers: true },
                    { id: 2, attemptId: 2, title: 'Tuần trước', date: formatDate(previousWeekDate), score: 70, status: 'Đạt', canReviewAnswers: true },
                ],
            }}
            navigate={vi.fn()}
        />,
    );

    expect(screen.getByText('Tăng 2.0 đ (hệ 10) so với tuần trước')).toBeInTheDocument();
});

test('Hộp Kiểm tra Sẵn sàng Thiết bị & Quy chế Phòng thi hiển thị trạng thái thiết bị và đóng/mở quy chế', () => {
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
        screen.getByRole('heading', { name: /Kiểm tra Sẵn sàng Thiết bị & Quy chế Phòng thi/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Trình duyệt khảo thí')).toBeInTheDocument();
    expect(screen.getByText('Khóa 1 thiết bị duy nhất')).toBeInTheDocument();

    const toggleRulesBtn = screen.getByRole('button', { name: /Xem quy chế phòng thi/i });
    fireEvent.click(toggleRulesBtn);

    expect(
        screen.getByText(/Quy chế Phòng thi Trực tuyến & Cơ chế Giám sát Học thuật/i),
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
    const course3Cols = {
        courseCode: 'IT101',
        courseName: 'Cơ sở dữ liệu',
        credits: 3,
        classCode: 'IT101.1',
        semesterName: 'Học kỳ 1 (2026-2027)',
        teacherName: 'TS. Nguyễn Văn A',
        finalScore10: null,
        letterGrade: '—',
        gpa4: null,
        isPassed: false,
        components: [
            { componentId: 1, name: 'Chuyên cần', weight: 10, score10: 9.0 },
            { componentId: 2, name: 'Giữa kỳ', weight: 30, score10: 7.5 },
            { componentId: 3, name: 'Cuối kỳ', weight: 60, score10: null },
        ],
    };

    const html3 = buildCourseTranscriptHtml(course3Cols, studentInfo);
    const doc3 = new DOMParser().parseFromString(html3, 'text/html');
    const summaryTable3 = doc3.querySelector('table[aria-label="Bảng điểm thành phần học phần"]');
    const compHeaders3 = summaryTable3.querySelectorAll('th.col-comp');
    expect(compHeaders3).toHaveLength(3);
    expect(compHeaders3[0].textContent).toContain('Chuyên cần');
    expect(compHeaders3[1].textContent).toContain('Giữa kỳ');
    expect(compHeaders3[2].textContent).toContain('Cuối kỳ');

    const compCells3 = summaryTable3.querySelectorAll('tbody tr td.col-comp-val');
    // 3 cột thành phần + 4 cột tổng kết (Tổng kết hệ 10, Hệ 4, Điểm chữ, Kết quả) = 7 ô
    expect(compCells3).toHaveLength(7);
    expect(compCells3[0].textContent).toBe('9.0');
    expect(compCells3[1].textContent).toBe('7.5');
    expect(compCells3[2].textContent).toBe(''); // Cuối kỳ chưa có điểm -> để trống hoàn toàn

    // Trường hợp 2: Học phần có 4 cột điểm thành phần
    const course4Cols = {
        courseCode: 'IT202',
        courseName: 'Công nghệ phần mềm',
        credits: 4,
        classCode: 'IT202.2',
        semesterName: 'Học kỳ 1 (2026-2027)',
        teacherName: 'PGS.TS. Trần Thị B',
        finalScore10: 8.2,
        letterGrade: 'B+',
        gpa4: 3.5,
        isPassed: true,
        components: [
            { componentId: 11, name: 'Chuyên cần', weight: 10, score10: 10.0 },
            { componentId: 12, name: 'Thường xuyên', weight: 15, score10: 8.0 },
            { componentId: 13, name: 'Thực hành / Đồ án', weight: 25, score10: null },
            { componentId: 14, name: 'Cuối kỳ', weight: 50, score10: 7.8 },
        ],
    };

    const html4 = buildCourseTranscriptHtml(course4Cols, studentInfo);
    const doc4 = new DOMParser().parseFromString(html4, 'text/html');
    const summaryTable4 = doc4.querySelector('table[aria-label="Bảng điểm thành phần học phần"]');
    const compHeaders4 = summaryTable4.querySelectorAll('th.col-comp');
    expect(compHeaders4).toHaveLength(4);

    const compCells4 = summaryTable4.querySelectorAll('tbody tr td.col-comp-val');
    // 4 cột thành phần + 4 cột tổng kết = 8 ô
    expect(compCells4).toHaveLength(8);
    expect(compCells4[0].textContent).toBe('10.0');
    expect(compCells4[1].textContent).toBe('8.0');
    expect(compCells4[2].textContent).toBe(''); // Thực hành chưa có điểm -> để trống
    expect(compCells4[3].textContent).toBe('7.8');
    expect(compCells4[4].textContent).toBe('8.2'); // Tổng kết hệ 10
    expect(compCells4[5].textContent).toBe('3.5'); // Điểm hệ 4
    expect(compCells4[6].textContent).toBe('B+'); // Điểm chữ
    expect(compCells4[7].textContent).toBe('Đạt'); // Kết quả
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

    expect(await screen.findByText('Tiếng Anh cơ bản 1')).toBeInTheDocument();
    expect(screen.getByText('BAE10123')).toBeInTheDocument();
    expect(screen.getByText('8.60')).toBeInTheDocument();
    expect(screen.getByText('4.00')).toBeInTheDocument();
    expect(screen.getByLabelText('Đạt học phần')).toBeInTheDocument();
});


