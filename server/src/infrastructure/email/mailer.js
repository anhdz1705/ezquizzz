const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    connectionTimeout: 4000,
    greetingTimeout: 4000,
    socketTimeout: 5000,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function sendMail(options) {
    if (process.env.NODE_ENV === 'test') {
        return Promise.resolve({ accepted: [options.to] });
    }
    return transporter.sendMail(options);
}

async function sendResetEmail(toEmail, resetLink) {
    const safeEmail = escapeHtml(toEmail);
    const safeLink = escapeHtml(resetLink);

    return sendMail({
        from: `"EZQuizz" <${process.env.EMAIL_USER}>`,
        to: toEmail,
        subject: 'EZQuizz - Đặt lại mật khẩu',
        html: `
            <div style="font-family: Inter, Arial, sans-serif; background:#f5f7fb; padding:36px 20px">
                <div style="max-width:520px; margin:auto; background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:32px">
                    <h1 style="font-size:22px; color:#0f172a; margin:0 0 14px">Đặt lại mật khẩu EZQuizz</h1>
                    <p style="color:#475569; line-height:1.7">Tài khoản <strong>${safeEmail}</strong> đã yêu cầu đặt lại mật khẩu. Liên kết có hiệu lực trong 15 phút.</p>
                    <a href="${safeLink}" style="display:inline-block; margin-top:12px; padding:12px 20px; color:#fff; background:#2563eb; border-radius:8px; text-decoration:none; font-weight:700">Đặt lại mật khẩu</a>
                    <p style="color:#94a3b8; font-size:13px; line-height:1.6; margin-top:24px">Bỏ qua email này nếu bạn không thực hiện yêu cầu.</p>
                </div>
            </div>
        `,
    });
}

async function sendEmailVerificationEmail(toEmail, verificationLink) {
    const safeEmail = escapeHtml(toEmail);
    const safeLink = escapeHtml(verificationLink);

    return sendMail({
        from: `"EZQuizz" <${process.env.EMAIL_USER}>`,
        to: toEmail,
        subject: 'EZQuizz - Xác minh email giảng viên',
        html: `
            <div style="font-family: Inter, Arial, sans-serif; background:#f5f7fb; padding:36px 20px">
                <div style="max-width:520px; margin:auto; background:#fff; border:1px solid #dbeafe; border-radius:12px; overflow:hidden">
                    <div style="background:#0f766e; color:#fff; padding:24px 30px">
                        <div style="font-size:12px; font-weight:800; letter-spacing:.08em">EZQUIZZ TEACHER PORTAL</div>
                        <h1 style="font-size:22px; margin:8px 0 0">Xác minh địa chỉ email</h1>
                    </div>
                    <div style="padding:30px">
                        <p style="color:#334155; line-height:1.7; margin-top:0">Tài khoản giảng viên <strong>${safeEmail}</strong> đã được tạo. Xác minh email để bắt đầu sử dụng Teacher Portal.</p>
                        <a href="${safeLink}" style="display:inline-block; margin-top:12px; padding:12px 20px; color:#fff; background:#0f766e; border-radius:8px; text-decoration:none; font-weight:700">Xác minh email</a>
                        <p style="color:#64748b; font-size:13px; line-height:1.6; margin:24px 0 0">Liên kết chỉ dùng một lần và có thời hạn. Bạn có thể yêu cầu liên kết mới tại trang xác minh.</p>
                    </div>
                </div>
            </div>
        `,
    });
}

module.exports = {
    sendResetEmail,
    sendEmailVerificationEmail,
};
