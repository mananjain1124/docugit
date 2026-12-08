import api from './api';

export const versionService = {
  createVersion: (docId, payload) =>
    api.post(`/documents/${docId}/version`, payload).then((r) => r.data),
  listVersions: (docId, page = 1, branch = null, limit = 50) => {
    const branchParam = branch ? `&branch=${encodeURIComponent(branch)}` : '';
    return api
      .get(`/documents/${docId}/versions?page=${page}&limit=${limit}${branchParam}`)
      .then((r) => r.data);
  },
  getVersion: (versionId) => api.get(`/versions/${versionId}`).then((r) => r.data),
  getDiff: (version1, version2) =>
    api.get(`/versions/diff?version1=${version1}&version2=${version2}`).then((r) => r.data),
  rollback: (versionId, branch = null) =>
    api.post(`/versions/${versionId}/rollback`, branch ? { branch } : {}).then((r) => r.data),
  approve: (versionId) => api.post(`/versions/${versionId}/approve`).then((r) => r.data),
};
