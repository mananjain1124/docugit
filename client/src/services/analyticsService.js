import api from './api';

export const analyticsService = {
  getWorkspaceAnalytics: () => api.get('/documents/analytics').then((r) => r.data),
};
