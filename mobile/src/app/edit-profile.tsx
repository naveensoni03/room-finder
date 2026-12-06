import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// 🌟 FIX: Yahan sirf ek bar '../' aayega kyunki 'services' folder theek bahar hai
import { fetchProfile, updateProfile } from "../services/api";

export default function EditProfileScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [bio, setBio] = useState("");

    // Load data from Django Backend
    useEffect(() => {
        let active = true;
        fetchProfile().then(data => {
            if (!active) return;
            if (data) {
                setName(data.name || "");
                setEmail(data.email || "");
                setPhone(data.phone || "");
                setBio(data.bio || "");
            }
        }).catch(() => { router.replace('/login'); }).finally(() => {
            if (active) setLoading(false);
        });
        return () => { active = false; };
    }, [router]);

    // Save data to Django Backend
    const handleSave = async () => {
        setSaving(true);
        setError('');
        try {
            const response = await updateProfile({ name, phone, bio });
            if (response?.success) router.back();
        } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not save profile.'); }
        finally { setSaving(false); }
    };

    if (loading) {
        return <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}><ActivityIndicator size="large" color="#111" /></View>;
    }

    return (
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color="#111" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Edit Profile</Text>
                <View style={{ width: 44 }} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.formContainer}>
                {!!error && <Text style={{ color: '#A33E36' }}>{error}</Text>}
                <View style={styles.avatarSection}>
                    <View style={styles.avatarPlaceholder}><Ionicons name="camera" size={30} color="#fff" /></View>
                    <Text style={styles.changePhotoText}>Profile photo upload is not available yet</Text>
                </View>

                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Full Name</Text>
                    <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Enter your name" />
                </View>
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Email Address</Text>
                    <TextInput style={styles.input} value={email} editable={false} keyboardType="email-address" />
                </View>
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Phone Number</Text>
                    <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
                </View>
                <View style={styles.inputGroup}>
                    <Text style={styles.label}>Short Bio</Text>
                    <TextInput style={[styles.input, styles.textArea]} value={bio} onChangeText={setBio} multiline numberOfLines={3} />
                </View>

                <View style={{ height: 40 }} />
            </ScrollView>

            <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
                <TouchableOpacity style={styles.saveButton} onPress={handleSave} activeOpacity={0.8} disabled={saving}>
                    {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Save Changes</Text>}
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#fff" },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: "#F1F5F9" },
    backBtn: { width: 44, height: 44, backgroundColor: "#F8FAFC", borderRadius: 22, justifyContent: "center", alignItems: "center" },
    headerTitle: { fontSize: 20, fontWeight: "800", color: "#111" },
    formContainer: { paddingHorizontal: 20, paddingTop: 30, paddingBottom: 100 },
    avatarSection: { alignItems: "center", marginBottom: 30 },
    avatarPlaceholder: { width: 90, height: 90, borderRadius: 45, backgroundColor: "#0284C7", justifyContent: "center", alignItems: "center", marginBottom: 12 },
    changePhotoText: { fontSize: 15, fontWeight: "700", color: "#0284C7" },
    inputGroup: { marginBottom: 20 },
    label: { fontSize: 14, fontWeight: "700", color: "#475569", marginBottom: 8, marginLeft: 4 },
    input: { backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 16, fontSize: 16, color: "#111", fontWeight: "500" },
    textArea: { height: 100, textAlignVertical: "top" },
    bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: "#fff", paddingHorizontal: 20, paddingVertical: 16, borderTopWidth: 1, borderTopColor: "#F1F5F9", elevation: 10 },
    saveButton: { backgroundColor: "#111", paddingVertical: 18, borderRadius: 16, alignItems: "center", justifyContent: "center" },
    saveButtonText: { fontSize: 16, fontWeight: "800", color: "#fff" }
});
