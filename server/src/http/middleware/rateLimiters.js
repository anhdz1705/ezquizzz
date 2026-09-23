const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

// SEC-001: trước bản vá hệ thống không có bất kỳ giới hạn tần suất nào. Hệ quả
// cụ thể: dò mật khẩu không giới hạn ở /auth/login; biến /auth/forgot-password
// và /auth/resend-verification thành công cụ gửi thư rác qua chính SMTP của dự
// án; quét mã tham gia ở /api/join/:code; đốt quota Gemini tính tiền ở
// /teacher/ai/generate-questions.
//
// Ghi chú triển khai: các limiter được gắn TRỰC TIẾP vào từng route thay vì
// router.use(), để không thêm nested middleware layer vào router — snapshot
// thứ tự middleware trong serverBootstrap.test.js đếm số layer đó.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// Ngưỡng cho phép ghi đè bằng biến môi trường để bộ test tích hợp nới ra được
// (nhiều test hiện có gọi cùng một endpoint hàng chục lần), và để vận hành
// chỉnh theo tải thật mà không phải sửa code.
function resolveLimit(envName, fallback) {
    const value = Number(process.env[envName]);
    return Number.isInteger(value) && value > 0 ? value : fallback;
}

function createLimiter({
    name,
    envName,
    windowMs,
    limit,
    message,
    keyGenerator,
    skipSuccessfulRequests = false,
}) {
    const limiter = rateLimit({
        windowMs,
        limit: resolveLimit(envName, limit),
        skipSuccessfulRequests,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        ...(keyGenerator ? { keyGenerator } : {}),
        handler: (req, res) => {
            res.status(429).json({ code: 'RATE_LIMITED', message });
        },
    });

    // express-rate-limit trả về hàm ẩn danh; đặt tên để manifest layer của
    // serverBootstrap.test.js đọc được thay vì hiện chuỗi rỗng.
    Object.defineProperty(limiter, 'name', { value: name, configurable: true });
    return limiter;
}

function normalizeEmailKey(req) {
    return String(req.body?.email || '').trim().toLowerCase();
}

// Khóa theo IP, nhưng nếu request có kèm email thì khóa theo cặp IP+email.
// Chống được cả hai chiều: một IP rải nhiều email, và nhiều IP dội vào một email.
// ipKeyGenerator chuẩn hóa IPv6 về /64 theo khuyến nghị của thư viện.
function ipAndEmailKey(req) {
    const ipKey = ipKeyGenerator(req.ip);
    const email = normalizeEmailKey(req);
    return email ? `${ipKey}|${email}` : ipKey;
}

function userOrIpKey(req) {
    return req.user?.id ? `user:${req.user.id}` : ipKeyGenerator(req.ip);
}

// Đăng nhập: chỉ đếm lần THẤT BẠI, nên người dùng hợp lệ đăng nhập lại nhiều
// lần trong ngày không bao giờ chạm ngưỡng.
const authLimiter = createLimiter({
    name: 'authLimiter',
    envName: 'RATE_LIMIT_AUTH_LIMIT',
    windowMs: 15 * MINUTE,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: ipAndEmailKey,
    message: 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.',
});

const accountRecoveryLimiter = createLimiter({
    name: 'accountRecoveryLimiter',
    envName: 'RATE_LIMIT_ACCOUNT_RECOVERY_LIMIT',
    windowMs: HOUR,
    limit: 5,
    keyGenerator: ipAndEmailKey,
    message: 'Bạn đã yêu cầu quá nhiều lần. Vui lòng kiểm tra hộp thư hoặc thử lại sau một giờ.',
});

const registerLimiter = createLimiter({
    name: 'registerLimiter',
    envName: 'RATE_LIMIT_REGISTER_LIMIT',
    windowMs: HOUR,
    limit: 5,
    message: 'Bạn đã tạo quá nhiều tài khoản từ thiết bị này. Vui lòng thử lại sau.',
});

// Ngưỡng rộng: cả một phòng máy thi có thể dùng chung một IP qua NAT.
const joinLookupLimiter = createLimiter({
    name: 'joinLookupLimiter',
    envName: 'RATE_LIMIT_JOIN_LOOKUP_LIMIT',
    windowMs: MINUTE,
    limit: 30,
    message: 'Bạn đang tra cứu mã tham gia quá nhanh. Vui lòng chờ một lát rồi thử lại.',
});

const contactLimiter = createLimiter({
    name: 'contactLimiter',
    envName: 'RATE_LIMIT_CONTACT_LIMIT',
    windowMs: HOUR,
    limit: 3,
    message: 'Bạn đã gửi quá nhiều liên hệ. Vui lòng chờ rồi gửi lại.',
});

// Endpoint tốn tiền thật (Gemini) — khóa theo tài khoản, không theo IP.
const aiGenerationLimiter = createLimiter({
    name: 'aiGenerationLimiter',
    envName: 'RATE_LIMIT_AI_GENERATION_LIMIT',
    windowMs: HOUR,
    limit: 10,
    keyGenerator: userOrIpKey,
    message: 'Bạn đã sinh câu hỏi bằng AI quá nhiều lần trong một giờ. Vui lòng thử lại sau.',
});

const paymentPollLimiter = createLimiter({
    name: 'paymentPollLimiter',
    envName: 'RATE_LIMIT_PAYMENT_POLL_LIMIT',
    windowMs: HOUR,
    limit: 60,
    keyGenerator: userOrIpKey,
    message: 'Bạn đang kiểm tra trạng thái thanh toán quá thường xuyên. Vui lòng thử lại sau.',
});

const globalApiLimiter = createLimiter({
    name: 'globalApiLimiter',
    envName: 'RATE_LIMIT_GLOBAL_API_LIMIT',
    windowMs: MINUTE,
    limit: 300,
    message: 'Hệ thống đang nhận quá nhiều yêu cầu từ thiết bị của bạn. Vui lòng thử lại sau ít phút.',
});

module.exports = {
    accountRecoveryLimiter,
    aiGenerationLimiter,
    authLimiter,
    contactLimiter,
    globalApiLimiter,
    joinLookupLimiter,
    paymentPollLimiter,
    registerLimiter,
};
