import api from './api';

export const branchService = {
  list: (docId) => api.get(`/documents/${docId}/branches`).then((r) => r.data),
  create: (docId, payload) => api.post(`/documents/${docId}/branches`, payload).then((r) => r.data),
  get: (docId, branchName) =>
    api.get(`/documents/${docId}/branches/${encodeURIComponent(branchName)}`).then((r) => r.data),
  remove: (docId, branchName) =>
    api.delete(`/documents/${docId}/branches/${encodeURIComponent(branchName)}`).then((r) => r.data),
};
