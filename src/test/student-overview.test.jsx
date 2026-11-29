import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import OverviewPanel from '@/features/student/dashboard-overview/ui/OverviewPanel';
import { mockApi } from './testUtils';

test('Student Overview hiển thị định danh học vụ, 3 chỉ số hành động và danh sách nhắc nhở bài thi cần hoàn thành', () => {
    mockApi([{ url: '/api/student-dashboard/exam-timeline', body: { success: true, data: [] } }]);
    const onNavigate = vi.fn();

    render(
        <MemoryRouter>
            <OverviewPanel
                user={{ name: 'Sinh viên Demo', studentCode: '22520001', cohortClass: 'KTPM2022' }}
                summary={{ enrolledClassesCount: 3 }}
                myQuizzes={Array.from({ length: 6 }, (_, index) => ({
                    id: index + 1,
                    title: `Đề kiểm tra ${index + 1}`,
                    courseCode: 'IT001',
                    classCode: 'IT001.O11',
                    examType: index % 2 === 0 ? 'quiz' : 'practice',
                    participantStatus: index === 5 ? 'submitted' : 'joined',
                    questions: 15,
                    duration: 30,
                }))}
                onNavigate={onNavigate}
                onStartQuiz={vi.fn()}
            />
        </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Sinh viên Demo/ })).toBeInTheDocument();
    expect(screen.getByText('MSSV: 22520001')).toBeInTheDocument();
    expect(screen.getByText('KTPM2022')).toBeInTheDocument();
    expect(screen.getByText('Bài thi cần làm')).toBeInTheDocument();
    expect(screen.getByText('Đang làm dở')).toBeInTheDocument();
    expect(screen.getByText('Lớp học phần')).toBeInTheDocument();
    expect(screen.getByText('Đề kiểm tra 5')).toBeInTheDocument();
    expect(screen.queryByText('Đề kiểm tra 6')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mã bài kiểm tra')).not.toBeInTheDocument();
    expect(screen.queryByText('Điểm TB (Hệ 10)')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }));
    expect(onNavigate).toHaveBeenCalledWith('quizzes');

    fireEvent.click(screen.getByRole('button', { name: 'Xem bảng điểm & CLO' }));
    expect(onNavigate).toHaveBeenCalledWith('gradebook');
});
