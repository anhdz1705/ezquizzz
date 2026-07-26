// SEC-001: trước bản vá, loại file avatar chỉ được xác định bằng header
// Content-Type do CLIENT tự khai trong phần multipart. Kẻ tấn công gửi nội dung
// bất kỳ kèm `Content-Type: image/png` là file được ghi vào /uploads và phục vụ
// công khai dưới đuôi .png.
//
// Ở đây đọc chữ ký (magic bytes) thật của dữ liệu, rồi đối chiếu với loại được
// khai báo — nội dung mới là thứ quyết định, không phải lời khai.

const IMAGE_EXTENSIONS = {
    jpeg: '.jpg',
    png: '.png',
    webp: '.webp',
};

const MIME_TO_TYPE = {
    'image/jpeg': 'jpeg',
    'image/jpg': 'jpeg',
    'image/png': 'png',
    'image/webp': 'webp',
};

function startsWith(buffer, bytes, offset = 0) {
    if (!Buffer.isBuffer(buffer) || buffer.length < offset + bytes.length) return false;
    return bytes.every((byte, index) => buffer[offset + index] === byte);
}

/**
 * Nhận diện loại ảnh từ chữ ký nhị phân.
 * @returns {'jpeg'|'png'|'webp'|null}
 */
function detectImageType(buffer) {
    // JPEG: FF D8 FF
    if (startsWith(buffer, [0xFF, 0xD8, 0xFF])) return 'jpeg';
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (startsWith(buffer, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) return 'png';
    // WEBP: "RIFF" ....(4 byte kích thước).... "WEBP"
    if (startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) && startsWith(buffer, [0x57, 0x45, 0x42, 0x50], 8)) {
        return 'webp';
    }
    return null;
}

/**
 * Xác thực ảnh tải lên: nội dung phải là ảnh thật và khớp loại đã khai báo.
 * @returns {{ valid: boolean, message: string|null, type: string|null, extension: string|null }}
 */
function verifyImageUpload(buffer, declaredMimeType) {
    const declaredType = MIME_TO_TYPE[String(declaredMimeType || '').toLowerCase()] || null;
    if (!declaredType) {
        return {
            valid: false,
            message: 'Chỉ hỗ trợ JPG, PNG hoặc WebP.',
            type: null,
            extension: null,
        };
    }

    const actualType = detectImageType(buffer);
    if (!actualType) {
        return {
            valid: false,
            message: 'Tệp tải lên không phải là ảnh hợp lệ.',
            type: null,
            extension: null,
        };
    }

    if (actualType !== declaredType) {
        return {
            valid: false,
            message: 'Nội dung tệp không khớp với định dạng ảnh đã khai báo.',
            type: actualType,
            extension: null,
        };
    }

    return {
        valid: true,
        message: null,
        type: actualType,
        // Đuôi file lấy từ loại THẬT, không lấy từ lời khai của client.
        extension: IMAGE_EXTENSIONS[actualType],
    };
}

module.exports = {
    IMAGE_EXTENSIONS,
    detectImageType,
    verifyImageUpload,
};
