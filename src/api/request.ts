import axios, { isAxiosError } from 'axios';
import type { Response } from '@/typings/response';

export const API_BASE_URL = `${API_END_POINT}/api/v1`;

let redirectingToLogin = false;

export function redirectToLogin() {
  if (redirectingToLogin) return;
  redirectingToLogin = true;
  const redirectTo = window.location.pathname + window.location.search;
  window.location.href = `${API_BASE_URL}/auth/login?redirect_to=${encodeURIComponent(
    redirectTo
  )}`;
}

export const request = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

request.interceptors.response.use(
  (response) => {
    const body = response.data as Partial<Response<unknown>> | undefined;
    if (body && body.code === -2) {
      redirectToLogin();
      return Promise.reject(new Error('登录已过期，正在前往登录'));
    }
    return response;
  },
  (error: unknown) => {
    if (isAxiosError(error)) {
      const status = error.response?.status;
      const code = (error.response?.data as { code?: number } | undefined)?.code;
      if (status === 401 || code === -2) {
        redirectToLogin();
      }
    }
    return Promise.reject(error);
  }
);

export function isSuccessCode(code?: number): boolean {
  return code === 0 || code === 200;
}

export function extractErrorMessage(
  error: unknown,
  fallback = '请求失败，请稍后重试'
): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { data?: { msg?: string }; msg?: string; message?: string }
      | undefined;
    const serverMsg = data?.data?.msg || data?.msg || data?.message;
    if (serverMsg && typeof serverMsg === 'string') {
      return serverMsg;
    }
    if (error.code === 'ERR_CANCELED') {
      return '请求已取消';
    }
    if (error.code === 'ECONNABORTED' || error.message === 'Network Error') {
      return '网络连接异常，请检查网络后重试';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
