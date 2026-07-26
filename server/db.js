const mysql = require('mysql2/promise');
require('./src/config/env');

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

let closePromise;

async function checkDatabaseConnection() {
    const connection = await pool.getConnection();
    connection.release();
}

function closeDatabasePool() {
    if (!closePromise) {
        closePromise = pool.end();
    }
    return closePromise;
}

module.exports = pool;
module.exports.checkDatabaseConnection = checkDatabaseConnection;
module.exports.closeDatabasePool = closeDatabasePool;
