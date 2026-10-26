const pool = require('../../src/infrastructure/database/pool');

async function runMigration() {
    console.log('Running Phase 3 database migration...');
    const connection = await pool.getConnection();
    try {
        await connection.query(`
            ALTER TABLE class_enrollments
            ADD COLUMN IF NOT EXISTS initial_password VARCHAR(100) DEFAULT NULL;
        `);
        console.log('Added initial_password to class_enrollments successfully.');
    } catch (err) {
        console.error('Migration error:', err);
        throw err;
    } finally {
        connection.release();
        await pool.end();
    }
}

runMigration().then(() => {
    console.log('Phase 3 Migration finished.');
    process.exit(0);
}).catch((err) => {
    console.error(err);
    process.exit(1);
});
