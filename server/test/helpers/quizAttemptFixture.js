const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');

function makeSuffix() {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
}

async function createQuizAttemptFixture(pool, options = {}) {
    const suffix = makeSuffix();
    const duration = Number(options.duration ?? 10);
    const maxAttempts = Number(options.maxAttempts ?? 3);
    const questionCount = Number(options.questionCount ?? 2);
    const optionCount = Number(options.optionCount ?? 2);

    if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 50) {
        throw new Error('Fixture questionCount must be an integer between 1 and 50.');
    }
    if (!Number.isInteger(optionCount) || optionCount < 2 || optionCount > 20) {
        throw new Error('Fixture optionCount must be an integer between 2 and 20.');
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [teacherResult] = await connection.query(
            `INSERT INTO users (name, email, password, role, status, email_verified_at)
             VALUES (?, ?, NULL, 'teacher', 'active', NOW())`,
            [`Integration Teacher ${suffix}`, `teacher-${suffix}@integration.test`]
        );
        const teacherId = teacherResult.insertId;

        const [studentResult] = await connection.query(
            `INSERT INTO users (name, email, password, role, status)
             VALUES (?, ?, NULL, 'student', 'active')`,
            [`Integration Student ${suffix}`, `student-${suffix}@integration.test`]
        );
        const studentId = studentResult.insertId;

        const [categoryResult] = await connection.query(
            `INSERT INTO quiz_categories (slug, name, scope, created_by, is_active)
             VALUES (?, ?, 'teacher', ?, TRUE)`,
            [`integration-${suffix}`, `Integration ${suffix}`, teacherId]
        );
        const categoryId = categoryResult.insertId;

        const [courseResult] = await connection.query(
            `INSERT INTO courses (code, name, created_by)
             VALUES (?, ?, ?)`,
            [`CRS-${suffix}`, `Course ${suffix}`, teacherId]
        );
        const courseId = courseResult.insertId;

        const [quizResult] = await connection.query(
            `INSERT INTO quizzes
                (title, description, category_id, course_id, question_count, duration, passing_score,
                 status, access_type, quiz_type, scope, created_by)
             VALUES (?, ?, ?, ?, ?, ?, 60, 'published', 'private', 'exam', 'class', ?)`,
            [
                `Integration Quiz ${suffix}`,
                'Quiz attempt integration fixture',
                categoryId,
                courseId,
                questionCount,
                duration,
                teacherId,
            ]
        );
        const quizId = quizResult.insertId;

        await connection.query(
            `INSERT INTO quiz_settings
                (quiz_id, max_attempts, shuffle_questions, shuffle_options,
                 show_result_after, show_explanation, anti_cheat_enabled)
             VALUES (?, ?, ?, ?, 'immediately', TRUE, FALSE)`,
            [quizId, maxAttempts, !!options.shuffleQuestions, !!options.shuffleOptions]
        );
        await connection.query(
            `INSERT INTO quiz_participants (quiz_id, student_id, joined_by, status)
             VALUES (?, ?, 'assigned', 'joined')`,
            [quizId, studentId]
        );

        const questions = [];
        for (let index = 1; index <= questionCount; index += 1) {
            const [questionResult] = await connection.query(
                `INSERT INTO questions
                    (content, category_id, course_id, difficulty, explanation, status, created_by)
                 VALUES (?, ?, ?, 'easy', ?, 'active', ?)`,
                [`Integration question ${index} ${suffix}`, categoryId, courseId, `Explanation ${index}`, teacherId]
            );
            const questionId = questionResult.insertId;

            const optionIds = [];
            for (let optionIndex = 1; optionIndex <= optionCount; optionIndex += 1) {
                const isCorrect = optionIndex === 1;
                const [optionResult] = await connection.query(
                    `INSERT INTO question_options
                        (question_id, option_text, is_correct, sort_order)
                     VALUES (?, ?, ?, ?)`,
                    [
                        questionId,
                        `${isCorrect ? 'Correct' : 'Incorrect'} ${index}.${optionIndex}`,
                        isCorrect,
                        optionIndex,
                    ]
                );
                optionIds.push(optionResult.insertId);
            }
            const correctOptionId = optionIds[0];
            const incorrectOptionId = optionIds[1];

            await connection.query(
                `INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
                 VALUES (?, ?, ?, 1)`,
                [quizId, questionId, index]
            );

            questions.push({ questionId, optionIds, correctOptionId, incorrectOptionId });
        }

        const teacherSessionId = crypto.randomUUID();
        const teacherRefreshHash = crypto.createHash('sha256').update(crypto.randomBytes(48)).digest('hex');
        await connection.query(
            `INSERT INTO auth_sessions
                (id, user_id, refresh_token_hash, token_version, expires_at)
             VALUES (?, ?, ?, 0, DATE_ADD(NOW(), INTERVAL 1 DAY))`,
            [teacherSessionId, teacherId, teacherRefreshHash]
        );

        const sessionId = crypto.randomUUID();
        const refreshHash = crypto.createHash('sha256').update(crypto.randomBytes(48)).digest('hex');
        await connection.query(
            `INSERT INTO auth_sessions
                (id, user_id, refresh_token_hash, token_version, expires_at)
             VALUES (?, ?, ?, 0, DATE_ADD(NOW(), INTERVAL 1 DAY))`,
            [sessionId, studentId, refreshHash]
        );

        await connection.commit();

        const token = jwt.sign(
            {
                id: studentId,
                email: `student-${suffix}@integration.test`,
                role: 'student',
                sessionId,
                tokenVersion: 0,
            },
            process.env.JWT_SECRET,
            { expiresIn: '15m' }
        );
        const teacherToken = jwt.sign(
            {
                id: teacherId,
                email: `teacher-${suffix}@integration.test`,
                role: 'teacher',
                sessionId: teacherSessionId,
                tokenVersion: 0,
            },
            process.env.JWT_SECRET,
            { expiresIn: '15m' }
        );

        return {
            suffix,
            teacherId,
            studentId,
            categoryId,
            courseId,
            quizId,
            questions,
            token,
            teacherToken,
            studentIds: [studentId],
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function createAdditionalStudent(pool, fixture) {
    const suffix = makeSuffix();
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [studentResult] = await connection.query(
            `INSERT INTO users (name, email, password, role, status)
             VALUES (?, ?, NULL, 'student', 'active')`,
            [`Integration Student ${suffix}`, `student-${suffix}@integration.test`]
        );
        const studentId = studentResult.insertId;

        await connection.query(
            `INSERT INTO quiz_participants (quiz_id, student_id, joined_by, status)
             VALUES (?, ?, 'assigned', 'joined')`,
            [fixture.quizId, studentId]
        );

        const sessionId = crypto.randomUUID();
        const refreshHash = crypto.createHash('sha256').update(crypto.randomBytes(48)).digest('hex');
        await connection.query(
            `INSERT INTO auth_sessions
                (id, user_id, refresh_token_hash, token_version, expires_at)
             VALUES (?, ?, ?, 0, DATE_ADD(NOW(), INTERVAL 1 DAY))`,
            [sessionId, studentId, refreshHash]
        );

        await connection.commit();

        fixture.studentIds = fixture.studentIds || [fixture.studentId];
        fixture.studentIds.push(studentId);

        const token = jwt.sign(
            {
                id: studentId,
                email: `student-${suffix}@integration.test`,
                role: 'student',
                sessionId,
                tokenVersion: 0,
            },
            process.env.JWT_SECRET,
            { expiresIn: '15m' }
        );

        return { studentId, token };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function cleanupQuizAttemptFixture(pool, fixture) {
    if (!fixture) return;

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        await connection.query('DELETE FROM quiz_attempts WHERE quiz_id = ?', [fixture.quizId]);
        await connection.query('DELETE FROM quizzes WHERE id = ?', [fixture.quizId]);
        await connection.query(
            'DELETE FROM questions WHERE id IN (?)',
            [fixture.questions.map((question) => question.questionId)]
        );
        await connection.query('DELETE FROM quiz_categories WHERE id = ?', [fixture.categoryId]);
        await connection.query(
            'DELETE FROM users WHERE id IN (?)',
            [[fixture.teacherId, ...(fixture.studentIds || [fixture.studentId])]]
        );
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = {
    cleanupQuizAttemptFixture,
    createAdditionalStudent,
    createQuizAttemptFixture,
};
