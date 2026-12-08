import api from './api';

export const mergeRequestService = {
  list: (docId, status = null) => {
    const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return api.get(`/documents/${docId}/merge-requests${qs}`).then((r) => r.data);
  },
  create: (docId, payload) =>
    api.post(`/documents/${docId}/merge-requests`, payload).then((r) => r.data),
  getDetail: (docId, mrId) =>
    api.get(`/documents/${docId}/merge-requests/${mrId}`).then((r) => r.data),
  review: (docId, mrId, payload) =>
    api.post(`/documents/${docId}/merge-requests/${mrId}/review`, payload).then((r) => r.data),
  merge: (docId, mrId, payload = {}) =>
    api.post(`/documents/${docId}/merge-requests/${mrId}/merge`, payload).then((r) => r.data),
  close: (docId, mrId) =>
    api.post(`/documents/${docId}/merge-requests/${mrId}/close`).then((r) => r.data),
};
