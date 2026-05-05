const db = require('../db');
const bcrypt = require('bcryptjs');

// Submit a teacher request
exports.submitRequest = async (req, res, next) => {
    const { full_name, email, phone, institution, department, title, employee_id, reason } = req.body;
    
    try {
        const [existingUsers] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existingUsers.length > 0) return res.status(400).json({ message: 'Email này đã tồn tại trong hệ thống.' });
        
        const [existingReqs] = await db.query('SELECT id FROM teacher_requests WHERE email = ? AND status = "pending"', [email]);
        if (existingReqs.length > 0) return res.status(400).json({ message: 'Bạn đã gửi yêu cầu trước đó, vui lòng chờ duyệt.' });

        await db.query(
            `INSERT INTO teacher_requests (full_name, email, phone, institution, department, title, employee_id, reason)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [full_name, email, phone || null, institution, department, title, employee_id || null, reason || null]
        );

        res.status(201).json({ message: 'Yêu cầu của bạn đã được gửi. Quản trị viên sẽ xem xét và liên hệ.' });
    } catch (error) {
        next(error);
    }
};

// Get all requests (Admin only)
exports.getAllRequests = async (req, res, next) => {
    try {
        const [rows] = await db.query('SELECT * FROM teacher_requests ORDER BY submitted_at DESC');
        res.json(rows);
    } catch (error) {
        next(error);
    }
};

// Approve a request
exports.approveRequest = async (req, res, next) => {
    const { id } = req.params;
    try {
        const [reqRows] = await db.query('SELECT * FROM teacher_requests WHERE id = ?', [id]);
        if (reqRows.length === 0) return res.status(404).json({ message: 'Không tìm thấy yêu cầu.' });
        const request = reqRows[0];
        
        if (request.status !== 'pending') return res.status(400).json({ message: 'Yêu cầu này đã được xử lý.' });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash('Teacher@123', salt);
        
        const [userResult] = await db.query(
            'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
            [request.full_name, request.email, hashedPassword, 'teacher']
        );

        // Create teacher profile
        await db.query(
            `INSERT INTO teacher_profiles (user_id, phone, institution, department, title, employee_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [userResult.insertId, request.phone, request.institution, request.department, request.title, request.employee_id]
        );

        const reviewedBy = req.user?.id || null;
        await db.query(
            'UPDATE teacher_requests SET status = "approved", reviewed_by = ?, reviewed_at = NOW() WHERE id = ?',
            [reviewedBy, id]
        );

        res.json({ message: 'Đã duyệt yêu cầu thành công. Tài khoản giảng viên đã được tạo.' });
    } catch (error) {
        next(error);
    }
};

// Reject a request
exports.rejectRequest = async (req, res, next) => {
    const { id } = req.params;
    const { review_note } = req.body || {};
    try {
        const reviewedBy = req.user?.id || null;
        await db.query(
            'UPDATE teacher_requests SET status = "rejected", review_note = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?',
            [review_note || null, reviewedBy, id]
        );
        res.json({ message: 'Đã từ chối yêu cầu.' });
    } catch (error) {
        next(error);
    }
};
