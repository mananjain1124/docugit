import api from './api';

export const authService = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  getMe: () => api.get('/auth/me').then((r) => r.data),
  searchUsers: (q = '') =>
    api.get(`/auth/users${q ? `?q=${encodeURIComponent(q)}` : ''}`).then((r) => r.data),
};
