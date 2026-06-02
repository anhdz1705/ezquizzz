import { API_BASE_URL } from './apiConfig';

const API_URL = API_BASE_URL;

export async function submitContactMessage(payload) {
    const response = await fetch(`${API_URL}/contact`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(result.message || 'Không thể gửi thông tin liên hệ.');
    }

    return result;
}
