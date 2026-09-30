import { useRef, useState } from 'react';
import { Bold, Braces, Code2, ImagePlus, Italic, List, Sigma, X } from 'lucide-react';
import MathRenderer from '@/shared/ui/MathRenderer';
import { hasMath } from '@/shared/lib/mathParser';

function ToolbarButton({ label, children, onClick }) {
    return (
        <button type="button" title={label} aria-label={label} onClick={onClick}>
            {children}
        </button>
    );
}

export default function RichTextField({
    id,
    label,
    value,
    onChange,
    placeholder,
    rows = 5,
    maxLength,
    required = false,
}) {
    const textareaRef = useRef(null);
    const [showImageInput, setShowImageInput] = useState(false);
    const [image, setImage] = useState({ alt: '', url: '' });

    const replaceSelection = (before, after = before, fallback = 'nội dung') => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const selected = value.slice(start, end) || fallback;
        const nextValue = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
        if (maxLength && nextValue.length > maxLength) return;
        onChange(nextValue);
        requestAnimationFrame(() => {
            textarea.focus();
            textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
        });
    };

    const makeList = () => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const selected = value.slice(start, end) || 'Mục nội dung';
        const replacement = selected.split('\n').map((line) => `- ${line.replace(/^[-*]\s+/, '')}`).join('\n');
        const nextValue = `${value.slice(0, start)}${replacement}${value.slice(end)}`;
        if (maxLength && nextValue.length > maxLength) return;
        onChange(nextValue);
        requestAnimationFrame(() => textarea.focus());
    };

    const insertImage = () => {
        if (!image.url.trim()) return;
        const textarea = textareaRef.current;
        const start = textarea?.selectionStart ?? value.length;
        const syntax = `![${image.alt.trim() || 'Hình minh họa'}](${image.url.trim()})`;
        const nextValue = `${value.slice(0, start)}${syntax}${value.slice(start)}`;
        if (maxLength && nextValue.length > maxLength) return;
        onChange(nextValue);
        setImage({ alt: '', url: '' });
        setShowImageInput(false);
        requestAnimationFrame(() => textarea?.focus());
    };

    return (
        <div className="qform-field qrich-field">
            <div className="qrich-label-row">
                <label htmlFor={id}>{label}{required ? ' *' : ''}</label>
                {maxLength && <span>{value.length}/{maxLength}</span>}
            </div>
            <div className="qrich-editor">
                <div className="qrich-toolbar" role="toolbar" aria-label={`Định dạng ${label.toLowerCase()}`}>
                    <ToolbarButton label="In đậm" onClick={() => replaceSelection('**', '**')}><Bold size={15} /></ToolbarButton>
                    <ToolbarButton label="In nghiêng" onClick={() => replaceSelection('_', '_')}><Italic size={15} /></ToolbarButton>
                    <ToolbarButton label="Danh sách gạch đầu dòng" onClick={makeList}><List size={16} /></ToolbarButton>
                    <span className="qrich-toolbar__divider" />
                    <ToolbarButton label="Code nội tuyến" onClick={() => replaceSelection('`', '`', 'code')}><Code2 size={16} /></ToolbarButton>
                    <ToolbarButton label="Khối code" onClick={() => replaceSelection('```\n', '\n```', 'đoạn code')}><Braces size={16} /></ToolbarButton>
                    <ToolbarButton label="Công thức" onClick={() => replaceSelection('$$\n', '\n$$', 'công thức')}><Sigma size={16} /></ToolbarButton>
                    <span className="qrich-toolbar__divider" />
                    <ToolbarButton label="Chèn ảnh bằng URL" onClick={() => setShowImageInput((current) => !current)}><ImagePlus size={16} /></ToolbarButton>
                </div>
                {showImageInput && (
                    <div className="qrich-image-row">
                        <input aria-label="Mô tả ảnh" value={image.alt} onChange={(event) => setImage((current) => ({ ...current, alt: event.target.value }))} placeholder="Mô tả ảnh" />
                        <input aria-label="Đường dẫn ảnh" type="url" value={image.url} onChange={(event) => setImage((current) => ({ ...current, url: event.target.value }))} placeholder="https://..." />
                        <button type="button" className="is-insert" onClick={insertImage} disabled={!image.url.trim()}>Chèn</button>
                        <button type="button" className="is-close" aria-label="Đóng chèn ảnh" onClick={() => setShowImageInput(false)}><X size={15} /></button>
                    </div>
                )}
                <textarea
                    ref={textareaRef}
                    id={id}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    placeholder={placeholder}
                    rows={rows}
                    maxLength={maxLength}
                    required={required}
                />
                {hasMath(value) && (
                    <div className="qrich-math-preview">
                        <span className="qrich-math-preview__title">
                            <Sigma size={13} />
                            <span>Xem trước công thức:</span>
                        </span>
                        <div className="qrich-math-preview__body">
                            <MathRenderer content={value} />
                        </div>
                    </div>
                )}
            </div>
            <small className="qrich-hint">Hỗ trợ cú pháp định dạng cho chữ, danh sách, code, công thức và ảnh liên kết.</small>
        </div>
    );
}
