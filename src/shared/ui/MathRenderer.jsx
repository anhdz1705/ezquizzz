import React, { useMemo } from 'react';
import 'katex/dist/katex.min.css';
import { parseMathContent, renderKaTeXHtml } from '@/shared/lib/mathParser';

/**
 * Component MathRenderer (KaTeX) dùng chung cho toàn bộ hệ thống.
 * Hỗ trợ render đồng thời văn bản thuần và công thức Toán/KHTN inline ($...$) hoặc block ($$...$$).
 *
 * @param {object} props
 * @param {string} [props.content] - Chuỗi nội dung cần render.
 * @param {React.ReactNode} [props.children] - Fallback nếu không truyền content.
 * @param {string} [props.className] - CSS class tùy biến.
 * @param {string} [props.as] - HTML tag bao bọc (mặc định 'span' hoặc 'div').
 * @param {boolean} [props.inline=false] - Buộc render dạng inline text.
 */
export default function MathRenderer({
    content,
    children,
    className = '',
    as: Component,
    inline = false,
    ...rest
}) {
    const rawText = content !== undefined ? content : children;

    const segments = useMemo(() => {
        if (typeof rawText !== 'string') return null;
        return parseMathContent(rawText);
    }, [rawText]);

    if (typeof rawText !== 'string') {
        if (Component) {
            return <Component className={className} {...rest}>{rawText}</Component>;
        }
        return <>{rawText}</>;
    }

    // Nếu không có công thức toán nào, render trực tiếp để tối ưu performance và DOM hierarchy
    if (!segments || (segments.length === 1 && segments[0].type === 'text')) {
        if (Component || className) {
            const Wrapper = Component || 'span';
            return <Wrapper className={`math-renderer-text ${className}`.trim()} {...rest}>{rawText}</Wrapper>;
        }
        return <>{rawText}</>;
    }

    const Wrapper = Component || (inline ? 'span' : 'span');
    return (
        <Wrapper className={`math-renderer-root ${className}`.trim()} {...rest}>
            {segments.map((segment, index) => {
                if (segment.type === 'text') {
                    return <React.Fragment key={index}>{segment.value}</React.Fragment>;
                }

                const displayMode = inline ? false : segment.displayMode;
                const html = renderKaTeXHtml(segment.formula, displayMode);

                if (!html) {
                    return (
                        <span key={index} className="math-fallback font-mono text-sm px-1 py-0.5 rounded bg-gray-100 text-gray-800">
                            {segment.raw}
                        </span>
                    );
                }

                return (
                    <span
                        key={index}
                        className={displayMode ? 'katex-display-wrapper block my-2 overflow-x-auto' : 'katex-inline-wrapper inline-block align-middle'}
                        dangerouslySetInnerHTML={{ __html: html }}
                    />
                );
            })}
        </Wrapper>
    );
}
