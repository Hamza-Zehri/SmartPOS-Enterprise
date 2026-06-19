import axios from 'axios';

let API_PORT = 4321;
let API_BASE = `http://127.0.0.1:${API_PORT}/api`;

// Get port from Electron if available
if (window.electronAPI) {
  window.electronAPI.getApiPort().then(port => {
    if (port) { API_PORT = port; API_BASE = `http://127.0.0.1:${port}/api`; api.defaults.baseURL = API_BASE; }
  });
}

const api = axios.create({ baseURL: API_BASE, timeout: 30000 });

// Auth token injection
api.interceptors.request.use(config => {
  const token = localStorage.getItem('smartpos_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('smartpos_token');
      localStorage.removeItem('smartpos_user');
      window.location.reload();
    }
    return Promise.reject(err);
  }
);

export default api;

// Helper: extract data or throw
export async function apiCall(promise) {
  const res = await promise;
  if (!res.data.success) throw new Error(res.data.error || 'Request failed');
  return res.data;
}
