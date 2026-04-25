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

module.exports = { sendResetEmail };
