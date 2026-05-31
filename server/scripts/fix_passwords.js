const db = require('../db');
const bcrypt = require('bcryptjs');

async function fixPasswords() {
    try {
        const salt = await bcrypt.genSalt(10);
        const adminHash = await bcrypt.hash('admin123', salt);
        const teacherHash = await bcrypt.hash('teacher123', salt);

        await db.query('UPDATE users SET password = ? WHERE role = "admin"', [adminHash]);
        await db.query('UPDATE users SET password = ? WHERE role = "teacher"', [teacherHash]);

        console.log('Successfully updated passwords for admin and teacher.');
    } catch (err) {
        console.error('Error updating passwords:', err);
    } finally {
        process.exit(0);
    }
}

fixPasswords();

