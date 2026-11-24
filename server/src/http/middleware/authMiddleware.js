const jwt = require('jsonwebtoken');
const db = require('../../infrastructure/database/pool');

exports.protect = async (req, res, next) => {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        return res.status(401).json({ message: 'Ban can dang nhap de truy cap.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded?.id || !decoded?.sessionId || decoded.tokenVersion === undefined) {
            return res.status(401).json({ message: 'Token khong hop le hoac da het han.' });
        }

        const [rows] = await db.query(
            `SELECT u.id, u.name, u.email, u.role, u.status, u.avatar, u.provider,
                    u.token_version, u.email_verified_at, u.must_change_password,
                    s.id AS session_id, s.token_version AS session_token_version,
                    s.expires_at, s.revoked_at
             FROM users u
             JOIN auth_sessions s ON s.user_id = u.id AND s.id = ?
             WHERE u.id = ?
             LIMIT 1`,
            [decoded.sessionId, decoded.id]
        );

        const session = rows[0];
        if (!session || session.revoked_at || new Date(session.expires_at).getTime() <= Date.now()) {
            return res.status(401).json({ message: 'Phiên đăng nhập đã hết hạn.' });
        }

        if (session.status !== 'active') {
            return res.status(403).json({ message: 'Tai khoan khong con hoat dong.' });
        }

        if (session.role === 'teacher' && !session.email_verified_at) {
            return res.status(403).json({
                code: 'EMAIL_VERIFICATION_REQUIRED',
                message: 'Vui long xac minh email de su dung Teacher Portal.',
            });
        }

        if (
            Number(session.token_version || 0) !== Number(decoded.tokenVersion || 0)
            || Number(session.session_token_version || 0) !== Number(session.token_version || 0)
        ) {
            return res.status(401).json({ message: 'Phien dang nhap da bi thu hoi.' });
        }

        if (
            Boolean(session.must_change_password)
            && !decoded.isExamBypass
            && !String(req.originalUrl || req.baseUrl || '').startsWith('/api/auth')
        ) {
            return res.status(403).json({
                code: 'PASSWORD_CHANGE_REQUIRED',
                message: 'Bạn cần đổi mật khẩu tạm thời lần đầu trước khi sử dụng hệ thống.',
            });
        }

        req.user = {
            id: session.id,
            name: session.name,
            email: session.email,
            role: session.role,
            avatar: session.avatar,
            provider: session.provider,
            emailVerified: Boolean(session.email_verified_at),
            sessionId: session.session_id,
        };
        next();
    } catch {
        return res.status(401).json({ message: 'Token khong hop le hoac da het han.' });
    }
};

exports.restrictTo = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Ban khong co quyen thuc hien hanh dong nay.' });
        }
        next();
    };
};
