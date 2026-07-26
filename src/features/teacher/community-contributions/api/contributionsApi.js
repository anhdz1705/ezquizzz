import { API_BASE_URL, request } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

export const getCommunityContributions = () => request(`${API}/community-contributions`, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
});
