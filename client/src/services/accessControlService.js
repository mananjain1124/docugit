import api from './api';

export const accessControlService = {
  updateAccess: (docId, payload) =>
    api.post(`/documents/${docId}/access`, payload).then((r) => r.data),
  requestAccess: (docId, role = 'editor') =>
    api.post(`/documents/${docId}/request-access`, { role }).then((r) => r.data),
  getPendingRequests: () => api.get('/documents/access-requests/pending').then((r) => r.data),
  approveRequest: (requestId) =>
    api.post(`/documents/access-requests/${requestId}/approve`).then((r) => r.data),
  rejectRequest: (requestId) =>
    api.post(`/documents/access-requests/${requestId}/reject`).then((r) => r.data),
};
