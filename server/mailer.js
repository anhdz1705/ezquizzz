const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

const sendResetEmail = async (toEmail, resetLink) => {
    const htmlContent = `
        <div style="font-family: 'Inter', sans-serif; background-color: #f8fafc; padding: 40px 20px; text-align: center;">
            <div style="max-width: 500px; margin: 0 auto; background: #fff; padding: 40px; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.05);">
                <div style="width: 60px; height: 60px; background: linear-gradient(135deg, #3E65FE, #D23CFF); border-radius: 14px; margin: 0 auto 20px; display: flex; align-items: center; justify-content: center; color: white; font-size: 24px; font-weight: bold;">
                    Q
                </div>
                <h2 style="color: #1a1a2e; margin-bottom: 10px;">Đặt lại mật khẩu QuizzOnline</h2>
                <p style="color: #64748b; font-size: 15px; line-height: 1.6; margin-bottom: 30px;">
                    Bạn đã yêu cầu đặt lại mật khẩu cho tài khoản <strong>${toEmail}</strong>. 
                    Nhấn vào nút bên dưới để tạo mật khẩu mới. Liên kết này sẽ hết hạn sau 30 phút.
                </p>
                <a href="${resetLink}" style="display: inline-block; padding: 14px 28px; background: linear-gradient(90deg, #3E65FE, #D23CFF); color: #fff; text-decoration: none; font-weight: 600; border-radius: 10px; font-size: 15px; box-shadow: 0 4px 12px rgba(62,101,254,0.3);">
                    Đặt lại mật khẩu
                </a>
                <p style="color: #94a3b8; font-size: 13px; margin-top: 30px; line-height: 1.5;">
                    Nếu bạn không yêu cầu đặt lại mật khẩu, xin vui lòng bỏ qua email này. Tài khoản của bạn vẫn an toàn.
                </p>
            </div>
        </div>
    `;

    const mailOptions = {
        from: '"QuizzOnline" <' + process.env.EMAIL_USER + '>',
        to: toEmail,
        subject: 'QuizzOnline - Đặt lại mật khẩu',
        html: htmlContent
    };

    return transporter.sendMail(mailOptions);
};

function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

const sendTeacherApprovalEmail = async ({
    toEmail,
    fullName,
    setPasswordUrl,
    loginUrl,
    institution,
    department,
    title,
}) => {
    const safeName = escapeHtml(fullName || 'Giảng viên');
    const safeEmail = escapeHtml(toEmail);
    const safeSetPasswordUrl = setPasswordUrl ? escapeHtml(setPasswordUrl) : null;
    const safeLoginUrl = escapeHtml(loginUrl || 'http://localhost:5173/teacher/login');
    const safeInstitution = escapeHtml(institution || 'Đơn vị đào tạo');
    const safeDepartment = escapeHtml(department || 'Bộ môn');
    const safeTitle = escapeHtml(title || 'Giảng viên');

    const passwordBlock = safeSetPasswordUrl
        ? `
            <div style="margin: 18px 0; padding: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; text-align: left;">
                <div style="font-size: 12px; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 10px;">Thông tin đăng nhập</div>
                <div style="font-size: 14px; color: #334155; line-height: 1.8;">
                    <div><strong>Email:</strong> ${safeEmail}</div>
                    <div>Vui lòng thiết lập mật khẩu đầu tiên bằng liên kết bên dưới. Liên kết này chỉ dùng một lần và có thời hạn.</div>
                </div>
            </div>
            <p style="color: #1d4ed8; background: #eff6ff; border: 1px solid #bfdbfe; padding: 12px 14px; border-radius: 10px; font-size: 13px; line-height: 1.6; margin: 0 0 24px;">
                Đây là bước bảo mật thay cho mật khẩu mặc định. Bạn sẽ tự đặt mật khẩu trước khi đăng nhập lần đầu.
            </p>
        `
        : `
            <div style="margin: 18px 0; padding: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; text-align: left;">
                <div style="font-size: 12px; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 10px;">Thông tin đăng nhập</div>
                <div style="font-size: 14px; color: #334155; line-height: 1.8;">
                    <div><strong>Email:</strong> ${safeEmail}</div>
                    <div>Tài khoản giảng viên đã tồn tại trước đó. Vui lòng dùng mật khẩu hiện tại hoặc chức năng quên mật khẩu nếu cần.</div>
                </div>
            </div>
        `;

    const htmlContent = `
        <div style="font-family: Inter, Arial, sans-serif; background: #f5f7fb; padding: 40px 20px;">
            <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 18px 45px rgba(15,23,42,0.08);">
                <div style="background: linear-gradient(135deg, #2563eb, #0f766e); padding: 28px 32px; color: #ffffff;">
                    <div style="font-size: 13px; font-weight: 800; opacity: .86; text-transform: uppercase; letter-spacing: .08em;">EZQuizzz Teacher Portal</div>
                    <h1 style="margin: 10px 0 0; font-size: 24px; line-height: 1.3;">Chào mừng ${safeName}</h1>
                </div>
                <div style="padding: 30px 32px;">
                    <p style="margin: 0 0 14px; color: #334155; font-size: 15px; line-height: 1.7;">
                        Yêu cầu trở thành giảng viên của bạn đã được phê duyệt. Tài khoản giảng viên trên hệ thống EZQuizzz hiện đã sẵn sàng để sử dụng.
                    </p>
                    <div style="display: grid; gap: 8px; margin: 18px 0; padding: 14px 16px; background: #ecfdf5; border: 1px solid #bbf7d0; border-radius: 12px; color: #065f46; font-size: 14px;">
                        <div><strong>Đơn vị:</strong> ${safeInstitution}</div>
                        <div><strong>Khoa/Bộ môn:</strong> ${safeDepartment}</div>
                        <div><strong>Chức danh:</strong> ${safeTitle}</div>
                    </div>
                    ${passwordBlock}
                    <div style="text-align: center; margin: 26px 0 18px;">
                        <a href="${safeSetPasswordUrl || safeLoginUrl}" style="display: inline-block; padding: 13px 24px; background: #2563eb; color: #ffffff; text-decoration: none; border-radius: 10px; font-size: 14px; font-weight: 800;">
                            ${safeSetPasswordUrl ? 'Thiết lập mật khẩu' : 'Đăng nhập trang giảng viên'}
                        </a>
                    </div>
                    <p style="margin: 22px 0 0; color: #64748b; font-size: 13px; line-height: 1.6;">
                        Sau khi đăng nhập, bạn có thể tạo ngân hàng câu hỏi, xây dựng bài thi, cấu hình thời gian làm bài và theo dõi kết quả học viên.
                    </p>
                </div>
            </div>
        </div>
    `;

    return transporter.sendMail({
        from: '"EZQuizzz" <' + process.env.EMAIL_USER + '>',
        to: toEmail,
        subject: 'EZQuizzz - Tài khoản giảng viên của bạn đã được phê duyệt',
        html: htmlContent,
    });
};

const sendTeacherRejectionEmail = async ({
    toEmail,
    fullName,
    reviewNote,
    institution,
    department,
    title,
}) => {
    const safeName = escapeHtml(fullName || 'Giảng viên');
    const safeEmail = escapeHtml(toEmail);
    const safeNote = escapeHtml(reviewNote || 'Thông tin đăng ký chưa đáp ứng điều kiện cấp tài khoản giảng viên.');
    const safeInstitution = escapeHtml(institution || 'Đơn vị đào tạo');
    const safeDepartment = escapeHtml(department || 'Bộ môn');
    const safeTitle = escapeHtml(title || 'Giảng viên');

    const htmlContent = `
        <div style="font-family: Inter, Arial, sans-serif; background: #f5f7fb; padding: 40px 20px;">
            <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 18px 45px rgba(15,23,42,0.08);">
                <div style="background: linear-gradient(135deg, #dc2626, #f97316); padding: 28px 32px; color: #ffffff;">
                    <div style="font-size: 13px; font-weight: 800; opacity: .86; text-transform: uppercase; letter-spacing: .08em;">EZQuizzz Teacher Portal</div>
                    <h1 style="margin: 10px 0 0; font-size: 24px; line-height: 1.3;">Thông báo kết quả yêu cầu giảng viên</h1>
                </div>
                <div style="padding: 30px 32px;">
                    <p style="margin: 0 0 14px; color: #334155; font-size: 15px; line-height: 1.7;">
                        Xin chào ${safeName}, yêu cầu cấp tài khoản giảng viên cho email <strong>${safeEmail}</strong> chưa được phê duyệt ở thời điểm này.
                    </p>
                    <div style="display: grid; gap: 8px; margin: 18px 0; padding: 14px 16px; background: #fff7ed; border: 1px solid #fed7aa; border-radius: 12px; color: #9a3412; font-size: 14px;">
                        <div><strong>Đơn vị:</strong> ${safeInstitution}</div>
                        <div><strong>Khoa/Bộ môn:</strong> ${safeDepartment}</div>
                        <div><strong>Chức danh:</strong> ${safeTitle}</div>
                    </div>
                    <div style="margin: 18px 0 24px; padding: 16px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 12px; color: #991b1b; font-size: 14px; line-height: 1.7;">
                        <strong>Lý do từ chối:</strong><br />
                        ${safeNote}
                    </div>
                    <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.6;">
                        Bạn có thể kiểm tra lại thông tin và gửi yêu cầu mới khi đã bổ sung đầy đủ hồ sơ cần thiết.
                    </p>
                </div>
            </div>
        </div>
    `;

    return transporter.sendMail({
        from: '"EZQuizzz" <' + process.env.EMAIL_USER + '>',
        to: toEmail,
        subject: 'EZQuizzz - Yêu cầu giảng viên chưa được phê duyệt',
        html: htmlContent,
    });
};

const sendTeacherVerificationCodeEmail = async ({ toEmail, code, expiresInMinutes = 10 }) => {
    const safeEmail = escapeHtml(toEmail);
    const safeCode = escapeHtml(code);

    const htmlContent = `
        <div style="font-family: Inter, Arial, sans-serif; background: #f5f7fb; padding: 36px 20px;">
            <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
                <div style="background: #0f766e; color: #ffffff; padding: 24px 28px;">
                    <div style="font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase;">EZQuizzz Teacher Verification</div>
                    <h1 style="margin: 8px 0 0; font-size: 22px;">Mã xác minh email công tác</h1>
                </div>
                <div style="padding: 28px;">
                    <p style="margin: 0 0 16px; color: #334155; font-size: 15px; line-height: 1.7;">
                        Bạn đang xác minh email công tác <strong>${safeEmail}</strong> để gửi hồ sơ giảng viên trên EZQuizzz.
                    </p>
                    <div style="margin: 20px 0; padding: 18px; background: #ecfdf5; border: 1px solid #bbf7d0; border-radius: 12px; text-align: center;">
                        <div style="color: #047857; font-size: 32px; font-weight: 900; letter-spacing: .22em; font-family: Consolas, monospace;">${safeCode}</div>
                    </div>
                    <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.6;">
                        Mã này hết hạn sau ${Number(expiresInMinutes) || 10} phút. Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.
                    </p>
                </div>
            </div>
        </div>
    `;

    return transporter.sendMail({
        from: '"EZQuizzz" <' + process.env.EMAIL_USER + '>',
        to: toEmail,
        subject: 'EZQuizzz - Mã xác minh email công tác',
        html: htmlContent,
    });
};

const sendTeacherRequestReceivedEmail = async ({ toEmail, fullName, verificationScore, verificationLevel }) => {
    const safeName = escapeHtml(fullName || 'Giảng viên');
    const levelLabel = verificationLevel === 'high' ? 'Cao' : verificationLevel === 'medium' ? 'Trung bình' : 'Thấp';

    const htmlContent = `
        <div style="font-family: Inter, Arial, sans-serif; background: #f5f7fb; padding: 36px 20px;">
            <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
                <div style="background: #2563eb; color: #ffffff; padding: 24px 28px;">
                    <div style="font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase;">EZQuizzz Teacher Portal</div>
                    <h1 style="margin: 8px 0 0; font-size: 22px;">Đã nhận hồ sơ xác minh</h1>
                </div>
                <div style="padding: 28px;">
                    <p style="margin: 0 0 14px; color: #334155; font-size: 15px; line-height: 1.7;">
                        Xin chào ${safeName}, hồ sơ xác minh giảng viên của bạn đã được gửi thành công. Hệ thống sẽ kiểm tra thông tin và phản hồi qua email công tác trong thời gian sớm nhất.
                    </p>
                    <div style="display: grid; gap: 8px; margin: 18px 0; padding: 14px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; color: #334155; font-size: 14px;">
                        <div><strong>Điểm xác thực:</strong> ${Number(verificationScore || 0)}/100</div>
                        <div><strong>Mức độ tin cậy:</strong> ${levelLabel}</div>
                    </div>
                    <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.6;">
                        Quản trị viên có thể duyệt, từ chối hoặc yêu cầu bổ sung thông tin nếu hồ sơ chưa đủ rõ ràng.
                    </p>
                </div>
            </div>
        </div>
    `;

    return transporter.sendMail({
        from: '"EZQuizzz" <' + process.env.EMAIL_USER + '>',
        to: toEmail,
        subject: 'EZQuizzz - Đã nhận hồ sơ xác minh giảng viên',
        html: htmlContent,
    });
};

const sendTeacherMoreInfoEmail = async ({
    toEmail,
    fullName,
    adminNote,
    institution,
    department,
    title,
}) => {
    const safeName = escapeHtml(fullName || 'Giảng viên');
    const safeNote = escapeHtml(adminNote || 'Vui lòng bổ sung thêm thông tin cho hồ sơ.');
    const safeInstitution = escapeHtml(institution || 'Đơn vị đào tạo');
    const safeDepartment = escapeHtml(department || 'Bộ môn');
    const safeTitle = escapeHtml(title || 'Giảng viên');

    const htmlContent = `
        <div style="font-family: Inter, Arial, sans-serif; background: #f5f7fb; padding: 36px 20px;">
            <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
                <div style="background: #b45309; color: #ffffff; padding: 24px 28px;">
                    <div style="font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase;">EZQuizzz Teacher Portal</div>
                    <h1 style="margin: 8px 0 0; font-size: 22px;">Cần bổ sung hồ sơ giảng viên</h1>
                </div>
                <div style="padding: 28px;">
                    <p style="margin: 0 0 14px; color: #334155; font-size: 15px; line-height: 1.7;">
                        Xin chào ${safeName}, quản trị viên cần bạn bổ sung thêm thông tin cho hồ sơ giảng viên.
                    </p>
                    <div style="display: grid; gap: 8px; margin: 18px 0; padding: 14px 16px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; color: #92400e; font-size: 14px;">
                        <div><strong>Đơn vị:</strong> ${safeInstitution}</div>
                        <div><strong>Khoa/Bộ môn:</strong> ${safeDepartment}</div>
                        <div><strong>Vị trí:</strong> ${safeTitle}</div>
                    </div>
                    <div style="margin: 18px 0 0; padding: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; color: #334155; font-size: 14px; line-height: 1.7;">
                        <strong>Nội dung cần bổ sung:</strong><br />${safeNote}
                    </div>
                </div>
            </div>
        </div>
    `;

    return transporter.sendMail({
        from: '"EZQuizzz" <' + process.env.EMAIL_USER + '>',
        to: toEmail,
        subject: 'EZQuizzz - Cần bổ sung hồ sơ xác minh giảng viên',
        html: htmlContent,
    });
};

module.exports = {
    sendResetEmail,
    sendTeacherApprovalEmail,
    sendTeacherRejectionEmail,
    sendTeacherVerificationCodeEmail,
    sendTeacherRequestReceivedEmail,
    sendTeacherMoreInfoEmail,
};
