export const API_BASE_URL = (
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    '/api'
).replace(/\/+$/, '');

export const BACKEND_BASE_URL = (
    import.meta.env.VITE_BACKEND_URL ||
    API_BASE_URL.replace(/\/api$/, '')
).replace(/\/+$/, '');

export function toBackendUrl(path) {
    if (!path) return null;
    if (/^https?:\/\//i.test(path)) return path;
    return `${BACKEND_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
