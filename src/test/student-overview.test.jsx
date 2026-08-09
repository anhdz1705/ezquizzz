import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import OverviewPanel from '@/features/student/dashboard-overview/ui/OverviewPanel';

test('Student Overview ưu tiên tham gia bằng mã và các chỉ số học tập thật', () => {
    const onJoin = vi.fn((event) => event.preventDefault());
    const onNavigate = vi.fn();

    render(
        <OverviewPanel
            user={{ name: 'Học viên Demo' }}
            joinCode="ABC123"
            setJoinCode={vi.fn()}
            onJoin={onJoin}
            joining={false}
            myQuizzes={[]}
            practiceQuizzes={Array.from({ length: 6 }, (_, index) => ({
                id: index + 1,
                title: `Quiz ${index + 1}`,
                categoryName: 'Tổng hợp',
                questions: 10,
                difficulty: 'medium',
            }))}
            history={{ data: [], stats: { totalAttempts: 4, averageScore: 82, pendingFeedbackAttempts: 0 } }}
            onNavigate={onNavigate}
            onStartQuiz={vi.fn()}
        />,
    );

    expect(screen.getByRole('heading', { name: /Học viên Demo/ })).toBeInTheDocument();
    expect(screen.getByText('Chăm chỉ')).toHaveAttribute('title', 'Cấp độ dựa trên 4 lượt nộp');
    expect(screen.getByText('Điểm TB')).toBeInTheDocument();
    expect(screen.getByText('/100')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Điểm TB: 82 trên 100' })).toHaveAttribute('aria-valuenow', '82');
    expect(screen.getByRole('progressbar', { name: 'Mục tiêu hoạt động tuần: 0 trên 7 ngày' })).toBeInTheDocument();
    expect(screen.getByText('Quiz 5')).toBeInTheDocument();
    expect(screen.queryByText('Quiz 6')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tham gia' }));
    expect(onJoin).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole('button', { name: 'Xem thêm' }));
    expect(onNavigate).toHaveBeenCalledWith('practice');

    fireEvent.click(screen.getByRole('button', { name: 'Tìm quiz ôn tập' }));
    expect(onNavigate).toHaveBeenLastCalledWith('practice');
});
