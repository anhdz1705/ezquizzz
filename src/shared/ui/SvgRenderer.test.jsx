import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SvgRenderer from './SvgRenderer';
import { sanitizeClientSvg } from '@/shared/lib/mathParser';

describe('SvgRenderer', () => {
    const validSvg = '<svg viewBox="0 0 200 100"><circle cx="50" cy="50" r="40" fill="blue" /></svg>';

    it('render thành công thẻ SVG hợp lệ', () => {
        const { container } = render(<SvgRenderer svg={validSvg} caption="Hình tròn xanh" />);
        expect(container.querySelector('svg')).toBeTruthy();
        expect(container.querySelector('circle')).toBeTruthy();
        expect(screen.getByText('Hình tròn xanh')).toBeTruthy();
    });

    it('trả về null nếu không có chuỗi SVG hợp lệ', () => {
        const { container } = render(<SvgRenderer svg="" />);
        expect(container.firstChild).toBeNull();

        const { container: nullContainer } = render(<SvgRenderer svg="đoạn văn bản thông thường không có thẻ svg" />);
        expect(nullContainer.firstChild).toBeNull();
    });

    it('sanitizeClientSvg loại bỏ triệt để mã độc XSS và event handlers', () => {
        const malicious = `<svg viewBox="0 0 100 100" onload="alert('hack')" onclick="doEvil()">
            <script>window.pwned = true;</script>
            <foreignObject><iframe src="evil.html"></iframe></foreignObject>
            <rect width="50" height="50" fill="red" onerror="malicious()" />
            <a href="javascript:void(0)">Link</a>
        </svg>`;

        const clean = sanitizeClientSvg(malicious);
        expect(clean).toContain('<rect');
        expect(clean).not.toContain('<script');
        expect(clean).not.toContain('foreignObject');
        expect(clean).not.toContain('iframe');
        expect(clean).not.toContain('onload=');
        expect(clean).not.toContain('onclick=');
        expect(clean).not.toContain('onerror=');
        expect(clean).not.toContain('javascript:');
    });

    it('bóc tách được mã SVG nằm trong markdown code block', () => {
        const markdownCode = '```svg\n<svg viewBox="0 0 100 100"><rect width="10" height="10" /></svg>\n```';
        const clean = sanitizeClientSvg(markdownCode);
        expect(clean).toContain('<svg');
        expect(clean).toContain('<rect');
        expect(clean).not.toContain('```');
    });

    it('hỗ trợ mở modal phóng to sơ đồ khi click nút zoom', () => {
        render(<SvgRenderer svg={validSvg} caption="Sơ đồ chi tiết" />);
        const zoomBtn = screen.getByTitle('Phóng to sơ đồ');
        fireEvent.click(zoomBtn);

        expect(screen.getByRole('dialog')).toBeTruthy();
        const closeBtn = screen.getByLabelText('Đóng phóng to');
        fireEvent.click(closeBtn);
        expect(screen.queryByRole('dialog')).toBeNull();
    });
});
