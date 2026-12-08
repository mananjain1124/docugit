import api from './api';

export const commentService = {
  list: (docId, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return api.get(`/documents/${docId}/comments${qs ? `?${qs}` : ''}`).then((r) => r.data);
  },
  create: (docId, payload) => api.post(`/documents/${docId}/comments`, payload).then((r) => r.data),
  toggleResolve: (docId, commentId) =>
    api.patch(`/documents/${docId}/comments/${commentId}/resolve`).then((r) => r.data),
};
