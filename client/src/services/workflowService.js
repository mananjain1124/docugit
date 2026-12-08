import api from './api';

export const workflowService = {
  getWorkflow: (docId) => api.get(`/documents/${docId}/workflow`).then((r) => r.data),
  transition: (docId, payload) =>
    api.post(`/documents/${docId}/workflow/transition`, payload).then((r) => r.data),
};
