import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { RoomPhoto } from "../../components/room-photo";
import { useRouter, useFocusEffect, type Href } from "expo-router";
import { useCallback, useState } from "react";
import { getSavedIds, setSaved } from "../../services/wishlist";
import { fetchProperties } from "../../services/api";

export default function SavedScreen() {
    const router = useRouter();
    const [savedRooms, setSavedRooms] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<number[]>([]);
    const [loadError, setLoadError] = useState('');
    const [fadeAnim] = useState(() => new Animated.Value(0));

    useFocusEffect(useCallback(() => {
        setLoading(true);
        setLoadError('');
        Promise.all([fetchProperties(), getSavedIds()]).then(([data, ids]) => {
            const rooms = Array.isArray(data) ? data : data?.results ?? [];
            const currentRooms = rooms.filter((room: any) => ids.includes(String(room.id)));
            setSavedRooms(currentRooms);
            setSelected(previous => previous.filter(id => currentRooms.some((room: any) => room.id === id)));
            setLoading(false);

            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 600,
                useNativeDriver: false
            }).start();
        }).catch(() => {
            setLoadError('Saved rooms could not load. Please reopen this screen to retry.');
            setLoading(false);
        });
    }, [fadeAnim]));

    const removeSaved = (id: number) => {
        setSaved(String(id), false).then(() => { setSavedRooms(rooms => rooms.filter(room => room.id !== id)); setSelected(ids => ids.filter(value => value !== id)); }).catch(() => setLoadError("Could not remove the saved room. Please try again."));
    };

    if (loading) {
        return <View style={styles.center}><ActivityIndicator size="large" color="#111" /></View>;
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Wishlists</Text>
                <Text style={styles.headerSubtitle}>Choose up to 3 saved rooms to compare.</Text>
                {savedRooms.length > 0 && <TouchableOpacity accessibilityRole="button" disabled={selected.length < 2} style={[styles.compareButton, selected.length < 2 && styles.compareDisabled]} onPress={() => router.push({ pathname: '/compare', params: { ids: selected.join(',') } } as unknown as Href)}>
                    <Text style={styles.compareText}>Compare rooms ({selected.length}/3)</Text>
                </TouchableOpacity>}
            </View>

            {loadError ? (
                <View style={styles.emptyContainer}>
                    <Text style={styles.emptyTitle}>Unable to load saved rooms</Text>
                    <Text style={styles.emptySub}>{loadError}</Text>
                </View>
            ) : savedRooms.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Ionicons name="heart-dislike-outline" size={80} color="#CBD5E1" />
                    <Text style={styles.emptyTitle}>No saved rooms</Text>
                    <Text style={styles.emptySub}>Tap the heart icon on any property to save it here for later.</Text>
                    <TouchableOpacity style={styles.exploreBtn} onPress={() => router.push("/")}>
                        <Text style={styles.exploreBtnText}>Start Exploring</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <Animated.FlatList
                    data={savedRooms}
                    keyExtractor={(item) => String(item.id)}
                    contentContainerStyle={styles.list}
                    style={{ opacity: fadeAnim }}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item }) => (
                        <TouchableOpacity
                            style={styles.card}
                            activeOpacity={0.9}
                            onPress={() => router.push(`/room/${item.id}`)}
                        >
                            <RoomPhoto
                                url={item.image_url}
                                style={styles.cardImage}
                            />

                            <View style={styles.cardContent}>
                                <View style={styles.cardTop}>
                                    <Text style={styles.cardCategory}>{item.category_name || "PREMIUM SPACE"}</Text>
                                    <TouchableOpacity onPress={() => removeSaved(item.id)} style={styles.removeBtn}>
                                        <Ionicons name="heart" size={22} color="#FF385C" />
                                    </TouchableOpacity>
                                </View>

                                <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: selected.includes(item.id) }} onPress={() => setSelected(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : ids.length < 3 ? [...ids, item.id] : ids)}>
                                    <Text style={styles.selectText}>{selected.includes(item.id) ? 'Selected for comparison' : selected.length >= 3 ? 'Maximum 3 selected' : 'Select to compare'}</Text>
                                </TouchableOpacity>
                                <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
                                <Text style={styles.cardLocation}><Ionicons name="location" size={14} /> {item.location}</Text>

                                <Text style={styles.cardPrice}>₹{item.price} <Text style={styles.cardMonth}>/mo</Text></Text>
                            </View>
                        </TouchableOpacity>
                    )}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#F8FAFC", paddingTop: 50 },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    header: { paddingHorizontal: 20, marginBottom: 20 },
    headerTitle: { fontSize: 34, fontWeight: "900", color: "#111" },
    headerSubtitle: { fontSize: 16, color: "#64748B", marginTop: 4, fontWeight: "500" },

    list: { paddingHorizontal: 20, paddingBottom: 150 },

    compareButton: { marginTop: 14, backgroundColor: '#A35131', padding: 12, borderRadius: 12, alignItems: 'center' },
    compareDisabled: { opacity: 0.45 },
    compareText: { color: '#fff', fontWeight: '800' },
    selectText: { color: '#A35131', fontWeight: '800', fontSize: 12 },
    // Horizontal Card Style
    card: {
        flexDirection: "row",
        backgroundColor: "#fff",
        borderRadius: 20,
        marginBottom: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#E2E8F0",
        elevation: 3,
        boxShadow: "0px 4px 15px rgba(0, 0, 0, 0.04)",
        minHeight: 160,
    },
    cardImage: { width: 130, height: 160 },
    cardContent: { flex: 1, padding: 12, justifyContent: "space-between" },
    cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    cardCategory: { fontSize: 10, fontWeight: "800", color: "#0284C7", letterSpacing: 0.5 },
    removeBtn: { padding: 4 },
    cardTitle: { fontSize: 16, fontWeight: "700", color: "#111", lineHeight: 22, marginTop: -4 },
    cardLocation: { fontSize: 13, color: "#64748B", fontWeight: "500" },
    cardPrice: { fontSize: 18, fontWeight: "900", color: "#111", marginTop: 4 },
    cardMonth: { fontSize: 13, color: "#64748B", fontWeight: "600" },

    // Empty State
    emptyContainer: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 40, marginTop: -50 },
    emptyTitle: { fontSize: 24, fontWeight: "800", color: "#111", marginTop: 20, marginBottom: 10 },
    emptySub: { fontSize: 15, color: "#64748B", textAlign: "center", lineHeight: 22, marginBottom: 30 },
    exploreBtn: { backgroundColor: "#111", paddingVertical: 14, paddingHorizontal: 32, borderRadius: 14 },
    exploreBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" }
});

