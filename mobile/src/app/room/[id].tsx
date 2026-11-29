import { useLocalSearchParams, useRouter } from "expo-router";
import {
    View, Text, StyleSheet, Image, TouchableOpacity,
    ActivityIndicator, Alert, Animated, Dimensions, Easing, Linking, FlatList
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState, useRef } from "react";
import { API_BASE_URL } from "../../services/api";
import { RoomPhoto } from "../../components/room-photo";
import { getSavedIds, setSaved } from "../../services/wishlist";

const { height, width } = Dimensions.get("window");

export default function RoomDetailsScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const [roomDetails, setRoomDetails] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [retryCount, setRetryCount] = useState(0);
    const screenOpacity = useRef(new Animated.Value(0)).current;

    const [isSaved, setIsSaved] = useState(false);
    const [roommates, setRoommates] = useState(1);

    // Bottom Sheet States
    const [showBottomSheet, setShowBottomSheet] = useState(false);
    const [contactPlan, setContactPlan] = useState(29);
    const [sheetStep, setSheetStep] = useState<'plans' | 'payment'>('plans');
    const [paymentMethod, setPaymentMethod] = useState('upi');
    const [isProcessing, setIsProcessing] = useState(false);
    const [unlockedContact, setUnlockedContact] = useState<string | null>(null);

    // Animations Refs
    const heartScale = useRef(new Animated.Value(1)).current;
    const scrollY = useRef(new Animated.Value(0)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideUpAnim = useRef(new Animated.Value(50)).current;
    const bottomBarAnim = useRef(new Animated.Value(100)).current;
    const bottomSheetAnim = useRef(new Animated.Value(height)).current;
    const overlayOpacity = useRef(new Animated.Value(0)).current;

    // 🌟 Feature 1: Carousel Dots Animation
    const scrollX = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        // 🌟 127.0.0.1 ko hatakar 10.0.2.2 kar diya hai
        getSavedIds().then(ids => setIsSaved(ids.includes(String(id)))).catch(() => setIsSaved(false));
        setLoadError(false);
        fetch(`${API_BASE_URL}/properties/${id}/`)
            .then((res) => {
                if (!res.ok) throw new Error(`Room request failed: ${res.status}`);
                return res.json();
            })
            .then((data) => {
                setRoomDetails(data);
                setLoading(false);
            })
            .catch((err) => {
                console.error(err);
                setLoadError(true);
                setLoading(false);
            });
    }, [id, retryCount]);

    useEffect(() => {
        if (!loading) {
            Animated.timing(screenOpacity, { toValue: 1, duration: 380, useNativeDriver: true }).start();
            Animated.stagger(150, [
                Animated.parallel([
                    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: false }),
                    Animated.timing(slideUpAnim, { toValue: 0, duration: 600, useNativeDriver: false })
                ]),
                Animated.spring(bottomBarAnim, { toValue: 0, friction: 7, tension: 40, useNativeDriver: false })
            ]).start();
        }
    }, [loading]);

    const toggleSave = () => {
        setSaved(String(id), !isSaved).then(() => setIsSaved(!isSaved)).catch(() => Alert.alert('Unable to save', 'Please try again.'));
        Animated.sequence([
            Animated.timing(heartScale, { toValue: 0.7, duration: 100, useNativeDriver: false }),
            Animated.spring(heartScale, { toValue: 1, friction: 3, tension: 40, useNativeDriver: false })
        ]).start();
    };

    const openBottomSheet = () => {
        setSheetStep('plans');
        setShowBottomSheet(true);
        Animated.parallel([
            Animated.timing(overlayOpacity, { toValue: 1, duration: 300, useNativeDriver: false }),
            Animated.timing(bottomSheetAnim, { toValue: 0, duration: 400, easing: Easing.out(Easing.back(1.05)), useNativeDriver: false })
        ]).start();
    };

    const closeBottomSheet = () => {
        Animated.parallel([
            Animated.timing(overlayOpacity, { toValue: 0, duration: 250, useNativeDriver: false }),
            Animated.timing(bottomSheetAnim, { toValue: height, duration: 250, easing: Easing.in(Easing.ease), useNativeDriver: false })
        ]).start(() => {
            setShowBottomSheet(false);
            setIsProcessing(false);
        });
    };

    // 🌟 Simulated Payment Engine (Error Free - No Razorpay SDK)
    const handleFinalPayment = () => {
        Alert.alert('Payment unavailable', 'Payment setup is pending. No amount has been charged.');
    };

    const handleCallOwner = () => {
        if (unlockedContact) Linking.openURL(`tel:${unlockedContact}`);
    };

    if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#A35131" /><Text>Loading room...</Text></View>;
    if (loadError || !roomDetails) return <View style={styles.center}><Text>Unable to load this room.</Text><TouchableOpacity onPress={() => { setLoading(true); setRetryCount(count => count + 1); }}><Text>Try again</Text></TouchableOpacity></View>;

    const galleryImages = [roomDetails?.image_url];

    return (
        <Animated.View style={[styles.container, { opacity: screenOpacity }]}>
            <Animated.ScrollView
                showsVerticalScrollIndicator={false} bounces={true} scrollEventThrottle={16}
                onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
            >
                {/* 🌟 Feature 1: Swipeable Image Carousel */}
                <View style={styles.carouselContainer}>
                    <Animated.FlatList
                        data={galleryImages}
                        keyExtractor={(_, index) => index.toString()}
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
                        renderItem={({ item }) => (
                            <RoomPhoto url={item} style={styles.carouselImage} />
                        )}
                    />

                    {/* Pagination Dots */}
                    <View style={styles.dotContainer}>
                        {galleryImages.map((_, index) => {
                            const dotWidth = scrollX.interpolate({
                                inputRange: [(index - 1) * width, index * width, (index + 1) * width],
                                outputRange: [8, 20, 8],
                                extrapolate: 'clamp',
                            });
                            const opacity = scrollX.interpolate({
                                inputRange: [(index - 1) * width, index * width, (index + 1) * width],
                                outputRange: [0.5, 1, 0.5],
                                extrapolate: 'clamp',
                            });
                            return <Animated.View key={index} style={[styles.dot, { width: dotWidth, opacity }]} />;
                        })}
                    </View>

                    {/* Action Buttons Overlay */}
                    <View style={styles.topBar}>
                        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()} activeOpacity={0.7} accessibilityLabel="Back to rooms">
                            <Ionicons name="chevron-back" size={26} color="#111" />
                        </TouchableOpacity>
                        <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                            <TouchableOpacity style={styles.iconButton} onPress={toggleSave} activeOpacity={0.7} accessibilityLabel={isSaved ? "Remove saved room" : "Save room"}>
                                <Ionicons name={isSaved ? "heart" : "heart-outline"} size={26} color={isSaved ? "#FF385C" : "#111"} />
                            </TouchableOpacity>
                        </Animated.View>
                    </View>
                </View>

                <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideUpAnim }] }]}>
                    {roomDetails?.category_name && (
                        <View style={styles.categoryTag}><Text style={styles.categoryText}>{roomDetails.category_name}</Text></View>
                    )}

                    <Text style={styles.title}>{roomDetails?.title}</Text>

                    <View style={styles.locationRow}>
                        <Ionicons name="location" size={18} color="#007AFF" />
                        <Text style={styles.location}> {roomDetails?.location}</Text>
                    </View>

                    <View style={styles.divider} />

                    {/* Rent Splitter */}
                    <View style={styles.splitterContainer}>
                        <View style={styles.splitterHeader}>
                            <Ionicons name="pie-chart" size={20} color="#0284C7" />
                            <Text style={styles.splitterTitle}>Rent Splitter</Text>
                        </View>
                        <Text style={styles.splitterSub}>Living with friends? Calculate per person cost.</Text>
                        <View style={styles.splitterControls}>
                            <TouchableOpacity onPress={() => setRoommates(Math.max(1, roommates - 1))} style={styles.splitBtn}>
                                <Ionicons name="remove" size={20} color="#111" />
                            </TouchableOpacity>
                            <Text style={styles.splitCount}>{roommates} {roommates === 1 ? "Person" : "People"}</Text>
                            <TouchableOpacity onPress={() => setRoommates(Math.min(5, roommates + 1))} style={styles.splitBtn}>
                                <Ionicons name="add" size={20} color="#111" />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.splitResult}>
                            <Text style={styles.splitResultLabel}>Each person pays</Text>
                            <Text style={styles.splitResultValue}>₹{Math.round(roomDetails.price / roommates)}<Text style={{ fontSize: 14, color: '#0284C7' }}>/mo</Text></Text>
                        </View>
                    </View>

                    <View style={styles.divider} />

                    {/* About Section */}
                    <Text style={styles.sectionTitle}>About this space</Text>
                    <Text style={styles.description}>{roomDetails?.description || "No description available for this property."}</Text>

                    <View style={styles.divider} />

                    {/* 🌟 Feature 2: Ratings & Reviews Section */}
                    <Text style={styles.sectionTitle}>Ratings & Reviews</Text>
                    <View style={styles.ratingHeader}>
                        <View style={styles.ratingBadge}>
                            <Ionicons name="star" size={20} color="#F59E0B" />
                            <Text style={styles.ratingTextMain}>4.8</Text>
                        </View>
                        <Text style={styles.reviewCount}>Based on 124 Reviews</Text>
                    </View>

                    <View style={styles.reviewCard}>
                        <View style={styles.reviewerInfo}>
                            <View style={styles.reviewerAvatar}><Text style={styles.avatarText}>R</Text></View>
                            <View>
                                <Text style={styles.reviewerName}>Rahul Sharma</Text>
                                <Text style={styles.reviewDate}>2 weeks ago</Text>
                            </View>
                        </View>
                        <Text style={styles.reviewText}>"Amazing PG! Food is great and owner is very friendly. WiFi speed is also good for WFH."</Text>
                    </View>

                    <View style={{ height: 120 }} />
                </Animated.View>
            </Animated.ScrollView>

            <Animated.View style={[styles.bottomBar, { transform: [{ translateY: bottomBarAnim }] }]}>
                {unlockedContact ? (
                    <>
                        <View>
                            <Text style={styles.priceLabel}>Owner's Contact</Text>
                            <Text style={styles.unlockedNumber}>{unlockedContact}</Text>
                        </View>
                        <TouchableOpacity style={styles.callButton} onPress={handleCallOwner} activeOpacity={0.8}>
                            <Ionicons name="call" size={20} color="#fff" style={{ marginRight: 8 }} />
                            <Text style={styles.bookButtonText}>Call Now</Text>
                        </TouchableOpacity>
                    </>
                ) : (
                    <>
                        <View>
                            <Text style={styles.priceLabel}>Monthly Rent</Text>
                            <Text style={styles.priceValue}>₹{roomDetails?.price} <Text style={styles.month}>/mo</Text></Text>
                        </View>
                        <TouchableOpacity style={styles.bookButton} onPress={openBottomSheet} activeOpacity={0.8}>
                            <Text style={styles.bookButtonText}>Get Contact</Text>
                        </TouchableOpacity>
                    </>
                )}
            </Animated.View>

            {/* Simulated Payment Bottom Sheet */}
            {showBottomSheet && (
                <View style={StyleSheet.absoluteFill}>
                    <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
                        <TouchableOpacity style={{ flex: 1 }} onPress={closeBottomSheet} activeOpacity={1} disabled={isProcessing} />
                    </Animated.View>

                    <Animated.View style={[styles.bottomSheet, { transform: [{ translateY: bottomSheetAnim }] }]}>
                        <View style={styles.sheetHandle} />

                        {sheetStep === 'plans' ? (
                            <View>
                                <View style={styles.sheetHeader}>
                                    <Text style={styles.sheetTitle}>Unlock Owner Details</Text>
                                    <Text style={styles.sheetSub}>Connect directly with the owner to close the deal. No brokerage!</Text>
                                </View>

                                <TouchableOpacity style={[styles.planCard, contactPlan === 29 && styles.planCardActive]} onPress={() => setContactPlan(29)} activeOpacity={0.9}>
                                    <View style={styles.planInfo}>
                                        <Text style={styles.planTitle}>Single Contact</Text>
                                        <Text style={styles.planSub}>Get details for this property only.</Text>
                                    </View>
                                    <View style={styles.planPriceBox}>
                                        <Text style={styles.planPrice}>₹29</Text>
                                        <View style={[styles.radioCircle, contactPlan === 29 && styles.radioCircleActive]}>
                                            {contactPlan === 29 && <View style={styles.radioInner} />}
                                        </View>
                                    </View>
                                </TouchableOpacity>

                                <TouchableOpacity style={[styles.planCard, contactPlan === 69 && styles.planCardActive]} onPress={() => setContactPlan(69)} activeOpacity={0.9}>
                                    <View style={styles.badgeContainer}><Text style={styles.badgeText}>MOST POPULAR</Text></View>
                                    <View style={styles.planInfo}>
                                        <Text style={styles.planTitle}>Pro Pack (5 Contacts)</Text>
                                        <Text style={styles.planSub}>Get up to 5 properties' contacts. Valid for 30 days.</Text>
                                    </View>
                                    <View style={styles.planPriceBox}>
                                        <Text style={styles.planPrice}>₹69</Text>
                                        <View style={[styles.radioCircle, contactPlan === 69 && styles.radioCircleActive]}>
                                            {contactPlan === 69 && <View style={styles.radioInner} />}
                                        </View>
                                    </View>
                                </TouchableOpacity>

                                <TouchableOpacity style={styles.confirmButton} activeOpacity={0.8} onPress={() => setSheetStep('payment')}>
                                    <Text style={styles.confirmButtonText}>Proceed to Pay ₹{contactPlan}</Text>
                                    <Ionicons name="arrow-forward" size={20} color="#fff" />
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <View>
                                <View style={styles.paymentHeader}>
                                    <TouchableOpacity onPress={() => setSheetStep('plans')} disabled={isProcessing}>
                                        <Ionicons name="arrow-back" size={24} color="#111" />
                                    </TouchableOpacity>
                                    <Text style={styles.paymentHeaderTitle}>Complete Payment</Text>
                                    <View style={{ width: 24 }} />
                                </View>

                                <View style={styles.amountBox}>
                                    <Text style={styles.amountLabel}>Amount to pay</Text>
                                    <Text style={styles.amountValue}>₹{contactPlan}</Text>
                                </View>

                                <Text style={styles.paymentSectionTitle}>Select Payment Method</Text>

                                <TouchableOpacity style={styles.paymentOption} onPress={() => setPaymentMethod('upi')} disabled={isProcessing}>
                                    <View style={styles.paymentIconBox}><Ionicons name="qr-code-outline" size={24} color="#0284C7" /></View>
                                    <View style={{ flex: 1 }}><Text style={styles.paymentOptionTitle}>UPI (GPay, PhonePe, Paytm)</Text></View>
                                    <View style={[styles.radioCircle, paymentMethod === 'upi' && styles.radioCircleActive]}>
                                        {paymentMethod === 'upi' && <View style={styles.radioInner} />}
                                    </View>
                                </TouchableOpacity>

                                <TouchableOpacity style={styles.paymentOption} onPress={() => setPaymentMethod('card')} disabled={isProcessing}>
                                    <View style={styles.paymentIconBox}><Ionicons name="card-outline" size={24} color="#0284C7" /></View>
                                    <View style={{ flex: 1 }}><Text style={styles.paymentOptionTitle}>Credit / Debit Card</Text></View>
                                    <View style={[styles.radioCircle, paymentMethod === 'card' && styles.radioCircleActive]}>
                                        {paymentMethod === 'card' && <View style={styles.radioInner} />}
                                    </View>
                                </TouchableOpacity>

                                <View style={styles.secureBadge}>
                                    <Ionicons name="lock-closed" size={14} color="#10B981" />
                                    <Text style={styles.secureBadgeText}>100% Secure & Encrypted Payment</Text>
                                </View>

                                <TouchableOpacity style={[styles.confirmButton, isProcessing && { opacity: 0.8 }]} activeOpacity={0.8} onPress={handleFinalPayment} disabled={isProcessing}>
                                    {isProcessing ? (
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                            <ActivityIndicator color="#fff" size="small" />
                                            <Text style={styles.confirmButtonText}>Processing Payment...</Text>
                                        </View>
                                    ) : (
                                        <>
                                            <Text style={styles.confirmButtonText}>Payment unavailable</Text>
                                            <Ionicons name="shield-checkmark" size={20} color="#fff" />
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        )}
                    </Animated.View>
                </View>
            )}
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#fff" },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },

    // 🌟 Feature 1 Styles (Carousel)
    carouselContainer: { height: 350, backgroundColor: "#E2E8F0" },
    carouselImage: { width: width, height: 350 },
    dotContainer: { flexDirection: "row", position: "absolute", bottom: 50, alignSelf: "center", gap: 8 },
    dot: { height: 8, borderRadius: 4, backgroundColor: "#fff" },

    topBar: { position: "absolute", top: 40, left: 20, right: 20, flexDirection: "row", justifyContent: "space-between", zIndex: 10 },
    iconButton: { backgroundColor: "rgba(255, 255, 255, 0.95)", width: 44, height: 44, borderRadius: 22, justifyContent: "center", alignItems: "center", elevation: 4 },
    content: { padding: 24, paddingTop: 30, backgroundColor: "#fff", borderTopLeftRadius: 30, borderTopRightRadius: 30, marginTop: -30 },
    categoryTag: { backgroundColor: "#F0F9FF", alignSelf: "flex-start", paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, marginBottom: 12 },
    categoryText: { color: "#0284C7", fontWeight: "700", fontSize: 12, textTransform: "uppercase" },
    title: { fontSize: 28, fontWeight: "900", color: "#111", lineHeight: 34, marginBottom: 8 },
    locationRow: { flexDirection: "row", alignItems: "center" },
    location: { fontSize: 16, color: "#666", fontWeight: "600" },
    divider: { height: 1, backgroundColor: "#eee", marginVertical: 24 },
    sectionTitle: { fontSize: 20, fontWeight: "800", marginBottom: 12, color: "#222" },
    description: { fontSize: 16, color: "#555", lineHeight: 26, fontWeight: "400" },

    // 🌟 Feature 2 Styles (Reviews)
    ratingHeader: { flexDirection: "row", alignItems: "center", marginBottom: 16, gap: 12 },
    ratingBadge: { flexDirection: "row", alignItems: "center", backgroundColor: "#FEF3C7", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, gap: 4 },
    ratingTextMain: { fontSize: 18, fontWeight: "800", color: "#B45309" },
    reviewCount: { fontSize: 15, color: "#64748B", fontWeight: "500" },
    reviewCard: { backgroundColor: "#F8FAFC", padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "#E2E8F0" },
    reviewerInfo: { flexDirection: "row", alignItems: "center", marginBottom: 10, gap: 12 },
    reviewerAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#0284C7", justifyContent: "center", alignItems: "center" },
    avatarText: { color: "#fff", fontSize: 16, fontWeight: "800" },
    reviewerName: { fontSize: 16, fontWeight: "700", color: "#111" },
    reviewDate: { fontSize: 13, color: "#64748B" },
    reviewText: { fontSize: 15, color: "#334155", lineHeight: 22, fontStyle: "italic" },

    bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 24, paddingVertical: 16, backgroundColor: "#fff", borderTopWidth: 1, borderColor: "#eee", elevation: 10 },
    priceLabel: { fontSize: 13, color: "#666", fontWeight: "700", marginBottom: 4 },
    priceValue: { fontSize: 24, fontWeight: "900", color: "#111" },
    month: { fontSize: 15, color: "#666", fontWeight: "600" },
    unlockedNumber: { fontSize: 22, fontWeight: "900", color: "#10B981" },
    callButton: { backgroundColor: "#10B981", paddingVertical: 14, paddingHorizontal: 24, borderRadius: 14, flexDirection: "row", alignItems: "center" },
    bookButton: { backgroundColor: "#0284C7", paddingVertical: 16, paddingHorizontal: 32, borderRadius: 14 },
    bookButtonText: { color: "#fff", fontSize: 16, fontWeight: "800" },

    splitterContainer: { backgroundColor: "#F8FAFC", borderRadius: 20, padding: 20, borderWidth: 1, borderColor: "#E2E8F0" },
    splitterHeader: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
    splitterTitle: { fontSize: 18, fontWeight: "800", color: "#111", marginLeft: 8 },
    splitterSub: { fontSize: 14, color: "#64748B", marginBottom: 20 },
    splitterControls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#fff", borderRadius: 16, padding: 8, elevation: 2 },
    splitBtn: { width: 44, height: 44, backgroundColor: "#F1F5F9", borderRadius: 12, justifyContent: "center", alignItems: "center" },
    splitCount: { fontSize: 18, fontWeight: "700", color: "#111" },
    splitResult: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderColor: "#E2E8F0" },
    splitResultLabel: { fontSize: 15, color: "#475569", fontWeight: "600" },
    splitResultValue: { fontSize: 22, fontWeight: "900", color: "#0284C7" },

    overlay: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.5)", zIndex: 90 },
    bottomSheet: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: "#fff", borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, zIndex: 100, elevation: 20 },
    sheetHandle: { width: 40, height: 5, backgroundColor: "#ddd", borderRadius: 3, alignSelf: "center", marginBottom: 16 },
    sheetHeader: { marginBottom: 20 },
    sheetTitle: { fontSize: 22, fontWeight: "800", color: "#111", marginBottom: 6 },
    sheetSub: { fontSize: 14, color: "#666", lineHeight: 20 },
    planCard: { position: "relative", flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: "#F8FAFC", padding: 16, borderRadius: 16, borderWidth: 2, borderColor: "#E2E8F0", marginBottom: 16 },
    planCardActive: { backgroundColor: "#F0F9FF", borderColor: "#0284C7" },
    planInfo: { flex: 1, paddingRight: 10 },
    planTitle: { fontSize: 16, fontWeight: "800", color: "#111", marginBottom: 4 },
    planSub: { fontSize: 13, color: "#64748B", lineHeight: 18 },
    planPriceBox: { alignItems: "center", gap: 8 },
    planPrice: { fontSize: 20, fontWeight: "900", color: "#111" },
    radioCircle: { height: 22, width: 22, borderRadius: 11, borderWidth: 2, borderColor: "#CBD5E1", alignItems: "center", justifyContent: "center" },
    radioCircleActive: { borderColor: "#0284C7" },
    radioInner: { height: 10, width: 10, borderRadius: 5, backgroundColor: "#0284C7" },
    badgeContainer: { position: "absolute", top: -10, left: 16, backgroundColor: "#FF385C", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    badgeText: { color: "#fff", fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
    paymentHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
    paymentHeaderTitle: { fontSize: 20, fontWeight: "800", color: "#111" },
    amountBox: { backgroundColor: "#F8FAFC", padding: 20, borderRadius: 16, alignItems: "center", marginBottom: 24, borderWidth: 1, borderColor: "#E2E8F0" },
    amountLabel: { fontSize: 14, color: "#64748B", fontWeight: "600", marginBottom: 4 },
    amountValue: { fontSize: 32, fontWeight: "900", color: "#111" },
    paymentSectionTitle: { fontSize: 16, fontWeight: "700", color: "#111", marginBottom: 12 },
    paymentOption: { flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#F1F5F9" },
    paymentIconBox: { width: 40, height: 40, backgroundColor: "#F0F9FF", borderRadius: 10, justifyContent: "center", alignItems: "center", marginRight: 12 },
    paymentOptionTitle: { fontSize: 16, fontWeight: "600", color: "#334155" },
    secureBadge: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, marginVertical: 20 },
    secureBadgeText: { fontSize: 13, color: "#10B981", fontWeight: "600" },
    confirmButton: { backgroundColor: "#111", flexDirection: "row", justifyContent: "center", alignItems: "center", height: 56, borderRadius: 16, gap: 10, marginTop: 10 },
    confirmButtonText: { color: "#fff", fontSize: 18, fontWeight: "800" }
});
