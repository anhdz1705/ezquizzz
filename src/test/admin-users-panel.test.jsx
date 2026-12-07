import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import UsersPanel from '@/features/admin/users/ui/UsersPanel';
import { mockApi } from './testUtils';

test('bảng người dùng đặt hành động khóa trong menu ba chấm', async () => {
    const onChanged = vi.fn();
    const fetchMock = mockApi([
        {
            url: '/api/admin/users/7/status',
            method: 'PATCH',
            body: { message: 'Đã khóa tài khoản.' },
        },
        {
            url: '/api/admin/users',
            method: 'GET',
            body: {
                data: [{
                    id: 7,
                    name: 'Nguyễn Văn A',
                    email: 'teacher@example.com',
                    role: 'teacher',
                    status: 'active',
                    quiz_count: 12,
                    attempt_count: 0,
                    last_login_at: '2026-08-14T07:00:00.000Z',
                }],
                summary: { all: 1, student: 0, teacher: 1, locked: 0 },
                pagination: { page: 1, totalPages: 1, total: 1 },
            },
        },
    ]);

    const { container } = render(<UsersPanel onChanged={onChanged} />);
    expect(await screen.findByText('Nguyễn Văn A')).toBeInTheDocument();
    expect(screen.getByText('Tìm kiếm')).toBeInTheDocument();
    expect(screen.getAllByText('Vai trò')).toHaveLength(2);
    expect(screen.getAllByText('Trạng thái')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Làm mới|Cập nhật số liệu/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Khóa tài khoản/i })).not.toBeInTheDocument();
    expect(container.querySelector('.admin-users-table__numeric')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mở thao tác cho Nguyễn Văn A' }));
    const floatingMenu = screen.getByRole('menu');
    expect(floatingMenu).toHaveClass('admin-user-actions__menu--floating');
    expect(container.querySelector('.admin-users-table-wrap')).not.toHaveClass('has-open-menu');
    fireEvent.click(screen.getByRole('menuitem', { name: /Khóa tài khoản/i }));

    await waitFor(() => {
        const patchCall = fetchMock.mock.calls.find(([url, options = {}]) => (
            String(url).includes('/api/admin/users/7/status') && options.method === 'PATCH'
        ));
        expect(JSON.parse(patchCall[1].body)).toEqual({ status: 'locked' });
    });
    expect(onChanged).toHaveBeenCalledOnce();
});

test('nhánh Giảng viên hiển thị Hồ sơ phân công, đóng góp học liệu, nút Thêm Giảng viên và Nạp giảng viên từ Excel', async () => {
    mockApi([
        {
            url: '/api/admin/users',
            method: 'GET',
            body: {
                data: [{
                    id: 12,
                    name: 'TS. Trần Minh Quân',
                    email: 'quan.tm@dau.edu.vn',
                    role: 'teacher',
                    status: 'active',
                    department: 'Khoa Công nghệ Thông tin',
                    assigned_courses_count: 2,
                    classes_count: 3,
                    question_count: 18,
                    quiz_count: 4,
                    assigned_roles: ['author', 'reviewer', 'instructor'],
                    course_assignments_detail: [{
                        course_id: 1,
                        course_code: 'DBS201',
                        course_name: 'Hệ cơ sở dữ liệu',
                        credits: 3,
                        semester_name: 'Học kỳ 1 (2026-2027)',
                        roles: ['author', 'reviewer', 'instructor'],
                    }],
                    last_login_at: '2026-10-01T08:00:00.000Z',
                }],
                summary: { all: 20, student: 15, teacher: 5, locked: 0 },
                roleSummary: { teacherTotal: 5, teacherActive: 5, teacherAssigned: 4, teacherLocked: 0 },
                pagination: { page: 1, totalPages: 1, total: 1 },
            },
        },
    ]);

    render(<UsersPanel userType="teacher" onChanged={vi.fn()} />);
    expect(await screen.findByText('TS. Trần Minh Quân')).toBeInTheDocument();
    expect(screen.getByText('Đã kích hoạt')).toBeInTheDocument();
    expect(screen.getByText('18 câu hỏi')).toBeInTheDocument();
    expect(screen.getByText('4 đề thi')).toBeInTheDocument();

    const portfolioBtn = screen.getByRole('button', { name: /2 học phần · 3 lớp/i });
    expect(portfolioBtn).toBeInTheDocument();
    fireEvent.click(portfolioBtn);
    expect(screen.getByRole('dialog', { name: /Hồ sơ phân công giảng viên TS\. Trần Minh Quân/i })).toBeInTheDocument();
    expect(screen.getByText(/Khoa Công nghệ Thông tin/i)).toBeInTheDocument();
    expect(screen.getByText('Biên soạn NH')).toBeInTheDocument();
    expect(screen.getByText('Phản biện')).toBeInTheDocument();
    expect(screen.getByText('Giảng dạy')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));

    expect(screen.getByRole('button', { name: /Thêm Giảng viên/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nạp sinh viên từ Excel/i })).not.toBeInTheDocument();

    const importBtn = screen.getByRole('button', { name: /Nạp giảng viên từ Excel/i });
    expect(importBtn).toBeInTheDocument();
    fireEvent.click(importBtn);
    expect(screen.getByRole('heading', { name: 'Nạp danh sách Giảng viên từ Excel' })).toBeInTheDocument();
});

test('nhánh Sinh viên hiển thị thanh chip Lớp sinh hoạt, MSSV và trạng thái kích hoạt tài khoản', async () => {
    mockApi([
        {
            url: '/api/admin/users',
            method: 'GET',
            body: {
                data: [{
                    id: 21,
                    name: 'Lê Ngọc Ánh',
                    email: 'anh_2251220067@dau.edu.vn',
                    role: 'student',
                    status: 'active',
                    student_code: '2251220067',
                    cohort_class: '22CT1',
                    must_change_password: true,
                    enrollment_count: 3,
                    attempt_count: 5,
                    last_login_at: null,
                }],
                summary: { all: 20, student: 15, teacher: 5, locked: 0 },
                roleSummary: { studentTotal: 15, studentActive: 15, studentActivated: 10, studentPendingActivation: 5, studentLocked: 0 },
                cohorts: [{ code: '22CT1', count: 10 }, { code: '22DTH1', count: 5 }],
                pagination: { page: 1, totalPages: 1, total: 1 },
            },
        },
    ]);

    render(<UsersPanel userType="student" onChanged={vi.fn()} />);
    expect(await screen.findByText('Lê Ngọc Ánh')).toBeInTheDocument();
    expect(screen.getByText('2251220067')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Lọc nhanh theo lớp sinh hoạt' })).toBeInTheDocument();
    expect(screen.getByText('3 lớp HP')).toBeInTheDocument();
    expect(screen.getByText('Tự động đồng bộ từ Lớp học phần')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nạp sinh viên từ Excel/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Thêm Sinh viên/i })).not.toBeInTheDocument();
});
