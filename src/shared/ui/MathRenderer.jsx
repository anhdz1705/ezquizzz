import React, { useMemo } from 'react';
import 'katex/dist/katex.min.css';
import { parseMathContent, renderKaTeXHtml } from '@/shared/lib/mathParser';
import SvgRenderer from '@/shared/ui/SvgRenderer';

/**
 * Component MathRenderer dùng chung cho toàn bộ hệ thống.
 * Hỗ trợ render đồng thời:
 * 1. Văn bản thuần
 * 2. Công thức Toán/KHTN inline ($...$) hoặc block ($$...$$) qua KaTeX
 * 3. Hình ảnh Markdown (![alt](url))
 * 4. Sơ đồ vector SVG (<svg>...</svg> hoặc ```svg```)
 * 5. Props đính kèm svgDiagram hoặc imageUrl/image
 *
 * @param {object} props
 * @param {string} [props.content] - Chuỗi nội dung cần render.
 * @param {React.ReactNode} [props.children] - Fallback nếu không truyền content.
 * @param {string} [props.svgDiagram] - Mã SVG đính kèm riêng (nếu có).
 * @param {string} [props.imageUrl] - Link ảnh minh họa đính kèm riêng (nếu có).
 * @param {string} [props.imageCaption] - Chú thích ảnh đính kèm.
 * @param {string} [props.className] - CSS class tùy biến.
 * @param {string} [props.as] - HTML tag bao bọc (mặc định 'span' hoặc 'div').
 * @param {boolean} [props.inline=false] - Buộc render dạng inline text.
 */
export default function MathRenderer({
    content,
    text,
    children,
    svgDiagram,
    imageUrl,
    imageCaption,
    className = '',
    as: Component,
    inline = false,
    ...rest
}) {
    const rawText = content !== undefined ? content : text !== undefined ? text : children;

    const segments = useMemo(() => {
        if (typeof rawText !== 'string') return null;
        return parseMathContent(rawText);
    }, [rawText]);

    const attachedMedia = useMemo(() => {
        if (!svgDiagram && !imageUrl) return null;
        return (
            <div className="math-attached-media my-2">
                {svgDiagram && (
                    <SvgRenderer
                        svg={svgDiagram}
                        caption={imageCaption}
                        showControls={!inline}
                        allowZoom={!inline}
                    />
                )}
                {imageUrl && (
                    <figure className="quiz-media-figure my-2 text-center inline-block max-w-full">
                        <img
                            src={imageUrl}
                            alt={imageCaption || 'Hình minh họa'}
                            className="max-h-72 max-w-full mx-auto rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 object-contain bg-white dark:bg-slate-900"
                            loading="lazy"
                        />
                        {imageCaption && (
                            <figcaption className="text-xs text-slate-500 dark:text-slate-400 mt-1 italic font-normal">
                                {imageCaption}
                            </figcaption>
                        )}
                    </figure>
                )}
            </div>
        );
    }, [svgDiagram, imageUrl, imageCaption, inline]);

    if (typeof rawText !== 'string') {
        if (Component) {
            return (
                <Component className={className} {...rest}>
                    {rawText}
                    {attachedMedia}
                </Component>
            );
        }
        return (
            <>
                {rawText}
                {attachedMedia}
            </>
        );
    }

    // Nếu không có công thức toán hay media nào và không có attachedMedia, render trực tiếp
    if (!attachedMedia && (!segments || (segments.length === 1 && segments[0].type === 'text'))) {
        if (Component || className) {
            const Wrapper = Component || 'span';
            return <Wrapper className={`math-renderer-text ${className}`.trim()} {...rest}>{rawText}</Wrapper>;
        }
        return <>{rawText}</>;
    }

    const Wrapper = Component || 'span';
    return (
        <Wrapper className={`math-renderer-root ${className}`.trim()} {...rest}>
            {segments && segments.map((segment, index) => {
                if (segment.type === 'text') {
                    return <React.Fragment key={index}>{segment.value}</React.Fragment>;
                }

                if (segment.type === 'image') {
                    return (
                        <figure key={index} className="quiz-media-figure my-2 text-center inline-block max-w-full">
                            <img
                                src={segment.url}
                                alt={segment.alt || 'Hình minh họa'}
                                className="max-h-72 max-w-full mx-auto rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 object-contain bg-white dark:bg-slate-900"
                                loading="lazy"
                            />
                            {segment.alt && (
                                <figcaption className="text-xs text-slate-500 dark:text-slate-400 mt-1 italic font-normal">
                                    {segment.alt}
                                </figcaption>
                            )}
                        </figure>
                    );
                }

                if (segment.type === 'svg') {
                    return (
                        <SvgRenderer
                            key={index}
                            svg={segment.svg}
                            caption={segment.caption}
                            showControls={!inline}
                            allowZoom={!inline}
                        />
                    );
                }

                // segment.type === 'math'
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
                        className={
                            displayMode
                                ? 'katex-display-wrapper block my-2 max-w-full overflow-x-auto'
                                : 'katex-inline-wrapper inline-block max-w-full overflow-x-auto align-middle'
                        }
                        dangerouslySetInnerHTML={{ __html: html }}
                    />
                );
            })}
            {attachedMedia}
        </Wrapper>
    );
}
