const test = require('node:test');
const assert = require('node:assert/strict');
const {
    convertSqlPlaceholders,
    preparePostgresQuery,
    formatPostgresResult,
    shouldAppendReturningId,
} = require('../../src/infrastructure/database/sqlConverter');

test('convertSqlPlaceholders: converts simple ? to $1, $2', () => {
    const input = 'SELECT id, name FROM users WHERE email = ? AND status = ?';
    const params = ['test@example.com', 'active'];
    const result = convertSqlPlaceholders(input, params);

    assert.equal(result.sql, 'SELECT id, name FROM users WHERE email = $1 AND status = $2');
    assert.deepEqual(result.params, ['test@example.com', 'active']);
});

test('convertSqlPlaceholders: strips backticks outside quotes', () => {
    const input = 'SELECT `id`, `name` FROM `users` WHERE `role` = ?';
    const params = ['teacher'];
    const result = convertSqlPlaceholders(input, params);

    assert.equal(result.sql, 'SELECT id, name FROM users WHERE role = $1');
    assert.deepEqual(result.params, ['teacher']);
});

test('convertSqlPlaceholders: preserves ? inside single-quoted string literal', () => {
    const input = "SELECT id FROM questions WHERE explanation = 'Why? Because!' AND status = ?";
    const params = ['active'];
    const result = convertSqlPlaceholders(input, params);

    assert.equal(result.sql, "SELECT id FROM questions WHERE explanation = 'Why? Because!' AND status = $1");
    assert.deepEqual(result.params, ['active']);
});

test('convertSqlPlaceholders: expands array in IN (?) clause', () => {
    const input = 'SELECT id, slug FROM quiz_categories WHERE slug IN (?) AND is_active = ?';
    const params = [['math', 'tech', 'science'], true];
    const result = convertSqlPlaceholders(input, params);

    assert.equal(result.sql, 'SELECT id, slug FROM quiz_categories WHERE slug IN ($1, $2, $3) AND is_active = $4');
    assert.deepEqual(result.params, ['math', 'tech', 'science', true]);
});

test('shouldAppendReturningId: appends to tables with id, skips tables without id', () => {
    assert.equal(shouldAppendReturningId('INSERT INTO users (name, email) VALUES (?, ?)'), true);
    assert.equal(shouldAppendReturningId('INSERT INTO `quizzes` (title) VALUES (?)'), true);
    assert.equal(shouldAppendReturningId('INSERT INTO quiz_settings (quiz_id) VALUES (?)'), false);
    assert.equal(shouldAppendReturningId('INSERT INTO student_profiles (user_id) VALUES (?)'), false);
    assert.equal(shouldAppendReturningId('INSERT INTO users (name) VALUES (?) RETURNING id'), false);
    assert.equal(shouldAppendReturningId('SELECT * FROM users'), false);
});

test('preparePostgresQuery: handles full insert with placeholders and RETURNING id', () => {
    const input = 'INSERT INTO `users` (`name`, `email`) VALUES (?, ?);';
    const params = ['Alice', 'alice@test.com'];
    const result = preparePostgresQuery(input, params);

    assert.equal(result.sql, 'INSERT INTO users (name, email) VALUES ($1, $2) RETURNING id;');
    assert.deepEqual(result.params, ['Alice', 'alice@test.com']);
});

test('formatPostgresResult: returns MySQL-compatible [rows, header] structure with insertId and affectedRows', () => {
    const pgResult = {
        rows: [{ id: 42, name: 'Alice' }],
        rowCount: 1,
        fields: [{ name: 'id' }, { name: 'name' }],
    };

    const formatted = formatPostgresResult(pgResult);
    assert.equal(Array.isArray(formatted), true);
    assert.equal(formatted.length, 2);

    // Destructuring: const [rows] = await db.query()
    const [rows, header] = formatted;
    assert.equal(Array.isArray(rows), true);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, 42);
    assert.equal(rows.insertId, 42);
    assert.equal(rows.affectedRows, 1);

    // Destructuring: const [result] = await db.query('INSERT...')
    assert.equal(header.insertId, 42);
    assert.equal(header.affectedRows, 1);
});

test('preparePostgresQuery: converts TIMESTAMPDIFF and unquoted INTERVAL to Postgres-compatible syntax', () => {
    const input = "SELECT TIMESTAMPDIFF(SECOND, started_at, NOW()) AS elapsed, DATE_ADD(created_at, INTERVAL 7 DAY) AS expiry FROM users WHERE id = ?";
    const result = preparePostgresQuery(input, [10]);

    assert.equal(
        result.sql,
        "SELECT TIMESTAMPDIFF('SECOND', started_at, NOW()) AS elapsed, DATE_ADD(created_at, INTERVAL '7 DAY') AS expiry FROM users WHERE id = $1"
    );
    assert.deepEqual(result.params, [10]);
});

