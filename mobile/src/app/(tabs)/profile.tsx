import { View, Text, StyleSheet, Image, TouchableOpacity, ScrollView, Animated, Alert, ActivityIndicator, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { useEffect, useState, useCallback } from "react";
import { fetchProfile } from "../../services/api"; // 🌟 Backend API Import
import { studentLogout } from '../../services/student-api';
import { getSavedIds } from '../../services/wishlist';

export default function ProfileScreen() {
    const router = useRouter();
    const [fadeAnim] = useState(() => new Animated.Value(0));
    const [slideUpAnim] = useState(() => new Animated.Value(40));

    // 🌟 REAL BACKEND STATE
    const [userData, setUserData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [savedCount, setSavedCount] = useState(0);

    // Ye function page open hone par turant DB se naya data layega
    useFocusEffect(
        useCallback(() => {
            getSavedIds().then(ids => setSavedCount(ids.length)).catch(() => setSavedCount(0));
            fetchProfile().then(setUserData).catch(() => setUserData(null)).finally(() => setLoading(false));
        }, [])
    );

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 700, useNativeDriver: false }),
            Animated.timing(slideUpAnim, { toValue: 0, duration: 700, useNativeDriver: false })
        ]).start();
    }, [fadeAnim, slideUpAnim]);

    // 🌟 REAL WORKING ACTIONS
    const handleEditProfile = () => router.push(userData ? '/edit-profile' : '/login');
    const handlePaymentMethods = () => Alert.alert("Coming Soon", "Payment methods management will be available in the next update!");
    const handleNotifications = () => Alert.alert("Notifications", "You have no new alerts. You are up to date! 🔔");
    const handleHelp = () => Alert.alert('Help center', 'In-app support is not available yet.');
    const handleTerms = () => Alert.alert('Terms & privacy', 'RoomFinder’s terms and privacy policy are being prepared.');

    const handleLogout = () => {
        const logout = async () => {
            try { await studentLogout(); } catch { /* local session is cleared on logout */ }
            router.replace('/login');
        };
        if (Platform.OS === 'web') {
            if (window.confirm('Log out and return to the sign-in screen?')) logout();
        } else {
            Alert.alert('Log out?', 'Return to the sign-in screen?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Log out', style: 'destructive', onPress: logout },
            ]);
        }
    };

    return (
        <View style={styles.container}>
            <View style={styles.headerBackground} />

            <ScrollView showsVerticalScrollIndicator={false} bounces={true} contentContainerStyle={styles.scrollContent}>
                <Text style={styles.headerTitle}>My Profile</Text>

                <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideUpAnim }] }}>

                    <View style={styles.profileCard}>
                        <View style={styles.profileCardTop}>
                            <Image source={{ uri: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80" }} style={styles.avatar} />
                            <View style={styles.profileInfo}>
                                {/* 🌟 LIVE BACKEND DATA ATTACHED HERE */}
                                {loading ? (
                                    <ActivityIndicator size="small" color="#fff" style={{ alignSelf: 'flex-start' }} />
                                ) : (
                                    <>
                                        <Text style={styles.userName}>{userData?.name || 'Guest'}</Text>
                                        <Text style={styles.userEmail}>{userData?.email || 'Sign in for a private profile and wishlist'}</Text>
                                    </>
                                )}
                                <View style={styles.badge}>
                                    <Ionicons name="information-circle-outline" size={14} color="#10B981" />
                                    <Text style={styles.badgeText}>{userData ? 'Student account' : 'Guest browsing'}</Text>
                                </View>
                            </View>
                            <TouchableOpacity style={styles.editBtn} onPress={handleEditProfile} activeOpacity={0.7}>
                                <Ionicons name="pencil" size={18} color="#fff" />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View style={styles.statsRow}>
                        <View style={styles.statBox}><Text style={styles.statValue}>0</Text><Text style={styles.statLabel}>Booked</Text></View>
                        <View style={styles.statDivider} />
                        <View style={styles.statBox}><Text style={styles.statValue}>{savedCount}</Text><Text style={styles.statLabel}>Saved</Text></View>
                        <View style={styles.statDivider} />
                        <View style={styles.statBox}><Text style={styles.statValue}>0</Text><Text style={styles.statLabel}>Reviews</Text></View>
                    </View>

                    <TouchableOpacity style={styles.proBanner} activeOpacity={0.9} onPress={() => Alert.alert("Pro Plan", "Pro plans are not available yet.")}>
                        <View style={styles.proIconBox}><Ionicons name="star" size={24} color="#F59E0B" /></View>
                        <View style={styles.proTextContainer}>
                            <Text style={styles.proTitle}>Pro plans coming soon</Text>
                            <Text style={styles.proSub}>Plans are not available for purchase yet.</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color="#F59E0B" />
                    </TouchableOpacity>

                    <Text style={styles.sectionTitle}>General</Text>
                    <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/visits')}><Text style={styles.menuTitle}>My visit requests</Text><Ionicons name="calendar-outline" size={22} color="#A35131" /></TouchableOpacity>
                    {!userData && <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/login')}><Text style={styles.menuTitle}>Sign in / Create student account</Text></TouchableOpacity>}
                    <View style={styles.menuGroup}>
                        <TouchableOpacity style={styles.menuItem} onPress={handleEditProfile} activeOpacity={0.7}>
                            <View style={[styles.menuIconBox, { backgroundColor: "#EEF2FF" }]}><Ionicons name="person-outline" size={20} color="#4F46E5" /></View>
                            <Text style={styles.menuTitle}>Personal Information</Text>
                            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
                        </TouchableOpacity>
                        <View style={styles.menuDivider} />

                        <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/owner')} activeOpacity={0.7}>
                            <View style={[styles.menuIconBox, { backgroundColor: '#F8EDE7' }]}><Ionicons name="business-outline" size={20} color="#A35131" /></View>
                            <Text style={styles.menuTitle}>Owner dashboard</Text>
                            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
                        </TouchableOpacity>
                        <View style={styles.menuDivider} />

                        <TouchableOpacity style={styles.menuItem} onPress={handlePaymentMethods} activeOpacity={0.7}>
                            <View style={[styles.menuIconBox, { backgroundColor: "#F0FDF4" }]}><Ionicons name="card-outline" size={20} color="#16A34A" /></View>
                            <Text style={styles.menuTitle}>Payment Methods</Text>
                            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
                        </TouchableOpacity>
                        <View style={styles.menuDivider} />

                        <TouchableOpacity style={styles.menuItem} onPress={handleNotifications} activeOpacity={0.7}>
                            <View style={[styles.menuIconBox, { backgroundColor: "#FFF7ED" }]}><Ionicons name="notifications-outline" size={20} color="#EA580C" /></View>
                            <Text style={styles.menuTitle}>Notifications</Text>
                            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
                        </TouchableOpacity>
                    </View>

                    <Text style={styles.sectionTitle}>Support</Text>
                    <View style={styles.menuGroup}>
                        <TouchableOpacity style={styles.menuItem} onPress={handleHelp} activeOpacity={0.7}>
                            <View style={[styles.menuIconBox, { backgroundColor: "#F8FAFC" }]}><Ionicons name="help-buoy-outline" size={20} color="#475569" /></View>
                            <Text style={styles.menuTitle}>Help Center</Text>
                            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
                        </TouchableOpacity>
                        <View style={styles.menuDivider} />

                        <TouchableOpacity style={styles.menuItem} onPress={handleTerms} activeOpacity={0.7}>
                            <View style={[styles.menuIconBox, { backgroundColor: "#F8FAFC" }]}><Ionicons name="document-text-outline" size={20} color="#475569" /></View>
                            <Text style={styles.menuTitle}>Terms & Privacy</Text>
                            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.8}>
                        <Ionicons name="power" size={20} color="#EF4444" />
                        <Text style={styles.logoutText}>Log Out</Text>
                    </TouchableOpacity>

                    <Text style={styles.versionText}>RoomFinder Version 1.0.0</Text>
                </Animated.View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#F4F6F8" },
    headerBackground: { position: "absolute", top: 0, left: 0, right: 0, height: 220, backgroundColor: "#E2E8F0", borderBottomLeftRadius: 40, borderBottomRightRadius: 40 },
    scrollContent: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 150 },
    headerTitle: { fontSize: 32, fontWeight: "900", color: "#111", marginBottom: 20, marginLeft: 5 },
    profileCard: { backgroundColor: "#111", padding: 18, borderRadius: 28, elevation: 8, boxShadow: "0px 15px 35px rgba(0,0,0,0.15)", marginBottom: 20 },
    profileCardTop: { flexDirection: "row", alignItems: "center" },
    avatar: { width: 64, height: 64, borderRadius: 22, marginRight: 12, borderWidth: 2, borderColor: "#333" },
    profileInfo: { flex: 1, minWidth: 0 },
    userName: { fontSize: 19, fontWeight: "800", color: "#fff", marginBottom: 4, flexShrink: 1 },
    userEmail: { fontSize: 13, color: "#94A3B8", fontWeight: "500", marginBottom: 10, flexShrink: 1 },
    badge: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(16, 185, 129, 0.15)", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: "flex-start", gap: 4 },
    badgeText: { fontSize: 12, fontWeight: "700", color: "#10B981" },
    editBtn: { width: 40, height: 40, backgroundColor: "#222", borderRadius: 20, justifyContent: "center", alignItems: "center", marginLeft: 8 },
    statsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: "#fff", paddingVertical: 18, paddingHorizontal: 20, borderRadius: 24, marginBottom: 24, elevation: 2, boxShadow: "0px 4px 15px rgba(0,0,0,0.03)" },
    statBox: { flex: 1, alignItems: "center" },
    statValue: { fontSize: 22, fontWeight: "900", color: "#111", marginBottom: 4 },
    statLabel: { fontSize: 13, color: "#64748B", fontWeight: "600" },
    statDivider: { width: 1, height: 40, backgroundColor: "#E2E8F0" },
    proBanner: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFBEB", padding: 18, borderRadius: 24, marginBottom: 30, borderWidth: 1, borderColor: "#FDE68A" },
    proIconBox: { width: 44, height: 44, backgroundColor: "#FEF3C7", borderRadius: 16, justifyContent: "center", alignItems: "center", marginRight: 12 },
    proTextContainer: { flex: 1 },
    proTitle: { fontSize: 16, fontWeight: "800", color: "#B45309", marginBottom: 2 },
    proSub: { fontSize: 13, color: "#D97706", fontWeight: "500" },
    sectionTitle: { fontSize: 16, fontWeight: "800", color: "#111", marginBottom: 12, marginLeft: 8, textTransform: "uppercase", letterSpacing: 0.5 },
    menuGroup: { backgroundColor: "#fff", borderRadius: 24, marginBottom: 24, paddingHorizontal: 16, elevation: 2, boxShadow: "0px 4px 15px rgba(0,0,0,0.03)" },
    menuItem: { flexDirection: "row", alignItems: "center", minHeight: 68, paddingVertical: 12 },
    menuIconBox: { width: 40, height: 40, borderRadius: 12, justifyContent: "center", alignItems: "center", marginRight: 16 },
    menuTitle: { flex: 1, minWidth: 0, fontSize: 15, fontWeight: "600", color: "#111", marginRight: 8 },
    menuDivider: { height: 1, backgroundColor: "#F1F5F9", marginLeft: 56 },
    logoutButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: "#fff", paddingVertical: 18, borderRadius: 24, borderWidth: 1, borderColor: "#FECACA", gap: 8, marginBottom: 20, elevation: 1, boxShadow: "0px 2px 8px rgba(0,0,0,0.02)" },
    logoutText: { fontSize: 16, fontWeight: "800", color: "#EF4444" },
    versionText: { textAlign: "center", fontSize: 12, color: "#94A3B8", fontWeight: "600" }
});
