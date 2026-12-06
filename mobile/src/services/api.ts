import Constants from 'expo-constants';
import { Platform } from "react-native";

const developmentHost = Constants.expoConfig?.hostUri;
const developmentOrigin = Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.origin
    : `http://${developmentHost || (Platform.OS === 'android' ? '10.0.2.2:8081' : 'localhost:8081')}`;
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || `${developmentOrigin}/api`;

export const fetchProperties = async () => {
    try {
        const response = await fetch(
            `${API_BASE_URL}/properties/`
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









// 🌟 NAYA: Razorpay ke liye API calls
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



// 🌟 Fetch Profile Data
export const fetchProfile = async () => {
    try {
        const response = await fetch(`${API_BASE_URL}/profile/`);
        return await response.json();
    } catch (error) {
        console.error("Profile fetch error:", error);
        return null;
    }
};

// 🌟 Update Profile Data
export const updateProfile = async (profileData: any) => {
    try {
        const response = await fetch(`${API_BASE_URL}/profile/`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(profileData),
        });
        return await response.json();
    } catch (error) {
        console.error("Profile update error:", error);
        return null;
    }
};
