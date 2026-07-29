const mysql = require('mysql2/promise');
require('../../config/env');

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    // All DATETIME values cross the mysql2 boundary as UTC. The connection
    // hook below also makes server-side NOW()/CURRENT_TIMESTAMP use UTC.
    timezone: 'Z',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

pool.on('connection', connection => {
    connection.query("SET time_zone = '+00:00'");
});

let closePromise;

async function checkDatabaseConnection() {
    await pool.query('SELECT 1 AS healthy, UTC_TIMESTAMP(3) AS serverTime');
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
