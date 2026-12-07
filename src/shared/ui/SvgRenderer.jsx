import React, { useMemo, useState } from 'react';
import { Copy, Check, Maximize2, X, Eye } from 'lucide-react';
import { sanitizeClientSvg } from '@/shared/lib/mathParser';

/**
 * Component SvgRenderer: Render sơ đồ vector SVG trực tiếp an toàn và sắc nét.
 * Hỗ trợ zoom phóng to xem chi tiết và copy mã SVG.
 */
export default function SvgRenderer({
    svg,
    caption,
    className = '',
    showControls = true,
    allowZoom = true,
}) {
    const [isZoomed, setIsZoomed] = useState(false);
    const [copied, setCopied] = useState(false);

    const cleanSvg = useMemo(() => sanitizeClientSvg(svg), [svg]);

    if (!cleanSvg) {
        return null;
    }

    const handleCopy = (e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(cleanSvg).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }).catch(() => {});
    };

    return (
        <figure className={`svg-diagram-card group relative my-3 flex flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900/60 ${className}`}>
            <div
                className="svg-diagram-wrapper relative flex w-full max-w-lg justify-center overflow-hidden [&>svg]:h-auto [&>svg]:max-h-72 [&>svg]:w-full [&>svg]:max-w-full [&>svg]:transition-transform"
                dangerouslySetInnerHTML={{ __html: cleanSvg }}
            />

            {/* Thanh công cụ nhỏ góc trên bên phải */}
            {showControls && (
                <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 bg-white/90 dark:bg-slate-800/90 backdrop-blur-xs rounded-lg p-1 shadow-xs border border-slate-200 dark:border-slate-700">
                    {allowZoom && (
                        <button
                            type="button"
                            onClick={() => setIsZoomed(true)}
                            title="Phóng to sơ đồ"
                            aria-label="Phóng to sơ đồ"
                            className="p-1 rounded text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                        >
                            <Maximize2 size={14} />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleCopy}
                        title={copied ? 'Đã sao chép mã SVG' : 'Sao chép mã SVG'}
                        aria-label="Sao chép mã SVG"
                        className="p-1 rounded text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                    >
                        {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    </button>
                </div>
            )}

            {caption && (
                <figcaption className="mt-2 text-center text-xs font-medium text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                        <Eye size={12} className="text-slate-400" />
                        <span>{caption}</span>
                    </span>
                </figcaption>
            )}

            {/* Modal phóng to chi tiết sơ đồ */}
            {isZoomed && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
                    onClick={() => setIsZoomed(false)}
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className="relative max-h-[90vh] max-w-4xl w-full rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-col items-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setIsZoomed(false)}
                            aria-label="Đóng phóng to"
                            className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                            <X size={20} />
                        </button>
                        <div
                            className="w-full flex justify-center py-4 [&>svg]:max-h-[70vh] [&>svg]:w-full [&>svg]:max-w-full [&>svg]:h-auto"
                            dangerouslySetInnerHTML={{ __html: cleanSvg }}
                        />
                        {caption && (
                            <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
                                {caption}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </figure>
    );
}
