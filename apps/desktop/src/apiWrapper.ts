import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';

// Prefix API requests so they do not collide with browser routes on reload.
const base: AxiosInstance = axios.create({
  // Vite's development proxy strips /api. The packaged app is served by Fastify
  // on the same origin as its API and uses root-relative API routes directly.
  baseURL: import.meta.env.DEV ? '/api' : '/',
});

// Request interceptor adds JWT from localStorage (or any storage you prefer)
base.interceptors.request.use((config: AxiosRequestConfig) => {
  const token = localStorage.getItem('jwt');
  if (token) {
    config.headers = {
      ...config.headers,
      Authorization: `Bearer ${token}`,
    };
  }
  return config;
});

// Simple wrapper exposing the common HTTP verbs
export const api = {
  get: <T = any>(url: string, config?: AxiosRequestConfig) => base.get<T>(url, config),
  post: <T = any>(url: string, data?: any, config?: AxiosRequestConfig) => base.post<T>(url, data, config),
  put: <T = any>(url: string, data?: any, config?: AxiosRequestConfig) => base.put<T>(url, data, config),
  delete: <T = any>(url: string, config?: AxiosRequestConfig) => base.delete<T>(url, config),
};

export default api;
