import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import ImportStudentsModal from '@/features/admin/users/ui/ImportStudentsModal';
import * as usersApi from '@/features/admin/users/api/usersApi';

test('ImportStudentsModal cho phép tải file mẫu và hiển thị thông tin upload', async () => {
    const downloadSpy = vi.spyOn(usersApi, 'downloadStudentTemplateExcel').mockResolvedValue(true);
    const onClose = vi.fn();

    render(<ImportStudentsModal isOpen={true} onClose={onClose} />);

    expect(screen.getByText('Nạp danh sách sinh viên từ Excel')).toBeInTheDocument();
    expect(screen.getByText('Tải file mẫu Excel')).toBeInTheDocument();

    const downloadBtn = screen.getByRole('button', { name: /Tải file mẫu Excel/i });
    fireEvent.click(downloadBtn);

    await waitFor(() => {
        expect(downloadSpy).toHaveBeenCalledOnce();
    });
});

test('ImportStudentsModal đóng modal đúng cách', () => {
    const onClose = vi.fn();
    render(<ImportStudentsModal isOpen={true} onClose={onClose} />);

    const closeBtn = screen.getByRole('button', { name: 'Đóng' });
    fireEvent.click(closeBtn);

    expect(onClose).toHaveBeenCalledOnce();
});
