import { API_BASE_URL, request, withQuery } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/admin`;

const req = (endpoint, options = {}) => request(`${API_URL}${endpoint}`, {
    fallbackMessage: 'Không thể kết nối đến máy chủ.',
    requireToken: true,
    ...options,
});

export const getAdminCommunityContributions = (params = {}) => req(withQuery('/community-contributions', params));

export const getAdminCommunityContribution = (id) => req(`/community-contributions/${id}`);

export const approveAdminCommunityContribution = (id, adminNote = '', submissionVersion) => req(`/community-contributions/${id}/approve`, {
    method: 'PUT',
    body: JSON.stringify({ adminNote, submissionVersion }),
});

export const rejectAdminCommunityContribution = (id, adminNote) => req(`/community-contributions/${id}/reject`, {
    method: 'PUT',
    body: JSON.stringify({ adminNote }),
});
