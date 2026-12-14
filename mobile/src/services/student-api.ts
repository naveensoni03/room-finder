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


export type ContactWallet = { credits: number; package_credits: number; package_price_rupees: number; purchase_enabled: boolean };
export const getContactWallet = () => studentRequest<ContactWallet>('student/contact-wallet/');
export const createContactPurchase = () => studentRequest<{ order_id: string; amount: number; currency: string; key_id: string; credits: number }>(
  'student/contact-purchases/create-order/', { method: 'POST', body: JSON.stringify({}) },
);
export const verifyContactPurchase = (payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
  studentRequest<{ success: boolean; credits_added: number; credits: number }>(
    'student/contact-purchases/verify/', { method: 'POST', body: JSON.stringify(payment) },
  );
export const unlockContact = (propertyId: number) => studentRequest<{ contact: string; credits: number; already_unlocked: boolean }>(
  `student/contacts/${propertyId}/unlock/`, { method: 'POST', body: JSON.stringify({}) },
);

export const reportFirstDeal = (propertyId: number, firstMonthRent: string) =>
  studentRequest<{ id: number; status: string; commission_amount: string; created: boolean }>(
    'student/deals/report/', { method: 'POST', body: JSON.stringify({ property_id: propertyId, first_month_rent: firstMonthRent }) },
  );
