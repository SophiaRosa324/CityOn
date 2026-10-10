import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') || "/api";
const API_FALLBACK_URL = import.meta.env.VITE_API_FALLBACK_URL?.trim().replace(/\/+$/, '');
let activeApiUrl = API_URL;

const api = axios.create({
  baseURL: activeApiUrl,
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
    const config = error.config;
    const unavailable = !error.response || [502, 503, 504].includes(error.response.status);
    const failedOverPrimary = config?.baseURL === API_URL;

    if (
      API_FALLBACK_URL &&
      API_FALLBACK_URL !== API_URL &&
      failedOverPrimary &&
      unavailable &&
      config &&
      !config._fallbackAttempted
    ) {
      activeApiUrl = API_FALLBACK_URL;
      api.defaults.baseURL = API_FALLBACK_URL;

      const method = (config.method || 'get').toLowerCase();
      if (method === 'get' || method === 'head') {
        config.baseURL = API_FALLBACK_URL;
        config._fallbackAttempted = true;
        return api.request(config);
      }
      // Do not replay writes: the primary may have committed before the failure.
    }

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