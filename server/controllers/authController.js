const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../db');
const { sendResetEmail } = require('../mailer');
const { OAuth2Client } = require('google-auth-library');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Đăng nhập
exports.login = async (req, res, next) => {
    const { email, password } = req.body;
    try {
        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        if (rows.length === 0) {
            return res.status(401).json({ message: 'Email không tồn tại.' });
        }

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Mật khẩu không chính xác.' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: { id: user.id, name: user.name, email: user.email, role: user.role, avatar: user.avatar }
        });
    } catch (error) {
        next(error);
    }
};

// Đăng nhập bằng Google
exports.googleLogin = async (req, res, next) => {
    const { credential } = req.body;
    try {
        const ticket = await client.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        const { email, name, sub: google_id } = payload;

        const [existing] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        let user;

        if (existing.length > 0) {
            user = existing[0];
        } else {
            const [result] = await db.query(
                'INSERT INTO users (name, email, password, role, provider) VALUES (?, ?, ?, ?, ?)',
                [name, email, '', 'student', 'google']
            );
            user = { id: result.insertId, name, email, role: 'student', avatar: null };
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: { id: user.id, name: user.name, email: user.email, role: user.role, avatar: user.avatar || null }
        });
    } catch (error) {
        next(error);
    }
};

// Đăng ký Học viên
exports.register = async (req, res, next) => {
    const { name, email, password } = req.body;
    try {
        const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(400).json({ message: 'Email này đã được sử dụng.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const [result] = await db.query(
            'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
            [name, email, hashedPassword, 'student']
        );

        const token = jwt.sign(
            { id: result.insertId, email, role: 'student' },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.status(201).json({
            message: 'Đăng ký thành công',
            token,
            user: { id: result.insertId, name, email, role: 'student', avatar: null }
        });
    } catch (error) {
        next(error);
    }
};

// Quên mật khẩu
exports.forgotPassword = async (req, res, next) => {
    const { email } = req.body;
    try {
        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Không tìm thấy tài khoản với email này.' });
        }

        const user = rows[0];
        const resetToken = crypto.randomBytes(32).toString('hex');
        const tokenExpiry = new Date(Date.now() + 30 * 60000);

        await db.query('UPDATE users SET reset_token = ?, reset_token_expiry = ? WHERE id = ?', [resetToken, tokenExpiry, user.id]);

        const resetLink = `http://localhost:5173/reset-password?token=${resetToken}`;
        await sendResetEmail(email, resetLink);

        res.json({ message: 'Liên kết đặt lại mật khẩu đã được gửi đến email của bạn.' });
    } catch (error) {
        next(error);
    }
};

// �?ặt lại mật khẩu
exports.resetPassword = async (req, res, next) => {
    const { token, newPassword } = req.body;
    try {
        const [rows] = await db.query('SELECT * FROM users WHERE reset_token = ? AND reset_token_expiry > NOW()', [token]);
        if (rows.length === 0) {
            return res.status(400).json({ message: 'Liên kết đã hết hạn hoặc không hợp lệ.' });
        }

        const user = rows[0];
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await db.query('UPDATE users SET password = ?, reset_token = NULL, reset_token_expiry = NULL WHERE id = ?', [hashedPassword, user.id]);

        res.json({ message: '�?ặt lại mật khẩu thành công.' });
    } catch (error) {
        next(error);
    }
};




