import api from './api';

export const documentService = {
  create: (payload) => api.post('/documents', payload).then((r) => r.data),
  upload: (formData) => api.post('/documents/upload', formData).then((r) => r.data),
  listMy: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.status && filters.status !== 'all') params.set('status', filters.status);
    if (filters.tag && filters.tag !== 'all') params.set('tag', filters.tag);
    if (filters.role && filters.role !== 'all') params.set('role', filters.role);
    const qs = params.toString();
    return api.get(`/documents/my${qs ? `?${qs}` : ''}`).then((r) => r.data);
  },
  listPublic: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.status && filters.status !== 'all') params.set('status', filters.status);
    if (filters.tag && filters.tag !== 'all') params.set('tag', filters.tag);
    const qs = params.toString();
    return api.get(`/documents/public${qs ? `?${qs}` : ''}`).then((r) => r.data);
  },
  getById: (id) => api.get(`/documents/${id}`).then((r) => r.data),
  updateMetadata: (id, payload) => api.patch(`/documents/${id}`, payload).then((r) => r.data),
  getInsights: (id) => api.get(`/documents/${id}/insights`).then((r) => r.data),
  getAuditLog: (id, page = 1, limit = 50) =>
    api.get(`/documents/${id}/audit?page=${page}&limit=${limit}`).then((r) => r.data),
};
