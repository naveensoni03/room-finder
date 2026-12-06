import Constants from 'expo-constants';
import { Platform } from "react-native";

const developmentHost = Constants.expoConfig?.hostUri;
const developmentOrigin = Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.origin
    : `http://${developmentHost || (Platform.OS === 'android' ? '10.0.2.2:8081' : 'localhost:8081')}`;
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || `${developmentOrigin}/api`;

export const fetchProperties = async (query = '') => {
    try {
        const response = await fetch(
            `${API_BASE_URL}/properties/${query ? `?${query}` : ''}`
        );

        if (!response.ok) {
            throw new Error(
                `Properties API error: ${response.status}`
            );
        }

        return await response.json();

    } catch {
        throw new Error('Rooms could not load. Check your internet connection and try again.');
    }
};


export const fetchCategories = async () => {
    try {
        const response = await fetch(
            `${API_BASE_URL}/categories/`
        );

        if (!response.ok) {
            throw new Error(
                `Categories API error: ${response.status}`
            );
        }

        return await response.json();

    } catch {
        throw new Error('Room types could not load. Check your internet connection and try again.');
    }
};









// ðŸŒŸ NAYA: Razorpay ke liye API calls
export const createPaymentOrder = async (amount: number) => {
    try {
        const response = await fetch(`${API_BASE_URL}/create-order/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ amount }),
        });
        return await response.json();
    } catch (error) {
        console.error("Order creation failed:", error);
        return null;
    }
};

export const verifyPayment = async (paymentData: any, propertyId: string | string[]) => {
    try {
        const response = await fetch(`${API_BASE_URL}/verify-payment/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ...paymentData,
                property_id: propertyId,
            }),
        });
        return await response.json();
    } catch (error) {
        console.error("Verification failed:", error);
        return null;
    }
};



// ðŸŒŸ Fetch Profile Data
export const fetchProfile = async () => {
    const { studentRequest, studentToken } = await import('./student-api');
    if (!await studentToken()) return null;
    return studentRequest('student/profile/');
};
export const updateProfile = async (profileData: any) => {
    const { studentRequest } = await import('./student-api');
    return studentRequest('student/profile/', { method: 'PUT', body: JSON.stringify(profileData) });
};
