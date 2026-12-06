import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RubricCriteriaEditor from '@/features/teacher/course-outcomes/ui/RubricCriteriaEditor';
import ComponentsTab from '@/features/teacher/course-outcomes/ui/ComponentsTab';
import { StudentPreview } from '@/features/teacher/quiz-builder/ui/TeacherQuizWizard';
import SecurityEventsModal from '@/features/teacher/reports/ui/SecurityEventsModal';
import SecurityReportSection from '@/features/teacher/reports/ui/SecurityReportSection';
import StudentCloAttainmentCard from '@/features/student/quiz-result/ui/StudentCloAttainmentCard';
import MyQuizRow from '@/features/student/my-quizzes/ui/MyQuizRow';

describe('Multi-Criteria Rubric & Class-Scoped Exam Ban UI', () => {
    it('RubricCriteriaEditor: Admin mode bỏ nút Tự sinh theo CLO, thêm tiêu chí thủ công và Teacher readOnly mode khóa toàn bộ input', () => {
        const clos = [
            { id: 1, code: 'CLO1', description: 'Mô hình dữ liệu quan hệ' },
            { id: 2, code: 'CLO2', description: 'Truy vấn SQL nâng cao' },
        ];
        const onChange = vi.fn();

        const { rerender, container } = render(
            <RubricCriteriaEditor
                criteria={[]}
                clos={clos}
                onChange={onChange}
                readOnly={false}
            />
        );

        expect(screen.queryByRole('button', { name: /Tự sinh theo CLO/i })).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Thêm tiêu chí/i }));
        expect(onChange).toHaveBeenCalledTimes(1);
        const added = onChange.mock.calls[0][0];
        expect(added).toHaveLength(1);
        expect(added[0].code).toBe('TC1');
        expect(added[0].weight).toBe(100);

        const sampleCriteria = [
            { id: 'c1', code: 'TC1', title: 'CLO1: Mô hình dữ liệu quan hệ', clo_id: 1, clo_code: 'CLO1', weight: 40 },
            { id: 'c2', code: 'TC2', title: 'CLO2: Truy vấn SQL nâng cao', clo_id: 2, clo_code: 'CLO2', weight: 60 },
        ];

        // Teacher read-only locked preview
        rerender(
            <RubricCriteriaEditor
                criteria={sampleCriteria}
                componentName="Thi giữa kỳ"
                readOnly
            />
        );

        expect(screen.getByText(/Khóa theo đề cương Học phần/i)).toBeInTheDocument();
        expect(screen.getByText('TC1')).toBeInTheDocument();
        expect(screen.getByText('TC2')).toBeInTheDocument();
        expect(container.querySelectorAll('input, textarea, select')).toHaveLength(0);
    });

    it('StudentCloAttainmentCard hiển thị bảng đánh giá Rubric nhiều tiêu chí và mức tổng hợp', () => {
        render(
            <MemoryRouter>
                <StudentCloAttainmentCard
                    cloAttainment={{
                        courseCode: 'DBS201',
                        courseName: 'Hệ cơ sở dữ liệu',
                        threshold: 50,
                        canShowClassComparison: true,
                        clos: [
                            { cloId: 1, code: 'CLO1', description: 'Mô hình quan hệ', percent: 100, correctQuestions: 2, totalQuestions: 2 },
                            { cloId: 2, code: 'CLO2', description: 'Truy vấn SQL', percent: 40, correctQuestions: 2, totalQuestions: 5 },
                        ],
                        rubricCriteriaEvaluation: {
                            weightedPercent: 64,
                            overallLevel: { level: 2, label: 'Mức 2 - Đạt yêu cầu', tone: 'warning' },
                            criteria: [
                                {
                                    id: 'crit_1',
                                    code: 'TC1',
                                    title: 'Hiểu mô hình quan hệ',
                                    cloCode: 'CLO1',
                                    weight: 40,
                                    scorePercent: 100,
                                    achievedLevel: { level: 4, label: 'Mức 4 - Giỏi / Xuất sắc', tone: 'success', description: 'Làm chủ toàn diện.' },
                                },
                                {
                                    id: 'crit_2',
                                    code: 'TC2',
                                    title: 'Viết truy vấn SQL',
                                    cloCode: 'CLO2',
                                    weight: 60,
                                    scorePercent: 40,
                                    achievedLevel: { level: 1, label: 'Mức 1 - Chưa đạt', tone: 'danger', description: 'Cần ôn lại JOIN.' },
                                },
                            ],
                        },
                    }}
                />
            </MemoryRouter>
        );

        expect(screen.getByText(/Đánh giá Rubric theo từng Tiêu chí/i)).toBeInTheDocument();
        expect(screen.getByText(/Tổng hợp Rubric: Mức 2 - Đạt yêu cầu \(64%\)/i)).toBeInTheDocument();
        expect(screen.getByText('TC1')).toBeInTheDocument();
        expect(screen.getByText('TC2')).toBeInTheDocument();
        expect(screen.getByText('Mức 4 - Giỏi / Xuất sắc')).toBeInTheDocument();
        expect(screen.getByText('Mức 1 - Chưa đạt')).toBeInTheDocument();
    });

    it('MyQuizRow khóa nút vào thi và hiển thị cảnh báo khi sinh viên bị cấm thi tại lớp này', () => {
        const onStart = vi.fn();
        render(
            <MyQuizRow
                quiz={{
                    id: 101,
                    title: 'Thi cuối kỳ Lập trình Web',
                    classCode: 'WEB_01',
                    duration: 60,
                    questionCount: 40,
                    attemptsCount: 0,
                    isBanned: true,
                    enrollmentStatus: 'banned',
                    banReason: 'Vắng quá 20% số buổi',
                }}
                onStart={onStart}
                onReview={vi.fn()}
            />
        );

        expect(screen.getAllByText(/Bị cấm thi/i).length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText(/Vắng quá 20% số buổi/i)).toBeInTheDocument();
        const bannedBtn = screen.getByRole('button', { name: /Bị cấm thi/i });
        expect(bannedBtn).toBeDisabled();
        fireEvent.click(bannedBtn);
        expect(onStart).not.toHaveBeenCalled();
    });

    it('Bước 4 (StudentPreview): cho phép chọn đồng thời nhiều đáp án ở câu multiple_choice và gõ văn bản ở câu fill_blank', () => {
        render(
            <StudentPreview
                form={{ title: 'Đề kiểm tra tương tác Bước 4', duration: 45 }}
                categories={[]}
                useBlueprint={false}
                selectedQuestions={[
                    {
                        id: 501,
                        question_type: 'multiple_choice',
                        content: 'Chọn các hệ quản trị CSDL quan hệ:',
                        options: [
                            { id: 11, option_text: 'PostgreSQL' },
                            { id: 12, option_text: 'MySQL' },
                            { id: 13, option_text: 'Redis' },
                        ],
                    },
                    {
                        id: 502,
                        question_type: 'fill_blank',
                        content: 'Từ khóa lọc nhóm trong SQL sau GROUP BY là gì?',
                        options: [],
                    },
                ]}
            />
        );

        const optPg = screen.getByRole('button', { name: /PostgreSQL/i });
        const optMysql = screen.getByRole('button', { name: /MySQL/i });
        fireEvent.click(optPg);
        fireEvent.click(optMysql);

        // Cả 2 đáp án đều được chọn cùng lúc giống sinh viên thi thật
        expect(optPg).toHaveAttribute('aria-pressed', 'true');
        expect(optMysql).toHaveAttribute('aria-pressed', 'true');

        // Bấm lại 1 đáp án sẽ bỏ chọn đáp án đó
        fireEvent.click(optPg);
        expect(optPg).toHaveAttribute('aria-pressed', 'false');
        expect(optMysql).toHaveAttribute('aria-pressed', 'true');

        // Nhập đáp án vào ô điền khuyết
        const fillInput = screen.getByPlaceholderText('Nhập đáp án...');
        fireEvent.change(fillInput, { target: { value: 'HAVING' } });
        expect(fillInput).toHaveValue('HAVING');
        expect(screen.getByText(/Đã làm thử: 2\/2 câu/i)).toBeInTheDocument();
    });

    it('ComponentsTab ở cổng Giảng viên (canManageSyllabus=false) mặc định ẩn bảng Rubric và mở chi tiết khi bấm Xem Rubric', () => {
        render(
            <ComponentsTab
                course={{ id: 1, can_manage_syllabus: false }}
                clos={[{ id: 1, code: 'CLO1', description: 'Thiết kế CSDL', is_active: true }]}
                canManageSyllabus={false}
                onRefresh={vi.fn()}
                components={[
                    {
                        id: 10,
                        name: 'Thi giữa kỳ',
                        group_type: 'midterm',
                        weight: 40,
                        allocations: [{ clo_id: 1, clo_code: 'CLO1', percent: 100 }],
                        effective_rubric_criteria: [
                            {
                                id: 'crit_clo_1',
                                code: 'TC1',
                                title: 'CLO1: Thiết kế CSDL',
                                clo_id: 1,
                                clo_code: 'CLO1',
                                weight: 100,
                                levels: [
                                    { level: 1, label: 'Mức 1', min_percent: 0, max_percent: 49.99, tone: 'danger', description: 'Chưa xác định được khóa chính.' },
                                    { level: 2, label: 'Mức 2', min_percent: 50, max_percent: 69.99, tone: 'warning', description: 'Xác định được thực thể cơ bản.' },
                                    { level: 3, label: 'Mức 3', min_percent: 70, max_percent: 84.99, tone: 'info', description: 'Chuẩn hóa đạt 3NF.' },
                                    { level: 4, label: 'Mức 4', min_percent: 85, max_percent: 100, tone: 'success', description: 'Tối ưu toàn diện lược đồ.' },
                                ],
                            },
                        ],
                    },
                ]}
            />
        );

        // Mặc định thu gọn bảng chi tiết Rubric giống bên Admin
        expect(screen.queryByText('Chuẩn hóa đạt 3NF.')).not.toBeInTheDocument();
        expect(screen.queryByText('Tối ưu toàn diện lược đồ.')).not.toBeInTheDocument();

        // Khi Giảng viên bấm "Xem Rubric: 1 tiêu chí" thì mở ra đầy đủ chi tiết 4 mức
        fireEvent.click(screen.getByRole('button', { name: /Xem Rubric: 1 tiêu chí/i }));
        expect(screen.getByText('CLO1: Thiết kế CSDL')).toBeInTheDocument();
        expect(screen.getByText('Chuẩn hóa đạt 3NF.')).toBeInTheDocument();
        expect(screen.getByText('Tối ưu toàn diện lược đồ.')).toBeInTheDocument();

        // Có thể thu gọn lại tùy ý
        fireEvent.click(screen.getByRole('button', { name: /Thu gọn Rubric/i }));
        expect(screen.queryByText('Chuẩn hóa đạt 3NF.')).not.toBeInTheDocument();
    });

    it('Chống gian lận: loại bỏ các sự kiện cơ bản (copy, paste, right_click, window_blur, blocked_shortcut) khỏi bảng tín hiệu và dòng thời gian', () => {
        render(
            <SecurityReportSection
                report={{
                    summary: { totalAttempts: 1, attemptsWithViolations: 1 },
                    attempts: [
                        {
                            attemptId: 77,
                            studentName: 'Trần Văn B',
                            studentEmail: 'b@sv.edu.vn',
                            score: 75,
                            timeSpent: 600,
                            tabSwitchCount: 2,
                            copyCount: 3,
                            rightClickCount: 15,
                            fullscreenExits: 1,
                            presenceGapSeconds: 10,
                            concurrentSessionCount: 0,
                            violationLevel: 'medium',
                        },
                    ],
                }}
                loading={false}
                filter="all"
                setFilter={vi.fn()}
                keyword=""
                setKeyword={vi.fn()}
                onOpenEvents={vi.fn()}
            />
        );

        expect(screen.getByText('Rời tab: 2')).toBeInTheDocument();
        expect(screen.getByText('Thoát toàn màn hình: 1')).toBeInTheDocument();
        expect(screen.queryByText(/Sao chép/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/Chuột phải:\s*\d+/i)).not.toBeInTheDocument();

        render(
            <SecurityEventsModal
                loading={false}
                onClose={vi.fn()}
                detail={{
                    attempt: {
                        attemptId: 77,
                        studentName: 'Trần Văn B',
                        score: 75,
                        timeSpent: 600,
                        violationLevel: 'medium',
                        securitySummary: { tabSwitchCount: 1, copyCount: 3, rightClickCount: 9 },
                    },
                    events: [
                        { id: 1, eventType: 'right_click', eventTime: '2026-12-04T08:00:00Z', metadata: {} },
                        { id: 2, eventType: 'window_blur', eventTime: '2026-12-04T08:01:00Z', metadata: {} },
                        { id: 3, eventType: 'blocked_shortcut', eventTime: '2026-12-04T08:02:00Z', metadata: {} },
                        { id: 4, eventType: 'copy', eventTime: '2026-12-04T08:02:30Z', metadata: {} },
                        { id: 5, eventType: 'paste', eventTime: '2026-12-04T08:02:45Z', metadata: {} },
                        { id: 6, eventType: 'tab_switch', eventTime: '2026-12-04T08:03:00Z', metadata: { counted: true } },
                    ],
                }}
            />
        );

        expect(screen.getByText('1 sự kiện')).toBeInTheDocument();
        expect(screen.getByText('Rời tab trình duyệt')).toBeInTheDocument();
        expect(screen.queryByText(/Sao chép/i)).not.toBeInTheDocument();
        expect(screen.queryByText('Nhấp chuột phải')).not.toBeInTheDocument();
        expect(screen.queryByText('Rời khỏi cửa sổ làm bài')).not.toBeInTheDocument();
    });
});
