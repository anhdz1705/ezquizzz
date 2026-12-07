const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const {
    createTestPool,
    runDatabaseMigration,
} = require('../helpers/testDatabase');

let pool;

before(() => {
    pool = createTestPool();
});

after(async () => {
    if (pool) {
        await pool.query("ALTER TABLE teacher_profiles ADD COLUMN IF NOT EXISTS department VARCHAR(150) DEFAULT NULL");
        await pool.end();
    }
});

test('removal migration drops legacy schema and is idempotent', async () => {
    await pool.query(`
        CREATE TABLE teacher_requests (
            id INT AUTO_INCREMENT PRIMARY KEY,
            reviewed_by INT NULL,
            FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
        )
    `);
    await pool.query(`
        CREATE TABLE teacher_email_verifications (
            id INT AUTO_INCREMENT PRIMARY KEY,
            email VARCHAR(255) NOT NULL
        )
    `);
    await pool.query(`
        CREATE TABLE institution_domains (
            id INT AUTO_INCREMENT PRIMARY KEY,
            domain VARCHAR(255) NOT NULL
        )
    `);
    await pool.query(`
        CREATE TABLE education_institutions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL
        )
    `);
    await pool.query("ALTER TABLE teacher_profiles DROP COLUMN IF EXISTS department");
    await pool.query(`
        ALTER TABLE teacher_profiles
            ADD COLUMN institution VARCHAR(255) NULL,
            ADD COLUMN department VARCHAR(255) NULL,
            ADD COLUMN title VARCHAR(255) NULL,
            ADD COLUMN employee_id VARCHAR(100) NULL,
            ADD COLUMN specialization VARCHAR(255) NULL
    `);
    const [userResult] = await pool.query(`
        INSERT INTO users (name, email, role, status)
        VALUES ('Legacy notification owner', 'legacy-notification@migration.test', 'teacher', 'active')
    `);
    await pool.query(
        `INSERT INTO notifications (user_id, title, message, type, link)
         VALUES
            (?, 'Legacy request', 'Retired workflow', 'system', '/admin/dashboard?tab=requests'),
            (?, 'Keep me', 'Unrelated notification', 'info', '/teacher/dashboard?tab=billing')`,
        [userResult.insertId, userResult.insertId]
    );
    await pool.query(
        `INSERT INTO activity_logs (user_id, action, target_type, target_id)
         VALUES
            (?, 'teacher_request_approved', 'teacher_request', 1),
            (?, 'user_updated', 'user', ?)`,
        [userResult.insertId, userResult.insertId, userResult.insertId]
    );

    await runDatabaseMigration('migrate_remove_teacher_verification_institution.sql');
    await runDatabaseMigration('migrate_remove_teacher_verification_institution.sql');

    const [legacyTables] = await pool.query(`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = DATABASE()
          AND table_name IN (
              'teacher_requests',
              'teacher_email_verifications',
              'institution_domains',
              'education_institutions'
          )
    `);
    assert.equal(legacyTables.length, 0);

    const [legacyColumns] = await pool.query(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'teacher_profiles'
          AND column_name IN (
              'institution',
              'department',
              'title',
              'employee_id',
              'specialization'
          )
    `);
    assert.equal(legacyColumns.length, 0);

    const [verificationColumns] = await pool.query(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'users'
          AND column_name IN (
              'email_verified_at',
              'email_verification_token_hash',
              'email_verification_expires_at'
          )
    `);
    assert.equal(verificationColumns.length, 3);

    const [notifications] = await pool.query(
        'SELECT link FROM notifications WHERE user_id = ? ORDER BY id',
        [userResult.insertId]
    );
    assert.deepEqual(
        notifications.map((row) => row.link),
        ['/teacher/dashboard?tab=billing']
    );

    const [activities] = await pool.query(
        'SELECT action FROM activity_logs WHERE user_id = ? ORDER BY id',
        [userResult.insertId]
    );
    assert.deepEqual(
        activities.map((row) => row.action),
        ['user_updated']
    );
});
