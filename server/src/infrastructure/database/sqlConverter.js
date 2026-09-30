/**
 * SQL Converter & Compatibility Layer for PostgreSQL 16
 *
 * Converts MySQL-style parameterized queries ('?' placeholders, backticks)
 * into PostgreSQL-style ('$1, $2', unquoted/double-quoted identifiers),
 * supports array expansion for `IN (?)`, appends `RETURNING id` on INSERTs,
 * and formats query results into MySQL-compatible `[rows, header]` shapes.
 */

const NO_ID_TABLES = new Set([
    'student_profiles',
    'teacher_profiles',
    'quiz_settings',
    'attempt_config_snapshots',
    'admin_two_factor',
    'schema_migrations',
]);

function convertSqlPlaceholders(sql, params = []) {
    if (!sql || typeof sql !== 'string') {
        return { sql, params: params || [] };
    }

    if (!sql.includes('?') && !sql.includes('`')) {
        return { sql, params: params || [] };
    }

    let paramIndex = 0;
    let newParamCount = 0;
    const newParams = [];
    let inSingleQuote = false;
    let inDoubleQuote = false;
    let resultSql = '';

    for (let i = 0; i < sql.length; i++) {
        const char = sql[i];
        const prevChar = i > 0 ? sql[i - 1] : null;

        if (char === "'" && prevChar !== '\\') {
            inSingleQuote = !inSingleQuote;
            resultSql += char;
        } else if (char === '"' && prevChar !== '\\') {
            inDoubleQuote = !inDoubleQuote;
            resultSql += char;
        } else if (char === '`' && !inSingleQuote) {
            // Strip MySQL backticks outside string literals
            continue;
        } else if (char === '?' && !inSingleQuote && !inDoubleQuote) {
            if (paramIndex >= params.length) {
                newParamCount++;
                resultSql += `$${newParamCount}`;
                continue;
            }

            const currentParam = params[paramIndex];
            paramIndex++;

            if (Array.isArray(currentParam)) {
                if (currentParam.length === 0) {
                    resultSql += 'NULL';
                } else {
                    const placeholders = [];
                    for (const item of currentParam) {
                        newParamCount++;
                        placeholders.push(`$${newParamCount}`);
                        newParams.push(item);
                    }
                    resultSql += placeholders.join(', ');
                }
            } else {
                newParamCount++;
                resultSql += `$${newParamCount}`;
                newParams.push(currentParam);
            }
        } else {
            resultSql += char;
        }
    }

    while (paramIndex < params.length) {
        newParams.push(params[paramIndex++]);
    }

    return { sql: resultSql, params: newParams };
}

function shouldAppendReturningId(sql) {
    const trimmed = sql.trim();
    if (!/^INSERT\s+INTO\s+/i.test(trimmed)) {
        return false;
    }
    if (/\bRETURNING\b/i.test(trimmed)) {
        return false;
    }
    const match = trimmed.match(/^INSERT\s+INTO\s+([`"a-zA-Z0-9_]+)/i);
    if (!match) return false;
    const table = match[1].replace(/[`"]/g, '').toLowerCase();
    return !NO_ID_TABLES.has(table);
}

function convertSqlDialect(sql) {
    if (!sql || typeof sql !== 'string') return sql;

    // Auto-quote unquoted unit in TIMESTAMPDIFF: TIMESTAMPDIFF(SECOND, a, b) -> TIMESTAMPDIFF('SECOND', a, b)
    let s = sql.replace(/\bTIMESTAMPDIFF\s*\(\s*([A-Za-z]+)\s*,/gi, (match, unit) => {
        return `TIMESTAMPDIFF('${unit}',`;
    });

    // Auto-quote unquoted integer interval: INTERVAL 1 MONTH -> INTERVAL '1 MONTH'
    s = s.replace(/\bINTERVAL\s+(\d+)\s+([A-Za-z]+)\b(?!\s*')/gi, (match, num, unit) => {
        return `INTERVAL '${num} ${unit}'`;
    });

    return s;
}

function preparePostgresQuery(sql, params = []) {
    const normalizedSql = convertSqlDialect(sql);
    let { sql: convertedSql, params: convertedParams } = convertSqlPlaceholders(normalizedSql, params);

    if (shouldAppendReturningId(convertedSql)) {
        const trimmed = convertedSql.trim();
        const hasSemicolon = trimmed.endsWith(';');
        const base = hasSemicolon ? trimmed.slice(0, -1).trim() : trimmed;
        convertedSql = `${base} RETURNING id${hasSemicolon ? ';' : ''}`;
    }

    return { sql: convertedSql, params: convertedParams };
}

function formatPostgresResult(pgResult) {
    const rows = pgResult.rows || [];
    const rowCount = typeof pgResult.rowCount === 'number' ? pgResult.rowCount : rows.length;

    let insertId = 0;
    if (rows.length > 0 && rows[0] && rows[0].id !== undefined) {
        insertId = Number(rows[0].id) || 0;
    }

    rows.insertId = insertId;
    rows.affectedRows = rowCount;
    rows.rowCount = rowCount;
    rows.fields = pgResult.fields || [];

    const header = {
        insertId,
        affectedRows: rowCount,
        rowCount,
        fields: pgResult.fields || [],
    };

    const tuple = [rows, header];
    tuple.rows = rows;
    tuple.insertId = insertId;
    tuple.affectedRows = rowCount;
    tuple.rowCount = rowCount;
    return tuple;
}

module.exports = {
    convertSqlPlaceholders,
    shouldAppendReturningId,
    preparePostgresQuery,
    formatPostgresResult,
};
