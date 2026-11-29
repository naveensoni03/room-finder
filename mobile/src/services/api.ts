// 🌟 Android Emulator ke liye 10.0.2.2 use hota hai (Localhost ki jagah)
import { Platform } from "react-native";

const apiHost = Platform.OS === "web" && typeof window !== "undefined"
    ? window.location.hostname
    : Platform.OS === "android" ? "10.0.2.2" : "localhost";
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || `http://${apiHost}:8000/api`;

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

    } catch (error) {
        console.error(
            "Error fetching properties:",
            error
        );

        return [];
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

    } catch (error) {
        console.error(
            "Error fetching categories:",
            error
        );

        return [];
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
