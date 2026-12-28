import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_BASE_URL } from './api';

const tokenKey = 'roomfinder.owner.token';

export type OwnerAccount = {
  name: string;
  phone: string;
  phone_verified: boolean;
};

export type OwnerListing = {
  furnished: boolean;
  meals_included: boolean;
  sharing: string;
  college_name: string;
  college_distance_km: string | null;
  latitude: string | null;
  longitude: string | null;
  moderation_status: string;
  moderation_note: string;
  id: number;
  title: string;
  location: string;
  price: string;
  deposit: string;
  category: number;
  category_name: string;
  image_url: string;
  description: string;
  rules: string;
  is_available: boolean;
  availability_updated_at: string | null;
  availability_freshness: string;
  missing_details: string[];
  open_reports_count: number;
  move_in_fee: string;
  move_in_total: string;
  amenities: { id: number; name: string }[];
  photos: { id: number; image_url: string; position: number }[];
};

export type ListingInput = {
  furnished?: boolean;
  meals_included?: boolean;
  sharing?: string;
  college_name?: string;
  college_distance_km?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  title: string;
  location: string;
  price: string;
  deposit: string;
  move_in_fee?: string;
  category: number;
  image_url: string;
  description: string;
  rules: string;
  is_available: boolean;
  amenity_ids: number[];
  photo_urls: string[];
};

async function getToken() {
  if (Platform.OS === 'web') return typeof window === 'undefined' ? null : window.sessionStorage.getItem(tokenKey);
  return SecureStore.getItemAsync(tokenKey);
}

async function setToken(token: string | null) {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return;
    if (token) window.sessionStorage.setItem(tokenKey, token);
    else window.sessionStorage.removeItem(tokenKey);
    return;
  }
  if (token) await SecureStore.setItemAsync(tokenKey, token);
  else await SecureStore.deleteItemAsync(tokenKey);
}

async function request<T>(path: string, options: RequestInit = {}, authenticated = false): Promise<T> {
  const token = authenticated ? await getToken() : null;
  if (authenticated && !token) throw new Error('Owner sign-in required.');
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/owner/${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Token ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Server se connect nahi ho pa raha. Internet connection check karke dobara try karein.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 429) {
      throw new Error('Too many attempts. Please wait before trying again.');
    }
    const firstFieldError = Object.values(data).find(value => Array.isArray(value)) as string[] | undefined;
    throw new Error(data.error || firstFieldError?.[0] || `Request failed (${response.status})`);
  }
  return data as T;
}

export async function ownerRegister(name: string, phone: string, password: string) {
  const data = await request<OwnerAccount & { token: string }>('register/', {
    method: 'POST', body: JSON.stringify({ name, phone, password }),
  });
  await setToken(data.token);
  return data;
}

export async function ownerLogin(phone: string, password: string) {
  const data = await request<OwnerAccount & { token: string }>('login/', {
    method: 'POST', body: JSON.stringify({ phone, password }),
  });
  await setToken(data.token);
  return data;
}

export const ownerMe = () => request<OwnerAccount>('me/', {}, true);
export const ownerListings = () => request<OwnerListing[]>('properties/', {}, true);
export const ownerListing = (id: number) => request<OwnerListing>(`properties/${id}/`, {}, true);
export const createOwnerListing = (input: ListingInput) => request<OwnerListing>('properties/', {
  method: 'POST', body: JSON.stringify(input),
}, true);
export const updateOwnerListing = (id: number, input: Partial<ListingInput>) => request<OwnerListing>(`properties/${id}/`, {
  method: 'PATCH', body: JSON.stringify(input),
}, true);
export const deleteOwnerListing = (id: number) => request<void>(`properties/${id}/`, {
  method: 'DELETE',
}, true);

export async function ownerLogout() {
  try {
    if (await getToken()) await request('logout/', { method: 'POST' }, true);
  } finally {
    await setToken(null);
  }
}

export const clearOwnerSession = () => setToken(null);
export { request as ownerRequest };

export async function uploadOwnerPhoto(asset: { uri: string; mimeType?: string; fileName?: string | null; file?: File }) {
  const token = await getToken();
  if (!token) throw new Error('Owner sign-in required.');
  const form = new FormData();
  if (Platform.OS === 'web' && asset.file) form.append('photo', asset.file);
  else form.append('photo', { uri: asset.uri, name: asset.fileName || 'room.jpg', type: asset.mimeType || 'image/jpeg' } as unknown as Blob);
  const response = await fetch(`${API_BASE_URL}/owner/photos/`, { method: 'POST', headers: { Authorization: `Token ${token}` }, body: form });
  const data = await response.json();
  if (!response.ok) throw new Error(data.photo?.[0] || data.detail || 'Photo upload failed.');
  return data.image_url as string;
}


export type OwnerCommissionDeal = { id: number; property_title: string; student_name: string; first_month_rent: string; commission_amount: string; status: 'reported' | 'confirmed' | 'disputed' | 'paid' };
export const ownerCommissionAgreement = () => request<{ accepted: boolean; version: string }>('commission-agreement/', {}, true);
export const acceptOwnerCommissionTerms = () => request<{ accepted: boolean; version: string }>('commission-agreement/', { method: 'POST', body: JSON.stringify({}) }, true);
export const ownerCommissionDeals = () => request<OwnerCommissionDeal[]>('commission-deals/', {}, true);
export const confirmOwnerCommissionDeal = (id: number) => request(`commission-deals/${id}/confirm/`, { method: 'POST', body: JSON.stringify({}) }, true);
export const createOwnerCommissionOrder = (id: number) => request<{ order_id: string; amount: number; currency: string; key_id: string }>(`commission-deals/${id}/create-order/`, { method: 'POST', body: JSON.stringify({}) }, true);
export const verifyOwnerCommissionPayment = (id: number, payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => request(`commission-deals/${id}/verify/`, { method: 'POST', body: JSON.stringify(payment) }, true);
