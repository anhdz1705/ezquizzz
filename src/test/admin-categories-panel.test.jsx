import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import CategoriesPanel from '@/features/admin/categories/ui/CategoriesPanel';
import { mockApi } from './testUtils';

test('danh mục dùng danh sách liền mạch và ẩn hành động phụ trong menu', async () => {
    mockApi([
        {
            url: '/api/admin/categories',
            method: 'GET',
            body: {
                data: [{
                    id: 5,
                    name: 'Công nghệ',
                    slug: 'cong-nghe',
                    description: 'Câu hỏi công nghệ',
                    color: '#2563eb',
                    icon: 'CN',
                    is_active: true,
                    quiz_count: 3,
                    question_count: 24,
                    attempt_count: 18,
                }],
            },
        },
    ]);

    const { container } = render(<CategoriesPanel onChanged={vi.fn()} />);
    expect(await screen.findByText('Công nghệ')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Danh mục' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thêm danh mục' })).toBeInTheDocument();
    expect(container.querySelector('.admin-category-grid')).toBeInTheDocument();
    expect(container.querySelector('.admin-toolbar')).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Ẩn danh mục/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mở thao tác cho danh mục Công nghệ' }));
    expect(screen.getByRole('menuitem', { name: /Ẩn danh mục/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Xóa danh mục/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sửa danh mục Công nghệ' }));
    expect(screen.getByRole('heading', { name: 'Sửa danh mục' })).toBeInTheDocument();
});
