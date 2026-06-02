import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/institutions`;

async function request(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(result.message || 'Khong the ket noi den may chu.');
    }
    return result;
}

function withQuery(endpoint, params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    const queryString = query.toString();
    return queryString ? `${endpoint}?${queryString}` : endpoint;
}

export function searchInstitutions(keyword = '', limit = 10) {
    return request(withQuery('/search', { keyword, limit }));
}

export function getInstitution(id) {
    return request(`/${id}`);
}

export function verifyInstitutionEmailDomain(institutionId, email) {
    return request('/verify-email-domain', {
        method: 'POST',
        body: JSON.stringify({ institutionId, email }),
    });
}

export function suggestInstitution(data) {
    return request('/suggest', {
        method: 'POST',
        body: JSON.stringify(data),
    });
}
