const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const {
    cleanupQuizAttemptFixture,
    createAdditionalStudent,
    createQuizAttemptFixture,
} = require('./quizAttemptFixture');

function makeSuffix() {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
}

function signAccessToken(user, sessionId, roleClaim = user.role) {
    return jwt.sign(
        {
            id: user.id,
            email: user.email,
            role: roleClaim,
            sessionId,
            tokenVersion: 0,
        },
        process.env.JWT_SECRET,
        { expiresIn: '15m' }
    );
}

async function createUserWithSession(connection, role, suffix) {
    const email = `${role}-${suffix}@authorization.test`;
    const [userResult] = await connection.query(
        `INSERT INTO users (name, email, password, role, status, email_verified_at)
         VALUES (?, ?, NULL, ?, 'active', ?)`,
        [
            `Authorization ${role} ${suffix}`,
            email,
            role,
            role === 'teacher' ? new Date() : null,
        ]
    );
    const user = { id: userResult.insertId, email, role };
    const sessionId = crypto.randomUUID();
    const refreshHash = crypto.createHash('sha256').update(crypto.randomBytes(48)).digest('hex');

    await connection.query(
        `INSERT INTO auth_sessions
            (id, user_id, refresh_token_hash, token_version, expires_at)
         VALUES (?, ?, ?, 0, DATE_ADD(NOW(), INTERVAL 1 DAY))`,
        [sessionId, user.id, refreshHash]
    );

    return {
        ...user,
        sessionId,
        token: signAccessToken(user, sessionId),
    };
}

async function createAuthorizationFixture(pool, options = {}) {
    const fixture = await createQuizAttemptFixture(pool, options);
    const otherStudent = await createAdditionalStudent(pool, fixture);
    const suffix = makeSuffix();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();
        const otherTeacher = await createUserWithSession(connection, 'teacher', suffix);
        const admin = await createUserWithSession(connection, 'admin', suffix);

        const [attemptResult] = await connection.query(
            `INSERT INTO quiz_attempts (user_id, quiz_id, status)
             VALUES (?, ?, 'in_progress')`,
            [otherStudent.studentId, fixture.quizId]
        );
        const [notificationResult] = await connection.query(
            `INSERT INTO notifications (user_id, title, message, type)
             VALUES (?, 'Private notification', 'Only the owner may read this.', 'info')`,
            [otherStudent.studentId]
        );
        await connection.commit();

        const decodedStudentToken = jwt.decode(fixture.token);
        const spoofedTeacherToken = signAccessToken(
            {
                id: fixture.studentId,
                email: decodedStudentToken.email,
                role: 'student',
            },
            decodedStudentToken.sessionId,
            'teacher'
        );

        return {
            ...fixture,
            authorizationSuffix: suffix,
            otherStudentId: otherStudent.studentId,
            otherStudentToken: otherStudent.token,
            otherStudentAttemptId: attemptResult.insertId,
            otherTeacherId: otherTeacher.id,
            otherTeacherToken: otherTeacher.token,
            adminId: admin.id,
            adminToken: admin.token,
            notificationId: notificationResult.insertId,
            extraUserIds: [otherTeacher.id, admin.id],
            studentSessionId: decodedStudentToken.sessionId,
            spoofedTeacherToken,
        };
    } catch (error) {
        await connection.rollback();
        await cleanupQuizAttemptFixture(pool, fixture);
        throw error;
    } finally {
        connection.release();
    }
}

async function cleanupAuthorizationFixture(pool, fixture) {
    if (!fixture) return;

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        if (fixture.extraUserIds?.length) {
            await connection.query('DELETE FROM users WHERE id IN (?)', [fixture.extraUserIds]);
        }
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }

    await cleanupQuizAttemptFixture(pool, fixture);
}

module.exports = {
    cleanupAuthorizationFixture,
    createAuthorizationFixture,
};
