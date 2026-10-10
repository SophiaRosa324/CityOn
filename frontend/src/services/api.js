import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});

// Attach token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ca_token');
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});

// Handle 401
api.interceptors.response.use(
  (r) => r,
  (error) => {
    const url = error.config?.url || '';
    const handledByAuthForm = /^\/auth\/(login|registro|google)(\/|$)/.test(url);
    if (error.response?.status === 401 && !handledByAuthForm) {
      localStorage.removeItem('ca_token');
      localStorage.removeItem('ca_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;