import axiosClient from './axiosClient';

const AUTH_STORAGE_KEY = 'banao_auth_user';

export async function getCurrentUser() {
  try {
    const response = await axiosClient.get('/api/auth/me');
    if (response.data && response.data.user) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(response.data.user));
      return response.data.user;
    }
  } catch (error) {
    if (error.response?.status === 401) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    }
    return null;
  }
  return null;
}

export function loginWithGoogle() {
  // Directly initiates the server-side Google OAuth 2.0 flow
  window.location.href = '/api/auth/google';
}

export async function logoutUser() {
  try {
    await axiosClient.post('/api/auth/logout');
  } catch (err) {
    // continue cleanup
  }
  localStorage.removeItem(AUTH_STORAGE_KEY);
}
