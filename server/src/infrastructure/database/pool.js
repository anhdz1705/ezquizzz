const { Pool, types } = require('pg');
require('../../config/env');
const { preparePostgresQuery, formatPostgresResult } = require('./sqlConverter');
const { buildPgClientOptions, resolvePgConnectionConfig } = require('./connectionConfig');

// Parse BIGINT (oid 20) as Number for backward compatibility with mysql2
types.setTypeParser(20, (val) => (val === null ? null : parseInt(val, 10)));
// Parse NUMERIC/DECIMAL (oid 1700) as Float if valid
types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));

const resolvedDbConfig = resolvePgConnectionConfig(process.env);
const rawPool = new Pool({
    ...buildPgClientOptions({
        ...resolvedDbConfig,
        database: resolvedDbConfig.database || 'ezquizz',
    }, process.env),
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
});

function wrapClient(rawClient) {
    return {
        rawClient,
        async query(sql, params) {
            const { sql: preparedSql, params: preparedParams, aliasMap } = preparePostgresQuery(sql, params);
            const result = await rawClient.query(preparedSql, preparedParams);
            return formatPostgresResult(result, aliasMap);
        },
        async execute(sql, params) {
            return this.query(sql, params);
        },
        async beginTransaction() {
            await rawClient.query('BEGIN');
        },
        async commit() {
            await rawClient.query('COMMIT');
        },
        async rollback() {
            await rawClient.query('ROLLBACK');
        },
        release(destroy) {
            return rawClient.release(destroy);
        },
        async end() {
            return rawClient.release();
        },
    };
}

const pool = {
    rawPool,
    async query(sql, params) {
        const { sql: preparedSql, params: preparedParams, aliasMap } = preparePostgresQuery(sql, params);
        const result = await rawPool.query(preparedSql, preparedParams);
        return formatPostgresResult(result, aliasMap);
    },
    async getConnection() {
        const rawClient = await rawPool.connect();
        return wrapClient(rawClient);
    },
    on(event, listener) {
        rawPool.on(event, listener);
        return pool;
    },
    end() {
        return rawPool.end();
    },
};

let closePromise;

async function checkDatabaseConnection() {
    await pool.query('SELECT 1 AS healthy, (CURRENT_TIMESTAMP AT TIME ZONE \'UTC\') AS "serverTime"');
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
