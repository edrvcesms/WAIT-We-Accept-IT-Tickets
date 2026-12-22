import axios from "axios";
import { useAuthStore } from "../store/authStore";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:8000",
  withCredentials: true, // send the session cookie
  withXSRFToken: true, // send the CSRF header across ports
  timeout: 10000,
  headers: { Accept: "application/json" },
});

export const getCsrfCookie = () => api.get("/sanctum/csrf-cookie");

api.interceptors.response.use(
  response => response,
  async error => {
    const config = error.config;
    const status = error.response?.status;

    // CSRF token expired: get a new one and retry once
    if (status === 419 && config && !config._retry) {
      config._retry = true;
      await getCsrfCookie();
      return api(config);
    }

    // Session expired
    if (status === 401) {
      useAuthStore.getState().clearAuthLocal();
    }

    return Promise.reject(error);
  }
);

declare module "axios" {
  export interface AxiosRequestConfig {
    _retry?: boolean;
  }
}