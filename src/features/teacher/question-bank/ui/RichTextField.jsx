import { useRef, useState } from 'react';
import { Bold, Braces, Code2, Eye, ImagePlus, Italic, List, Loader2, Sigma, Upload, X } from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';
import MathRenderer from '@/shared/ui/MathRenderer';
import { hasRichContent } from '@/shared/lib/mathParser';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function ToolbarButton({ label, children, onClick, disabled = false }) {
    return (
        <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled}>
            {children}
        </button>
    );
}

function isValidImageUrl(url) {
    const trimmed = String(url || '').trim();
    return /^(https?:\/\/\S+|\/uploads\/\S+|data:image\/[a-zA-Z0-9.+-]+;base64,\S+)$/i.test(trimmed);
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
    const fileInputRef = useRef(null);
    const [showImageInput, setShowImageInput] = useState(false);
    const [image, setImage] = useState({ alt: '', url: '' });
    const [uploadingImage, setUploadingImage] = useState(false);

    const replaceSelection = (before, after = before, fallback = 'nội dung', { block = false } = {}) => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const selected = value.slice(start, end) || fallback;
        const prefixText = value.slice(0, start);
        const suffixText = value.slice(end);
        const leadBreak = block && prefixText.length > 0 && !prefixText.endsWith('\n') ? '\n' : '';
        const trailBreak = block && suffixText.length > 0 && !suffixText.startsWith('\n') ? '\n' : '';
        const nextValue = `${prefixText}${leadBreak}${before}${selected}${after}${trailBreak}${suffixText}`;
        if (maxLength && nextValue.length > maxLength) {
            toast.warning(`Nội dung vượt quá giới hạn ${maxLength} ký tự.`);
            return;
        }
        onChange(nextValue);
        const selStart = start + leadBreak.length + before.length;
        requestAnimationFrame(() => {
            textarea.focus();
            textarea.setSelectionRange(selStart, selStart + selected.length);
        });
    };

    const makeList = () => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const selected = value.slice(start, end) || 'Mục nội dung';
        const prefixText = value.slice(0, start);
        const suffixText = value.slice(end);
        const leadBreak = prefixText.length > 0 && !prefixText.endsWith('\n') ? '\n' : '';
        const trailBreak = suffixText.length > 0 && !suffixText.startsWith('\n') ? '\n' : '';
        const replacement = selected.split('\n').map((line) => `- ${line.replace(/^[-*]\s+/, '')}`).join('\n');
        const nextValue = `${prefixText}${leadBreak}${replacement}${trailBreak}${suffixText}`;
        if (maxLength && nextValue.length > maxLength) return;
        onChange(nextValue);
        requestAnimationFrame(() => textarea.focus());
    };

    const insertImageSyntax = (url, altText) => {
        const textarea = textareaRef.current;
        const start = textarea?.selectionStart ?? value.length;
        const end = textarea?.selectionEnd ?? start;
        const prefixText = value.slice(0, start);
        const suffixText = value.slice(end);
        const leadBreak = prefixText.length > 0 && !prefixText.endsWith('\n') ? '\n' : '';
        const trailBreak = suffixText.length > 0 && !suffixText.startsWith('\n') ? '\n' : '';
        const cleanAlt = String(altText || '').replace(/[[\]\r\n]/g, ' ').trim() || 'Hình minh họa';
        const syntax = `![${cleanAlt}](${url.trim()})`;
        const nextValue = `${prefixText}${leadBreak}${syntax}${trailBreak}${suffixText}`;
        if (maxLength && nextValue.length > maxLength) {
            toast.warning(`Nội dung vượt quá giới hạn ${maxLength} ký tự.`);
            return false;
        }
        onChange(nextValue);
        requestAnimationFrame(() => textarea?.focus());
        return true;
    };

    const insertImageByUrl = () => {
        const trimmedUrl = image.url.trim();
        if (!trimmedUrl) return;
        if (!isValidImageUrl(trimmedUrl)) {
            toast.error('Đường dẫn ảnh không hợp lệ. Hãy nhập URL bắt đầu bằng https:// hoặc tải ảnh trực tiếp từ máy.');
            return;
        }
        if (insertImageSyntax(trimmedUrl, image.alt)) {
            setImage({ alt: '', url: '' });
            setShowImageInput(false);
        }
    };

    const handleUploadFile = async (file) => {
        if (!file) return;
        if (file.type && !ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
            toast.error('Chỉ hỗ trợ ảnh định dạng PNG, JPG, WebP hoặc GIF.');
            return;
        }
        if (file.size > MAX_IMAGE_BYTES) {
            toast.error('Dung lượng ảnh tối đa là 5MB.');
            return;
        }
        setUploadingImage(true);
        try {
            const res = await api.uploadQuestionImage(file);
            if (!res?.imageUrl) {
                throw new Error('Không nhận được đường dẫn ảnh sau khi tải lên.');
            }
            const defaultAlt = image.alt.trim()
                || file.name?.replace(/\.[^.]+$/, '')
                || 'Hình minh họa';
            if (insertImageSyntax(res.imageUrl, defaultAlt)) {
                setImage({ alt: '', url: '' });
                setShowImageInput(false);
                toast.success('Đã tải và chèn ảnh minh họa.');
            }
        } catch (err) {
            toast.error(err.message || 'Không thể tải ảnh minh họa.');
        } finally {
            setUploadingImage(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleTextareaPaste = (event) => {
        const items = Array.from(event.clipboardData?.items || []);
        const imageItem = items.find((item) => item.kind === 'file' && item.type?.startsWith('image/'));
        if (!imageItem) return;
        const pastedFile = imageItem.getAsFile();
        if (!pastedFile) return;
        event.preventDefault();
        handleUploadFile(pastedFile);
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
                    <ToolbarButton label="Khối code" onClick={() => replaceSelection('```\n', '\n```', 'đoạn code', { block: true })}><Braces size={16} /></ToolbarButton>
                    <ToolbarButton label="Công thức" onClick={() => replaceSelection('$$\n', '\n$$', 'công thức', { block: true })}><Sigma size={16} /></ToolbarButton>
                    <span className="qrich-toolbar__divider" />
                    <ToolbarButton
                        label="Chèn hình ảnh minh họa"
                        onClick={() => setShowImageInput((current) => !current)}
                        disabled={uploadingImage}
                    >
                        {uploadingImage ? <Loader2 size={16} className="spin" /> : <ImagePlus size={16} />}
                    </ToolbarButton>
                </div>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    style={{ display: 'none' }}
                    aria-label="Chọn tệp ảnh minh họa từ máy"
                    onChange={(event) => handleUploadFile(event.target.files?.[0])}
                />

                {showImageInput && (
                    <div className="qrich-image-row">
                        <button
                            type="button"
                            className="is-upload"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploadingImage}
                        >
                            {uploadingImage ? <Loader2 size={13} className="spin" /> : <Upload size={13} />}
                            <span>{uploadingImage ? 'Đang tải...' : 'Tải ảnh từ máy'}</span>
                        </button>
                        <input
                            aria-label="Mô tả ảnh"
                            value={image.alt}
                            onChange={(event) => setImage((current) => ({ ...current, alt: event.target.value }))}
                            placeholder="Mô tả ảnh (tùy chọn)"
                        />
                        <input
                            aria-label="Đường dẫn ảnh"
                            type="url"
                            value={image.url}
                            onChange={(event) => setImage((current) => ({ ...current, url: event.target.value }))}
                            placeholder="Hoặc dán URL ảnh (https://...)"
                        />
                        <button
                            type="button"
                            className="is-insert"
                            onClick={insertImageByUrl}
                            disabled={!image.url.trim() || uploadingImage}
                        >
                            Chèn URL
                        </button>
                        <button
                            type="button"
                            className="is-close"
                            aria-label="Đóng chèn ảnh"
                            onClick={() => setShowImageInput(false)}
                        >
                            <X size={15} />
                        </button>
                    </div>
                )}

                <textarea
                    ref={textareaRef}
                    id={id}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    onPaste={handleTextareaPaste}
                    placeholder={placeholder}
                    rows={rows}
                    maxLength={maxLength}
                    required={required}
                />

                {hasRichContent(value) && (
                    <div className="qrich-math-preview">
                        <span className="qrich-math-preview__title">
                            <Eye size={13} />
                            <span>Xem trước hiển thị:</span>
                        </span>
                        <div className="qrich-math-preview__body">
                            <MathRenderer content={value} />
                        </div>
                    </div>
                )}
            </div>
            <small className="qrich-hint">
                Hỗ trợ chữ đậm/nghiêng, danh sách, code nội tuyến/khối code, công thức LaTeX ($...$, $$...$$) và ảnh minh họa (tải từ máy, dán trực tiếp Ctrl+V hoặc URL).
            </small>
        </div>
    );
}
