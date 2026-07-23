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
        `INSERT INTO users (name, email, password, role, status)
         VALUES (?, ?, NULL, ?, 'active')`,
        [`Authorization ${role} ${suffix}`, email, role]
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

async function createAuthorizationFixture(pool) {
    const fixture = await createQuizAttemptFixture(pool);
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
        const [requestResult] = await connection.query(
            `INSERT INTO teacher_requests (
                user_id, full_name, email, work_email, phone, institution,
                department, title, status, admin_note
             )
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'need_more_info', ?)`,
            [
                fixture.teacherId,
                `Integration Teacher ${fixture.suffix}`,
                `teacher-${fixture.suffix}@integration.test`,
                `teacher-${fixture.suffix}@integration.test`,
                '0900000000',
                'Authorization University',
                'Computer Science',
                'Lecturer',
                'Private review note',
            ]
        );
        const [institutionResult] = await connection.query(
            `INSERT INTO education_institutions (
                name, short_name, institution_code, type, province, website,
                email_domain, status, source, suggested_by_name,
                suggested_by_email, admin_note
             )
             VALUES (?, ?, ?, 'university', 'Ho Chi Minh City', ?, ?, 'active',
                     'internal_import', 'Private Suggester', 'private@authorization.test',
                     'Private admin note')`,
            [
                `Authorization University ${suffix}`,
                `AU-${suffix.slice(0, 6)}`,
                `AUTH-${suffix.slice(0, 8)}`,
                `https://university-${suffix}.test`,
                `university-${suffix}.test`,
            ]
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
            teacherRequestId: requestResult.insertId,
            institutionIds: [institutionResult.insertId],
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
        if (fixture.teacherRequestId) {
            await connection.query('DELETE FROM teacher_requests WHERE id = ?', [fixture.teacherRequestId]);
        }
        if (fixture.institutionIds?.length) {
            await connection.query(
                'DELETE FROM education_institutions WHERE id IN (?)',
                [fixture.institutionIds]
            );
        }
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
