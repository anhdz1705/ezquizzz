const db = require('../db');

async function migrate() {
    try {
        await db.query(`
            ALTER TABLE users 
            ADD COLUMN reset_token VARCHAR(255) NULL,
            ADD COLUMN reset_token_expiry DATETIME NULL;
        `);
        console.log('Columns reset_token and reset_token_expiry added to users table.');
    } catch (err) {
        if (err.code === 'ER_DUP_FIELDNAME') {
            console.log('Columns already exist.');
        } else {
            console.error('Migration error:', err);
        }
    } finally {
        process.exit(0);
    }
}
migrate();

