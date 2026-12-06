import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_BASE_URL } from './api';

const key = 'roomfinder.student.token';
export async function studentToken() {
  return Platform.OS === 'web' ? (typeof window === 'undefined' ? null : window.sessionStorage.getItem(key)) : SecureStore.getItemAsync(key);
}
async function saveToken(token: string | null) {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return;
    if (token) window.sessionStorage.setItem(key, token); else window.sessionStorage.removeItem(key);
  } else if (token) await SecureStore.setItemAsync(key, token); else await SecureStore.deleteItemAsync(key);
}
export async function studentRequest<T = any>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const token = authenticated ? await studentToken() : null;
  if (authenticated && !token) throw new Error('Sign in as a student to continue.');
  const response = await fetch(`${API_BASE_URL}/${path}`, { ...options, headers: {
    'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}), ...options.headers,
  } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) { await saveToken(null); throw new Error('Your session expired. Please sign in again.'); }
    const first = Object.values(data).find(Array.isArray) as string[] | undefined;
    throw new Error(data.error || data.detail || first?.[0] || `Request failed (${response.status})`);
  }
  return data as T;
}
export async function studentAuth(mode: 'login' | 'register', values: { email: string; password: string; name?: string }) {
  const data = await studentRequest(`student/${mode}/`, { method: 'POST', body: JSON.stringify(values) }, false);
  await saveToken(data.token);
  return data;
}
export async function studentLogout() {
  try { if (await studentToken()) await studentRequest('student/logout/', { method: 'POST' }); }
  finally { await saveToken(null); }
}
