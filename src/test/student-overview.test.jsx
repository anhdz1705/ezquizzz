import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import OverviewPanel from '@/features/student/dashboard-overview/ui/OverviewPanel';
import { mockApi } from './testUtils';

test('Student Overview hiển thị định danh học vụ, điểm hệ 10 và danh sách bài lớp cần hoàn thành', () => {
    mockApi([{ url: '/api/student-dashboard/exam-timeline', body: { success: true, data: [] } }]);
    const onJoin = vi.fn((event) => event.preventDefault());
    const onNavigate = vi.fn();

    render(
        <MemoryRouter>
            <OverviewPanel
                user={{ name: 'Sinh viên Demo', studentCode: '22520001', cohortClass: 'KTPM2022' }}
                summary={{ enrolledClassesCount: 3, dueSmartReviewCount: 5 }}
                joinCode="ABC123"
                setJoinCode={vi.fn()}
                onJoin={onJoin}
                joining={false}
                myQuizzes={Array.from({ length: 6 }, (_, index) => ({
                    id: index + 1,
                    title: `Đề kiểm tra ${index + 1}`,
                    courseCode: 'IT001',
                    classCode: 'IT001.O11',
                    examType: index % 2 === 0 ? 'quiz' : 'practice',
                    participantStatus: 'joined',
                    questions: 15,
                    duration: 30,
                }))}
                history={{ data: [], stats: { totalAttempts: 4, averageScore: 82, pendingFeedbackAttempts: 0 } }}
                onNavigate={onNavigate}
                onStartQuiz={vi.fn()}
            />
        </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Sinh viên Demo/ })).toBeInTheDocument();
    expect(screen.getByText('MSSV: 22520001')).toBeInTheDocument();
    expect(screen.getByText('KTPM2022')).toBeInTheDocument();
    expect(screen.getByText('Điểm TB (Hệ 10)')).toBeInTheDocument();
    expect(screen.getByText('8.2')).toBeInTheDocument();
    expect(screen.getByText('/10')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Điểm TB (Hệ 10): 82 trên 100' })).toHaveAttribute('aria-valuenow', '82');
    expect(screen.getByText('Đề kiểm tra 5')).toBeInTheDocument();
    expect(screen.queryByText('Đề kiểm tra 6')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tham gia' }));
    expect(onJoin).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }));
    expect(onNavigate).toHaveBeenCalledWith('quizzes');

    fireEvent.click(screen.getByRole('button', { name: 'Xem bảng điểm & CLO' }));
    expect(onNavigate).toHaveBeenCalledWith('gradebook');

    fireEvent.click(screen.getByRole('button', { name: 'Ôn tập khắc phục ngay' }));
    expect(onNavigate).toHaveBeenLastCalledWith('smart-review');
});
