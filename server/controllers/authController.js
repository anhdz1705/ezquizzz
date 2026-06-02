const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../db');
const { sendResetEmail } = require('../mailer');
const { OAuth2Client } = require('google-auth-library');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const TEACHER_DEFAULT_PASSWORD = 'Teacher@123';
const FRONTEND_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');

// Đăng nhập
exports.login = async (req, res, next) => {
    const { email, password } = req.body;
    try {
        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        if (rows.length === 0) {
            return res.status(401).json({ message: 'Email không tồn tại.' });
        }

        const user = rows[0];

        if (user.status === 'locked') {
            return res.status(403).json({ message: 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.' });
        }
        if (user.status === 'inactive') {
            return res.status(403).json({ message: 'Tài khoản chưa được kích hoạt.' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Mật khẩu không chính xác.' });
        }

        await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

        const isDefaultPassword = user.role === 'teacher' && user.password
            ? await bcrypt.compare(TEACHER_DEFAULT_PASSWORD, user.password)
            : false;

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: { id: user.id, name: user.name, email: user.email, role: user.role, avatar: user.avatar, isDefaultPassword }
        });
    } catch (error) {
        next(error);
    }
};

// Đăng nhập bằng Google
exports.googleLogin = async (req, res, next) => {
    const { credential } = req.body;
    try {
        let email, name, google_id;

        // Nếu credential là JWT (idToken)
        if (credential && credential.split('.').length === 3) {
            const ticket = await client.verifyIdToken({
                idToken: credential,
                audience: process.env.GOOGLE_CLIENT_ID,
            });
            const payload = ticket.getPayload();
            email = payload.email;
            name = payload.name;
            google_id = payload.sub;
        } else {
            // Nếu credential là access_token từ useGoogleLogin hook
            const https = require('https');
            const payload = await new Promise((resolve, reject) => {
                const request = https.request('https://www.googleapis.com/oauth2/v3/userinfo', {
                    headers: { 'Authorization': `Bearer ${credential}` }
                }, (response) => {
                    let data = '';
                    response.on('data', chunk => data += chunk);
                    response.on('end', () => {
                        if (response.statusCode === 200) {
                            resolve(JSON.parse(data));
                        } else {
                            reject(new Error('Token Google không hợp lệ'));
                        }
                    });
                });
                request.on('error', reject);
                request.end();
            });
            email = payload.email;
            name = payload.name;
            google_id = payload.sub;
        }

        const [existing] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        let user;
        let isDefaultPassword = false;

        console.log('Google Login Debug - Email:', email);
        console.log('Existing users found:', existing.length);

        if (existing.length > 0) {
            user = existing[0];
            console.log('User password in DB:', user.password ? 'Has value' : 'Empty/Null');
            
            if (!user.password || user.password === '') {
                console.log('Updating password to default 12345678...');
                const hashedPassword = await bcrypt.hash('12345678', 10);
                await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, user.id]);
                isDefaultPassword = true;
                console.log('Password updated successfully.');
            } else {
                isDefaultPassword = await bcrypt.compare('12345678', user.password);
                console.log('Is using default password:', isDefaultPassword);
            }
        } else {
            console.log('Creating new user with default password...');
            const hashedPassword = await bcrypt.hash('12345678', 10);
            const [result] = await db.query(
                'INSERT INTO users (name, email, password, role, provider) VALUES (?, ?, ?, ?, ?)',
                [name, email, hashedPassword, 'student', 'google']
            );
            user = { id: result.insertId, name, email, role: 'student', avatar: null };
            isDefaultPassword = true;
            console.log('New user created with ID:', result.insertId);
        }

        if (user.status === 'locked') {
            return res.status(403).json({ message: 'Tài khoản đã bị khóa.' });
        }

        await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: { 
                id: user.id, 
                name: user.name, 
                email: user.email, 
                role: user.role, 
                avatar: user.avatar || null,
                isDefaultPassword
            }
        });
    } catch (error) {
        console.error('Google Login Error:', error);
        res.status(401).json({ message: 'Xác thực Google thất bại.' });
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

        const resetLink = `${FRONTEND_URL}/reset-password?token=${resetToken}`;
        await sendResetEmail(email, resetLink);

        res.json({ message: 'Liên kết đặt lại mật khẩu đã được gửi đến email của bạn.' });
    } catch (error) {
        next(error);
    }
};

// Đặt lại mật khẩu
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

        res.json({ message: 'Đặt lại mật khẩu thành công.' });
    } catch (error) {
        next(error);
    }
};
