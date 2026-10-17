/**
 * SQL Converter & Compatibility Layer for PostgreSQL 16
 *
 * Converts MySQL-style parameterized queries ('?' placeholders, backticks)
 * into PostgreSQL-style ('$1, $2', unquoted/double-quoted identifiers),
 * supports array expansion for `IN (?)` and bulk `VALUES ?`, appends `RETURNING id` on INSERTs,
 * preserves camelCase/cased aliases, and formats query results into MySQL-compatible `[rows, header]` shapes.
 */

const NO_ID_TABLES = new Set([
    'student_profiles',
    'teacher_profiles',
    'quiz_settings',
    'attempt_config_snapshots',
    'admin_two_factor',
    'schema_migrations',
    'component_clo_allocations',
    'question_clos',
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
                } else if (Array.isArray(currentParam[0])) {
                    // 2D Array: MySQL bulk insert pattern: `VALUES ?` with `[[r1_c1, r1_c2], [r2_c1, r2_c2]]`
                    const rowPlaceholders = [];
                    for (const row of currentParam) {
                        const colPlaceholders = [];
                        for (const val of row) {
                            newParamCount++;
                            colPlaceholders.push(`$${newParamCount}`);
                            newParams.push(val);
                        }
                        rowPlaceholders.push(`(${colPlaceholders.join(', ')})`);
                    }
                    resultSql += rowPlaceholders.join(', ');
                } else {
                    // 1D Array: `IN (?)` pattern: `WHERE id IN ($1, $2, ...)`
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

    // Convert MySQL session timezone query: SELECT @@session.time_zone -> SELECT '+00:00'
    let s = sql.replace(/@@session\.time_zone/gi, "'+00:00'");

    // Convert MySQL RAND() to PostgreSQL RANDOM()
    s = s.replace(/\bRAND\s*\(\s*\)/gi, 'RANDOM()');

    // Cast untyped parameter in IS NULL / IS NOT NULL: ? IS NULL -> CAST(? AS TEXT) IS NULL
    s = s.replace(/\?\s+IS\s+NULL/gi, 'CAST(? AS TEXT) IS NULL');
    s = s.replace(/\?\s+IS\s+NOT\s+NULL/gi, 'CAST(? AS TEXT) IS NOT NULL');

    // Auto-quote unquoted unit in TIMESTAMPDIFF: TIMESTAMPDIFF(SECOND, a, b) -> TIMESTAMPDIFF('SECOND', a, b)
    s = s.replace(/\bTIMESTAMPDIFF\s*\(\s*([A-Za-z]+)\s*,/gi, (match, unit) => {
        return `TIMESTAMPDIFF('${unit}',`;
    });

    // Auto-quote unquoted integer interval: INTERVAL 1 MONTH -> INTERVAL '1 MONTH'
    s = s.replace(/\bINTERVAL\s+(\d+)\s+([A-Za-z]+)\b(?!\s*')/gi, (match, num, unit) => {
        return `INTERVAL '${num} ${unit}'`;
    });

    // Convert MySQL AUTO_INCREMENT DDL patterns (for test fixtures / dynamic DDL)
    s = s.replace(/\b(?:INT|INTEGER|BIGINT)\s+AUTO_INCREMENT\s+PRIMARY\s+KEY\b/gi, 'SERIAL PRIMARY KEY');
    s = s.replace(/\bAUTO_INCREMENT\b/gi, '');

    // Convert INSERT IGNORE INTO -> INSERT INTO ... ON CONFLICT DO NOTHING
    if (/\bINSERT\s+IGNORE\s+INTO\b/i.test(s)) {
        s = s.replace(/\bINSERT\s+IGNORE\s+INTO\b/gi, 'INSERT INTO');
        if (!/\bON\s+CONFLICT\b/i.test(s)) {
            const trimmed = s.trim();
            const hasSemicolon = trimmed.endsWith(';');
            const base = hasSemicolon ? trimmed.slice(0, -1).trim() : trimmed;
            s = `${base} ON CONFLICT DO NOTHING${hasSemicolon ? ';' : ''}`;
        }
    }

    // Convert ON DUPLICATE KEY UPDATE for user_subscriptions and general patterns
    if (/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/i.test(s)) {
        s = s.replace(/\bVALUES\s*\(\s*([a-zA-Z0-9_]+)\s*\)/gi, 'EXCLUDED.$1');
        if (/INSERT\s+INTO\s+user_subscriptions\b/i.test(s)) {
            s = s.replace(/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/gi, 'ON CONFLICT (user_id) DO UPDATE SET');
        } else if (/INSERT\s+INTO\s+(?:student|teacher)_profiles\b/i.test(s)) {
            s = s.replace(/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/gi, 'ON CONFLICT (user_id) DO UPDATE SET');
        } else if (/INSERT\s+INTO\s+users\b/i.test(s)) {
            s = s.replace(/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/gi, 'ON CONFLICT (email) DO UPDATE SET');
        } else if (/INSERT\s+INTO\s+quiz_categories\b/i.test(s)) {
            s = s.replace(/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/gi, 'ON CONFLICT (slug) DO UPDATE SET');
        } else if (/INSERT\s+INTO\s+quiz_settings\b/i.test(s)) {
            s = s.replace(/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/gi, 'ON CONFLICT (quiz_id) DO UPDATE SET');
        } else if (/INSERT\s+INTO\s+quiz_questions\b/i.test(s)) {
            s = s.replace(/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/gi, 'ON CONFLICT (quiz_id, question_id) DO UPDATE SET');
        } else if (/INSERT\s+INTO\s+attempt_answers\b/i.test(s)) {
            s = s.replace(/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/gi, 'ON CONFLICT (attempt_id, question_id) DO UPDATE SET');
        }
    }

    // Convert UPDATE ... JOIN ... SET ... WHERE ... to PostgreSQL UPDATE ... SET ... FROM ... WHERE ...
    s = s.replace(
        /^\s*UPDATE\s+([a-zA-Z0-9_]+)\s+(?:AS\s+)?([a-zA-Z0-9_]+)\s+JOIN\s+([a-zA-Z0-9_]+)\s+(?:AS\s+)?([a-zA-Z0-9_]+)\s+ON\s+([\s\S]+?)\s+SET\s+([\s\S]+?)\s+WHERE\s+([\s\S]+)$/i,
        (match, targetTable, targetAlias, fromTable, fromAlias, onCond, setClause, whereCond) => {
            const cleanSet = setClause.replace(new RegExp(`\\b${targetAlias}\\.([a-zA-Z0-9_]+)\\s*=`, 'gi'), '$1 =');
            return `UPDATE ${targetTable} ${targetAlias} SET ${cleanSet} FROM ${fromTable} ${fromAlias} WHERE (${onCond.trim()}) AND (${whereCond.trim()})`;
        }
    );

    // Strip target table/alias in plain UPDATE table [alias] SET alias.column = ...
    s = s.replace(
        /^\s*UPDATE\s+([a-zA-Z0-9_]+)(?:\s+(?:AS\s+)?([a-zA-Z0-9_]+))?\s+SET\s+([\s\S]+)$/i,
        (match, targetTable, targetAlias, rest) => {
            const alias = targetAlias || targetTable;
            const cleanRest = rest.replace(new RegExp(`\\b${alias}\\.([a-zA-Z0-9_]+)\\s*=`, 'gi'), '$1 =');
            return `UPDATE ${targetTable}${targetAlias ? ` ${targetAlias}` : ''} SET ${cleanRest}`;
        }
    );

    // PostgreSQL requires FOR UPDATE OF <table> when query has outer joins
    if (/\b(?:LEFT|RIGHT)\s+(?:OUTER\s+)?JOIN\b/i.test(s) && /\bFOR\s+UPDATE\b/i.test(s) && !/\bFOR\s+UPDATE\s+OF\b/i.test(s)) {
        const fromMatch = s.match(/\bFROM\s+([a-zA-Z0-9_]+)(?:\s+(?:AS\s+)?([a-zA-Z0-9_]+))?\b/i);
        if (fromMatch) {
            const primaryAlias = fromMatch[2] || fromMatch[1];
            s = s.replace(/\bFOR\s+UPDATE\b/gi, `FOR UPDATE OF ${primaryAlias}`);
        }
    }

    return s;
}

function extractAliasMap(sql) {
    if (!sql || typeof sql !== 'string' || (!sql.includes('AS ') && !sql.includes('as '))) {
        return null;
    }
    const map = {};
    let found = false;
    const aliasRegex = /\bAS\s+([a-zA-Z0-9_]+)\b/gi;
    let match;
    while ((match = aliasRegex.exec(sql)) !== null) {
        const alias = match[1];
        if (/[A-Z]/.test(alias)) {
            map[alias.toLowerCase()] = alias;
            found = true;
        }
    }
    return found ? map : null;
}

function preparePostgresQuery(sql, params = []) {
    const normalizedSql = convertSqlDialect(sql);
    let { sql: convertedSql, params: convertedParams } = convertSqlPlaceholders(normalizedSql, params);
    const aliasMap = extractAliasMap(sql);

    if (shouldAppendReturningId(convertedSql)) {
        const trimmed = convertedSql.trim();
        const hasSemicolon = trimmed.endsWith(';');
        const base = hasSemicolon ? trimmed.slice(0, -1).trim() : trimmed;
        convertedSql = `${base} RETURNING id${hasSemicolon ? ';' : ''}`;
    }

    return { sql: convertedSql, params: convertedParams, aliasMap };
}

function formatPostgresResult(pgResult, aliasMap = null) {
    const rows = pgResult.rows || [];
    const rowCount = typeof pgResult.rowCount === 'number' ? pgResult.rowCount : rows.length;

    if (aliasMap && Object.keys(aliasMap).length > 0) {
        for (const row of rows) {
            if (row && typeof row === 'object') {
                for (const [lower, original] of Object.entries(aliasMap)) {
                    if (row[lower] !== undefined && row[original] === undefined) {
                        row[original] = row[lower];
                    }
                }
            }
        }
    }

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
    convertSqlDialect,
    extractAliasMap,
    preparePostgresQuery,
    formatPostgresResult,
};
