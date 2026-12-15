import { test, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import MathRenderer from './MathRenderer';
import { parseMathContent } from '@/shared/lib/mathParser';

test('parseMathContent handles plain text without math', () => {
    const text = 'Thủ đô của Việt Nam là Hà Nội.';
    const segments = parseMathContent(text);
    expect(segments).toEqual([{ type: 'text', value: text }]);
});

test('parseMathContent handles null and non-string inputs safely', () => {
    expect(parseMathContent(null)).toEqual([]);
    expect(parseMathContent(undefined)).toEqual([]);
    expect(parseMathContent(123)).toEqual([]);
});

test('parseMathContent identifies inline math $...$ and display math $$...$$', () => {
    const text = 'Cho hàm số $f(x) = x^2$ với tích phân: $$\\int_{0}^{1} x dx = 1$$';
    const segments = parseMathContent(text);

    expect(segments.length).toBe(4);
    expect(segments[0]).toEqual({ type: 'text', value: 'Cho hàm số ' });
    expect(segments[1]).toEqual({
        type: 'math',
        formula: 'f(x) = x^2',
        displayMode: false,
        raw: '$f(x) = x^2$',
    });
    expect(segments[2]).toEqual({ type: 'text', value: ' với tích phân: ' });
    expect(segments[3]).toEqual({
        type: 'math',
        formula: '\\int_{0}^{1} x dx = 1',
        displayMode: true,
        raw: '$$\\int_{0}^{1} x dx = 1$$',
    });
});

test('parseMathContent identifies standard LaTeX bracket delimiters \\[...\\] and \\(...\\)', () => {
    const text = 'Biểu thức \\(E = mc^2\\) và khối \\[a^2 + b^2 = c^2\\]';
    const segments = parseMathContent(text);

    expect(segments).toHaveLength(4);
    expect(segments[1].formula).toBe('E = mc^2');
    expect(segments[1].displayMode).toBe(false);
    expect(segments[3].formula).toBe('a^2 + b^2 = c^2');
    expect(segments[3].displayMode).toBe(true);
});

test('parseMathContent does not mistakenly parse single currency symbols as math', () => {
    const text = 'Khóa học có giá $100 và $200 cho gói Pro.';
    const segments = parseMathContent(text);

    // Should remain purely as text because $100 has no matching $ and "$100 và $" has trailing whitespace before $
    expect(segments).toEqual([{ type: 'text', value: text }]);
});

test('MathRenderer renders KaTeX HTML for inline math', () => {
    const { container } = render(
        <MathRenderer content="Giải phương trình $x^2 - 4 = 0$" />
    );

    expect(container.querySelector('.katex')).toBeInTheDocument();
    expect(container.querySelector('.katex-inline-wrapper')).toBeInTheDocument();
    expect(screen.getByText('Giải phương trình')).toBeInTheDocument();
});

test('MathRenderer renders display math with display wrapper', () => {
    const { container } = render(
        <MathRenderer content="Tính tích phân: $$\int_{0}^{1} x^2 dx$$" />
    );

    expect(container.querySelector('.katex-display-wrapper')).toBeInTheDocument();
    expect(container.querySelector('.katex-display')).toBeInTheDocument();
});

test('MathRenderer renders plain text without KaTeX container overhead', () => {
    const { container } = render(
        <MathRenderer content="Đây là một câu hỏi lý thuyết thông thường." />
    );

    expect(container.querySelector('.katex')).not.toBeInTheDocument();
    expect(screen.getByText('Đây là một câu hỏi lý thuyết thông thường.')).toBeInTheDocument();
});

test('MathRenderer supports children prop and custom className and tag', () => {
    const { container } = render(
        <MathRenderer as="h2" className="my-math-title">
            Phương trình $a x + b = 0$
        </MathRenderer>
    );

    const h2 = container.querySelector('h2.my-math-title');
    expect(h2).toBeInTheDocument();
    expect(h2.querySelector('.katex')).toBeInTheDocument();
});

test('MathRenderer renders markdown image ![alt](url)', () => {
    const { container } = render(
        <MathRenderer content="Xem hình vẽ sau: ![Sơ đồ mạch điện](https://example.com/circuit.png) để trả lời." />
    );

    const img = container.querySelector('img');
    expect(img).toBeInTheDocument();
    expect(img.getAttribute('src')).toBe('https://example.com/circuit.png');
    expect(img.getAttribute('alt')).toBe('Sơ đồ mạch điện');
    expect(screen.getByText('Sơ đồ mạch điện')).toBeInTheDocument();
});

test('MathRenderer renders inline SVG diagrams inside content', () => {
    const content = 'Cho đồ thị sau: <svg viewBox="0 0 200 100"><circle cx="50" cy="50" r="30" fill="green" /></svg> Hỏi tọa độ tâm?';
    const { container } = render(<MathRenderer content={content} />);

    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(container.querySelector('circle')).toBeInTheDocument();
    expect(screen.getByText(/Hỏi tọa độ tâm/)).toBeInTheDocument();
});

test('MathRenderer renders attached svgDiagram prop', () => {
    const svgCode = '<svg viewBox="0 0 300 200"><rect width="100" height="100" fill="purple" /></svg>';
    const { container } = render(
        <MathRenderer
            content="Cho hình vẽ khối hộp chữ nhật."
            svgDiagram={svgCode}
            imageCaption="Khối hộp ABCD.A'B'C'D'"
        />
    );

    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(container.querySelector('rect')).toBeInTheDocument();
    expect(screen.getByText("Khối hộp ABCD.A'B'C'D'")).toBeInTheDocument();
});

test('MathRenderer renders fenced code blocks and inline code without misparsing math/underscores', () => {
    const content = 'Kết quả của `user_id = $1` trong đoạn code:\n```python\nfor i in range(3):\n    print(i)\n```';
    const { container } = render(<MathRenderer content={content} />);

    expect(container.querySelector('.math-inline-code')).toHaveTextContent('user_id = $1');
    expect(container.querySelector('.math-code-block__head')).toHaveTextContent('python');
    expect(container.querySelector('.math-code-block__pre code')).toHaveTextContent('print(i)');
    expect(container.querySelector('.katex')).not.toBeInTheDocument();
});

test('MathRenderer renders bold, italic, and bullet lists while preserving snake_case identifiers', () => {
    const content = 'Chọn **đáp án đúng** cho _biến_ `student_code` và user_name:\n- Ý thứ nhất\n- Ý thứ hai';
    const { container } = render(<MathRenderer content={content} />);

    expect(container.querySelector('strong')).toHaveTextContent('đáp án đúng');
    expect(container.querySelector('em')).toHaveTextContent('biến');
    expect(screen.getByText(/user_name/)).toBeInTheDocument();
    expect(container.querySelectorAll('.math-rich-list li')).toHaveLength(2);
});

test('MathRenderer renders compact chip in inline mode and clean fallback when image fails to load', () => {
    const { container: inlineContainer } = render(
        <MathRenderer content="Quan sát ![Sơ đồ ERD](/uploads/questions/q-1.png) sau:" inline />
    );
    expect(inlineContainer.querySelector('.math-inline-image-chip')).toBeInTheDocument();
    expect(inlineContainer.querySelector('.math-inline-image-chip__thumb')).toBeInTheDocument();

    const { container: fullContainer } = render(
        <MathRenderer content="Ảnh lỗi: ![Biểu đồ](https://invalid.local/broken.png)" />
    );
    const img = fullContainer.querySelector('img');
    expect(img).toBeInTheDocument();
    fireEvent.error(img);
    expect(fullContainer.querySelector('.math-media-broken')).toBeInTheDocument();
});

test('MathRenderer renders Markdown tables with KaTeX inside cells and compact chip in inline mode', () => {
    const content = [
        'Cho bảng dữ liệu sau:',
        '| Thuật toán | Độ phức tạp |',
        '| --- | :---: |',
        '| QuickSort | $O(n \\log n)$ |',
        '| BubbleSort | $O(n^2)$ |',
        'Thuật toán nào nhanh hơn?',
    ].join('\n');

    const { container } = render(<MathRenderer content={content} />);
    const table = container.querySelector('table.math-md-table');
    expect(table).toBeInTheDocument();
    expect(table.querySelectorAll('thead th')).toHaveLength(2);
    expect(table.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(table.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);

    const { container: inlineContainer } = render(<MathRenderer content={content} inline />);
    expect(inlineContainer.querySelector('.math-inline-table-chip')).toBeInTheDocument();
});

