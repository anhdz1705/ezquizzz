import React, { useMemo, useState } from 'react';
import { ImageOff } from 'lucide-react';
import 'katex/dist/katex.min.css';
import { hasRichContent, parseMathContent, renderKaTeXHtml } from '@/shared/lib/mathParser';
import { toBackendUrl } from '@/shared/api/config';
import SvgRenderer from '@/shared/ui/SvgRenderer';
import './MathRenderer.css';

function resolveMediaUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    const trimmed = rawUrl.trim();
    if (/^(https?:\/\/|data:image\/)/i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('/uploads/')) return toBackendUrl(trimmed) || trimmed;
    return trimmed;
}

function RichImage({ url, alt, inline }) {
    const resolvedUrl = resolveMediaUrl(url);
    const [failedUrl, setFailedUrl] = useState(null);
    const isBroken = !resolvedUrl || failedUrl === resolvedUrl;
    const label = alt || 'Hình minh họa';

    if (inline) {
        return (
            <span
                className={`math-inline-image-chip${isBroken ? ' is-broken' : ''}`}
                title={isBroken ? `Không tải được ảnh: ${label}` : label}
            >
                {!isBroken ? (
                    <img
                        src={resolvedUrl}
                        alt={label}
                        className="math-inline-image-chip__thumb"
                        loading="lazy"
                        onError={() => setFailedUrl(resolvedUrl)}
                    />
                ) : (
                    <ImageOff size={13} aria-hidden="true" />
                )}
                <span className="math-inline-image-chip__label">{label}</span>
            </span>
        );
    }

    return (
        <figure className="quiz-media-figure math-media-figure">
            {!isBroken ? (
                <img
                    src={resolvedUrl}
                    alt={label}
                    className="math-media-figure__img"
                    loading="lazy"
                    onError={() => setFailedUrl(resolvedUrl)}
                />
            ) : (
                <div className="math-media-broken" role="img" aria-label={`Không thể tải ảnh: ${label}`}>
                    <ImageOff size={16} aria-hidden="true" />
                    <span>Không thể tải ảnh minh họa{alt ? ` (${alt})` : ''}. Vui lòng tải ảnh lên từ máy hoặc kiểm tra lại đường dẫn.</span>
                </div>
            )}
            {alt && !isBroken && (
                <figcaption className="math-media-figure__caption">
                    {alt}
                </figcaption>
            )}
        </figure>
    );
}

/**
 * Render chữ in đậm (**...**) và in nghiêng (_..._) an toàn mà không ảnh hưởng snake_case.
 */
function renderInlineEmphasis(text, keyPrefix) {
    if (!text) return null;
    const tokenRegex = /(\*\*(?!\s)[^*\n]+?(?<!\s)\*\*|(?:^|[\s(])_(?!\s)[^_\n]+?(?<!\s)_(?=$|[\s.,;:!?)]))/g;
    if (!tokenRegex.test(text)) return text;

    const nodes = [];
    let lastIndex = 0;
    tokenRegex.lastIndex = 0;
    let match;
    let idx = 0;

    while ((match = tokenRegex.exec(text)) !== null) {
        const fullMatch = match[0];
        let matchStart = match.index;

        if (fullMatch.startsWith('**') && fullMatch.endsWith('**')) {
            if (matchStart > lastIndex) {
                nodes.push(text.slice(lastIndex, matchStart));
            }
            nodes.push(
                <strong key={`${keyPrefix}-b-${idx++}`}>
                    {fullMatch.slice(2, -2)}
                </strong>
            );
            lastIndex = matchStart + fullMatch.length;
        } else {
            const leadingChar = fullMatch.startsWith('_') ? '' : fullMatch[0];
            if (leadingChar) {
                matchStart += 1;
            }
            if (matchStart > lastIndex) {
                nodes.push(text.slice(lastIndex, matchStart));
            }
            const italicRaw = leadingChar ? fullMatch.slice(1) : fullMatch;
            nodes.push(
                <em key={`${keyPrefix}-i-${idx++}`}>
                    {italicRaw.slice(1, -1)}
                </em>
            );
            lastIndex = matchStart + italicRaw.length;
        }
    }

    if (lastIndex < text.length) {
        nodes.push(text.slice(lastIndex));
    }

    return nodes;
}

function renderFormattedText(value, keyPrefix, inline = false) {
    if (!value) return null;

    if (inline) {
        const singleLine = value.replace(/\r?\n+/g, ' ');
        return renderInlineEmphasis(singleLine, keyPrefix);
    }

    const lines = value.split(/\r?\n/);
    const hasList = lines.some((line) => /^\s*[-*]\s+\S/.test(line));
    const hasNewline = lines.length > 1;

    if (!hasList && !hasNewline) {
        return renderInlineEmphasis(value, keyPrefix);
    }

    const blocks = [];
    let currentList = [];

    const flushList = (idx) => {
        if (currentList.length === 0) return;
        blocks.push(
            <ul key={`${keyPrefix}-ul-${idx}`} className="math-rich-list">
                {currentList.map((itemText, liIdx) => (
                    <li key={`${keyPrefix}-li-${idx}-${liIdx}`}>
                        {renderInlineEmphasis(itemText, `${keyPrefix}-li-${idx}-${liIdx}`)}
                    </li>
                ))}
            </ul>
        );
        currentList = [];
    };

    lines.forEach((line, lineIdx) => {
        const listMatch = line.match(/^\s*[-*]\s+(.+)$/);
        if (listMatch) {
            currentList.push(listMatch[1]);
        } else {
            flushList(lineIdx);
            if (line) {
                blocks.push(
                    <React.Fragment key={`${keyPrefix}-ln-${lineIdx}`}>
                        {renderInlineEmphasis(line, `${keyPrefix}-ln-${lineIdx}`)}
                    </React.Fragment>
                );
            }
            const nextLine = lines[lineIdx + 1];
            const nextIsList = nextLine !== undefined && /^\s*[-*]\s+\S/.test(nextLine);
            if (lineIdx < lines.length - 1 && !nextIsList && (line || blocks.length > 0)) {
                blocks.push(<br key={`${keyPrefix}-br-${lineIdx}`} />);
            }
        }
    });

    flushList(lines.length);
    return blocks;
}

/**
 * Component MathRenderer dùng chung cho toàn bộ hệ thống.
 * Hỗ trợ render đồng thời:
 * 1. Văn bản thuần + định dạng in đậm (**...**), in nghiêng (_..._), danh sách (- ...)
 * 2. Khối code (```lang ... ```) và code nội tuyến (`...`)
 * 3. Công thức Toán/KHTN inline ($...$) hoặc block ($$...$$) qua KaTeX
 * 4. Hình ảnh Markdown (![alt](url)) hỗ trợ cả ảnh upload (/uploads/...) lẫn URL ngoài + fallback khi lỗi
 * 5. Sơ đồ vector SVG (<svg>...</svg> hoặc ```svg```)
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
                    <RichImage url={imageUrl} alt={imageCaption} inline={inline} />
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

    // Nếu là văn bản thuần hoàn toàn không có định dạng phong phú hay xuống dòng
    if (
        !attachedMedia
        && !hasRichContent(rawText)
        && !rawText.includes('\n')
    ) {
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
                if (segment.type === 'table') {
                    if (inline) {
                        return (
                            <span
                                key={index}
                                className="math-inline-table-chip"
                                title={`Bảng dữ liệu (${segment.headers.length} cột × ${segment.rows.length} dòng)`}
                            >
                                [Bảng dữ liệu]
                            </span>
                        );
                    }
                    return (
                        <div key={index} className="math-md-table-wrap">
                            <table className="math-md-table">
                                <thead>
                                    <tr>
                                        {segment.headers.map((header, colIdx) => (
                                            <th
                                                key={colIdx}
                                                style={{ textAlign: segment.alignments?.[colIdx] || 'left' }}
                                            >
                                                <MathRenderer content={header} inline />
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                {segment.rows.length > 0 && (
                                    <tbody>
                                        {segment.rows.map((row, rowIdx) => (
                                            <tr key={rowIdx}>
                                                {row.map((cell, colIdx) => (
                                                    <td
                                                        key={colIdx}
                                                        style={{ textAlign: segment.alignments?.[colIdx] || 'left' }}
                                                    >
                                                        <MathRenderer content={cell} inline />
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                )}
                            </table>
                        </div>
                    );
                }

                if (segment.type === 'text') {
                    return (
                        <React.Fragment key={index}>
                            {renderFormattedText(segment.value, `seg-${index}`, inline)}
                        </React.Fragment>
                    );
                }

                if (segment.type === 'inline_code') {
                    return (
                        <code key={index} className="math-inline-code">
                            {segment.code}
                        </code>
                    );
                }

                if (segment.type === 'code_block') {
                    if (inline) {
                        const firstLine = segment.code.split(/\r?\n/).find((l) => l.trim()) || segment.code;
                        return (
                            <code key={index} className="math-inline-code-block-chip" title={segment.code}>
                                {segment.language ? `${segment.language}: ` : ''}{firstLine.trim()}
                            </code>
                        );
                    }
                    return (
                        <div key={index} className="math-code-block">
                            <div className="math-code-block__head">
                                <span>{segment.language || 'CODE'}</span>
                            </div>
                            <pre className="math-code-block__pre">
                                <code>{segment.code}</code>
                            </pre>
                        </div>
                    );
                }

                if (segment.type === 'image') {
                    return (
                        <RichImage
                            key={index}
                            url={segment.url}
                            alt={segment.alt}
                            inline={inline}
                        />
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
                                ? 'katex-display-wrapper block my-1.5 max-w-full'
                                : 'katex-inline-wrapper inline'
                        }
                        dangerouslySetInnerHTML={{ __html: html }}
                    />
                );
            })}
            {attachedMedia}
        </Wrapper>
    );
}
