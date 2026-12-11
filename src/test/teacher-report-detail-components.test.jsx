import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import SecurityReportSection from '@/features/teacher/reports/ui/SecurityReportSection';
import ExamRoomMonitor from '@/features/teacher/reports/ui/ExamRoomMonitor';
import ItemAnalysisSection from '@/features/teacher/reports/ui/ItemAnalysisSection';

vi.mock('@/features/teacher/reports/api/reportsApi', () => ({
    getQuizItemAnalysis: vi.fn(() => Promise.resolve({
        attemptsCount: 15,
        cohortSize: 4,
        examStats: {
            questionCount: 10,
            mean10: 7.25,
            median10: 7.5,
            sd10: 1.42,
            min10: 4.0,
            max10: 9.5,
            kr20: 0.78,
            kr20Label: 'Tốt',
            kr20Tone: 'good',
        },
        sampleInfo: {
            status: 'small',
            hideDiscrimination: false,
            warning: 'Cỡ mẫu nhỏ (15 SV < 30): các chỉ số Độ khó (p), Độ phân biệt (D) và độ tin cậy KR-20 chỉ mang tính tham khảo định hướng.',
        },
        scoreDistribution: Array.from({ length: 10 }, (_, index) => ({
            label: `${index * 10}-${index * 10 + 9}`,
            count: index + 1,
        })),
        data: [{
            id: 1,
            content: 'Câu hỏi kiểm tra độ phân biệt',
            difficulty: 'easy',
            actualDifficulty: 'hard',
            difficultyMismatch: 'harder_than_designed',
            cloCodes: ['CLO1'],
            answered_count: 15,
            difficultyIndex: 0.4,
            discriminationIndex: 0.5,
            distractorAlertsCount: 1,
            distractors: [
                { optionId: 11, letter: 'A', text: 'Đáp án đúng', isCorrect: true, selectedCount: 6, selectRate: 40, upperRate: 75, lowerRate: 25, flags: [] },
                { optionId: 12, letter: 'B', text: 'Nhiễu chết', isCorrect: false, selectedCount: 0, selectRate: 0, upperRate: 0, lowerRate: 0, flags: ['non_functioning'] },
            ],
        }],
    })),
    streamExamRoomMonitor: vi.fn((_quizId, { onEvent }) => {
        onEvent('snapshot', { activeCount: 0, students: [] });
        return new Promise(() => {});
    }),
    getExamRoomMonitor: vi.fn(() => Promise.resolve({ activeCount: 0, students: [] })),
    executeProctorAttemptAction: vi.fn(() => Promise.resolve({ success: true })),
}));

test('Bảng chống gian lận gom hành vi thành badge gọn và bỏ dropdown trùng lặp', () => {
    const { container } = render(
        <SecurityReportSection
            report={{
                summary: {},
                attempts: [
                    {
                        attemptId: 1,
                        studentName: 'Học viên A',
                        studentEmail: 'student@example.com',
                        score: 80,
                        timeSpent: 300,
                        tabSwitchCount: 2,
                        copyCount: 0,
                        rightClickCount: 0,
                        fullscreenExits: 0,
                        presenceGapSeconds: 0,
                        currentPresenceGapSeconds: 0,
                        concurrentSessionCount: 0,
                        violationLevel: 'low',
                    },
                    {
                        attemptId: 2,
                        studentName: 'Học viên B',
                        studentEmail: 'studentb@example.com',
                        score: 90,
                        timeSpent: 240,
                        tabSwitchCount: 0,
                        copyCount: 0,
                        rightClickCount: 0,
                        fullscreenExits: 0,
                        presenceGapSeconds: 0,
                        currentPresenceGapSeconds: 0,
                        concurrentSessionCount: 0,
                        violationLevel: 'none',
                    },
                ],
            }}
            loading={false}
            filter="all"
            setFilter={() => {}}
            keyword=""
            setKeyword={() => {}}
            onOpenEvents={() => {}}
        />
    );

    expect(screen.getByText('8.00/10')).toBeInTheDocument();
    expect(screen.getByText('Rời tab: 2')).toHaveClass('teacher-security-signal-chip');
    expect(screen.getByText('Không phát hiện')).toBeInTheDocument();
    expect(container.querySelector('.teacher-violation-badge--low')).toHaveTextContent('Thấp');
    expect(container.querySelector('select')).toBeNull();
});

test('Phòng thi realtime có empty state rõ ràng và tín hiệu pulse', async () => {
    const { container } = render(<ExamRoomMonitor quizId="1" />);

    expect(await screen.findByText('Đang chờ sinh viên tham gia...')).toBeInTheDocument();
    expect(screen.getByText('Danh sách và tiến độ làm bài sẽ tự động xuất hiện tại đây.')).toBeInTheDocument();
    expect(container.querySelector('.teacher-live-pulse')).toBeInTheDocument();
    expect(container.querySelector('.teacher-live-empty-state__icon svg')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

test('Phân tích câu hỏi có KR-20, cảnh báo cỡ mẫu, đối chiếu độ khó, mở rộng phương án nhiễu và nút Sửa cho Phòng Khảo thí (Admin)', async () => {
    const { container } = render(<ItemAnalysisSection quizId="1" isAdminView />);

    expect(await screen.findByText('Câu hỏi kiểm tra độ phân biệt')).toBeInTheDocument();
    expect(screen.getByText('0.78')).toBeInTheDocument();
    expect(screen.getByText('CLO1')).toBeInTheDocument();
    expect(screen.getByText('Khó hơn thiết kế')).toBeInTheDocument();
    expect(screen.getByText('Cần chỉnh sửa')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sửa/i })).toBeInTheDocument();
    expect(screen.getByText(/Cỡ mẫu nhỏ \(15 SV < 30\)/)).toBeInTheDocument();
    expect(screen.queryByText('Phân bố điểm (Hệ 10)')).not.toBeInTheDocument();
    expect(container.querySelector('.teacher-score-distribution__chart')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Giải thích chỉ số độ phân biệt' })).toBeInTheDocument();
    const tooltips = screen.getAllByRole('tooltip');
    expect(tooltips.some((el) => el.textContent.includes('p càng cao = câu càng dễ'))).toBe(true);
    expect(tooltips.some((el) => el.textContent.includes('Từ 0,40 thường được xem là tốt'))).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Xem 2 phương án/i }));
    expect(screen.getByText('Phân tích phương án nhiễu')).toBeInTheDocument();
    expect(screen.getByText('Nhiễu chết (<5%)')).toBeInTheDocument();
});

test('Giảng viên phụ trách xem Tổng hợp chất lượng đề thi và ẩn nguyên văn câu hỏi khi contentHidden=true', async () => {
    const reportsApi = await import('@/features/teacher/reports/api/reportsApi');
    reportsApi.getQuizItemAnalysis.mockResolvedValueOnce({
        contentHidden: true,
        canEditQuestions: false,
        attemptsCount: 15,
        cohortSize: 4,
        examStats: { questionCount: 1, kr20: 0.78, kr20Label: 'Tốt', kr20Tone: 'good' },
        sampleInfo: { status: 'small', hideDiscrimination: false, warning: null },
        data: [{
            id: 1,
            content: null,
            difficulty: 'easy',
            actualDifficulty: 'hard',
            difficultyMismatch: 'harder_than_designed',
            cloCodes: ['CLO1'],
            answered_count: 15,
            difficultyIndex: 0.3,
            discriminationIndex: 0.1,
            distractorAlertsCount: 1,
            distractors: [],
        }],
    });

    render(<ItemAnalysisSection quizId="2" isAdminView={false} />);

    expect(await screen.findByText('Tổng hợp chất lượng đề thi (1 câu)')).toBeInTheDocument();
    expect(screen.getByText(/1\/1 câu cần Phòng Khảo thí rà soát/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa/i })).not.toBeInTheDocument();
});

test('Phòng thi trực tiếp thay cột Rời tab bằng cột Giám sát gọn gàng (Không có khi sạch, icon nhật ký khi có hành vi) và phân trang 10 SV/trang', async () => {
    const reportsApi = await import('@/features/teacher/reports/api/reportsApi');
    const onOpenSecurityEvents = vi.fn();
    reportsApi.streamExamRoomMonitor.mockImplementationOnce((_quizId, { onEvent }) => {
        onEvent('snapshot', {
            activeCount: 2,
            submittedCount: 0,
            students: [
                {
                    attemptId: 501,
                    studentId: 88,
                    studentName: 'Lê Hoàng Nam',
                    studentCode: '22520088',
                    studentEmail: 'nam@example.com',
                    status: 'in_progress',
                    answeredCount: 6,
                    totalQuestions: 10,
                    progress: 60,
                    durationMinutes: 30,
                    remainingSeconds: 900,
                    maxTabSwitches: 5,
                    tabSwitchCount: 3,
                    fullscreenExits: 1,
                    copyCount: 0,
                    presenceGapSeconds: 0,
                    currentPresenceGapSeconds: 0,
                    concurrentSessionCount: 0,
                    violationLevel: 'medium',
                    heartbeatGapSeconds: 5,
                },
                {
                    attemptId: 502,
                    studentId: 89,
                    studentName: 'Trần Minh Thư',
                    studentCode: '22520089',
                    studentEmail: 'thu@example.com',
                    status: 'in_progress',
                    answeredCount: 8,
                    totalQuestions: 10,
                    progress: 80,
                    durationMinutes: 30,
                    remainingSeconds: 800,
                    maxTabSwitches: 5,
                    tabSwitchCount: 0,
                    fullscreenExits: 0,
                    copyCount: 0,
                    presenceGapSeconds: 0,
                    currentPresenceGapSeconds: 0,
                    concurrentSessionCount: 0,
                    violationLevel: 'none',
                    heartbeatGapSeconds: 4,
                },
            ],
        });
        return new Promise(() => {});
    });

    render(<ExamRoomMonitor quizId="99" onOpenSecurityEvents={onOpenSecurityEvents} />);

    expect(await screen.findByText('Lê Hoàng Nam')).toBeInTheDocument();
    expect(screen.getByText('Trần Minh Thư')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Rời tab' })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Giám sát' })).toBeInTheDocument();
    expect(screen.getByLabelText('Số sinh viên mỗi trang')).toHaveValue('10');

    // Sinh viên không có hành vi chỉ hiển thị 'Không có' và không hiện nút nhật ký
    expect(screen.getByText('Không có')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xem nhật ký hành vi của Trần Minh Thư' })).not.toBeInTheDocument();

    // Sinh viên có hành vi hiển thị badge mức độ + icon nhật ký gọn gàng (không nhồi text rườm rà)
    expect(screen.queryByText('Rời tab: 3/5')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xem nhật ký hành vi của Lê Hoàng Nam' }));
    expect(onOpenSecurityEvents).toHaveBeenCalledTimes(1);
    expect(onOpenSecurityEvents.mock.calls[0][0].attemptId).toBe(501);
});
