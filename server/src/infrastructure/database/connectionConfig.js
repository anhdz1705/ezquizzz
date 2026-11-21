const CLOUD_POSTGRES_HOST_PATTERN = /\.(neon\.tech|supabase\.co|supabase\.com|render\.com|aivencloud\.com)$/i;

function parseBooleanFlag(value) {
    if (value === undefined || value === null || value === '') return null;
    const normalized = String(value).trim().toLowerCase();
    if (['true', '1', 'yes', 'require', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'disable', 'off'].includes(normalized)) return false;
    return null;
}

function shouldEnableSsl(config = {}, env = process.env) {
    if (config && config.ssl !== undefined) {
        return config.ssl;
    }

    const explicitFlag = parseBooleanFlag(env.DB_SSL);
    if (explicitFlag === false) return false;
    if (explicitFlag === true) return { rejectUnauthorized: false };

    const urlStr = String(config.connectionString || env.DATABASE_URL || '').trim();
    if (urlStr) {
        try {
            const parsed = new URL(urlStr);
            const sslmode = String(parsed.searchParams.get('sslmode') || '').trim().toLowerCase();
            if (sslmode === 'disable') return false;
            if (sslmode && sslmode !== 'allow') return { rejectUnauthorized: false };
            if (CLOUD_POSTGRES_HOST_PATTERN.test(parsed.hostname)) {
                return { rejectUnauthorized: false };
            }
        } catch {
            // Fall through to host check below.
        }
    }

    const host = String(config.host || env.DB_HOST || '').trim();
    if (CLOUD_POSTGRES_HOST_PATTERN.test(host)) {
        return { rejectUnauthorized: false };
    }

    return false;
}

function isNeonPoolerHost(host = '') {
    return /-pooler\./i.test(String(host || ''));
}

function resolvePgConnectionConfig(env = process.env) {
    const databaseUrl = String(env.DATABASE_URL || '').trim();
    if (databaseUrl) {
        try {
            const parsed = new URL(databaseUrl);
            const host = parsed.hostname;
            const port = Number(parsed.port || 5432);
            const user = decodeURIComponent(parsed.username || '');
            const password = decodeURIComponent(parsed.password || '');
            const database = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
            return {
                host,
                port,
                user,
                password,
                database,
                ssl: shouldEnableSsl({ host, connectionString: databaseUrl }, env),
                isPooler: isNeonPoolerHost(host),
            };
        } catch {
            // Fall back to explicit DB_* variables if DATABASE_URL cannot be parsed.
        }
    }

    const host = String(env.DB_HOST || 'localhost').trim();
    const port = Number(env.DB_PORT || 5432);
    const user = String(env.DB_USER || 'postgres').trim();
    const password = env.DB_PASSWORD ?? '';
    const database = String(env.DB_NAME || '').trim();

    return {
        host,
        port,
        user,
        password,
        database,
        ssl: shouldEnableSsl({ host }, env),
        isPooler: isNeonPoolerHost(host),
    };
}

function buildPgClientOptions(config = {}, env = process.env) {
    const host = config.host || 'localhost';
    const ssl = shouldEnableSsl(config, env);
    const options = {
        host,
        port: Number(config.port || 5432),
        user: config.user || 'postgres',
        password: config.password ?? '',
        database: config.database,
    };

    if (ssl) {
        options.ssl = ssl;
    }

    // Neon PgBouncer pooler rejects the startup parameter "-c timezone=UTC".
    // Neon PostgreSQL instances already run in UTC by default.
    if (!config.isPooler && !isNeonPoolerHost(host)) {
        options.options = '-c timezone=UTC';
    }

    return options;
}

module.exports = {
    buildPgClientOptions,
    isNeonPoolerHost,
    resolvePgConnectionConfig,
    shouldEnableSsl,
};
