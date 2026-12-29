import { useLocalSearchParams, useRouter } from "expo-router";
import {
    View, Text, StyleSheet, TouchableOpacity, Platform,
    ActivityIndicator, Alert, Animated, Dimensions, Easing, TextInput
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import RazorpayCheckout from 'react-native-razorpay';
import { useEffect, useState } from "react";
import { API_BASE_URL } from "../../services/api";
import { RoomPhoto } from "../../components/room-photo";
import { getSavedIds, setSaved } from "../../services/wishlist";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createContactPurchase, getContactWallet, studentToken, unlockContact, verifyContactPurchase, type ContactWallet } from '../../services/student-api';

const { height, width } = Dimensions.get("window");

export default function RoomDetailsScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const [roomDetails, setRoomDetails] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [retryCount, setRetryCount] = useState(0);
    const [screenOpacity] = useState(() => new Animated.Value(0));

    const [isSaved, setIsSaved] = useState(false);
    const [roommates, setRoommates] = useState(1);

    const [showBottomSheet, setShowBottomSheet] = useState(false);
    const [contactWallet, setContactWallet] = useState<ContactWallet | null>(null);
    const [contactNumber, setContactNumber] = useState('');
    const [contactBusy, setContactBusy] = useState(false);
    const [contactError, setContactError] = useState('');
    const [question, setQuestion] = useState('');
    const [answer, setAnswer] = useState('');
    const [answerBusy, setAnswerBusy] = useState(false);

    const [heartScale] = useState(() => new Animated.Value(1));
    const [scrollY] = useState(() => new Animated.Value(0));
    const [fadeAnim] = useState(() => new Animated.Value(0));
    const [slideUpAnim] = useState(() => new Animated.Value(50));
    const [bottomBarAnim] = useState(() => new Animated.Value(100));
    const [bottomSheetAnim] = useState(() => new Animated.Value(height));
    const [overlayOpacity] = useState(() => new Animated.Value(0));

    const [scrollX] = useState(() => new Animated.Value(0));

    useEffect(() => {
        // 🌟 127.0.0.1 ko hatakar 10.0.2.2 kar diya hai
        getSavedIds().then(ids => setIsSaved(ids.includes(String(id)))).catch(() => setIsSaved(false));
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
    }, [loading, screenOpacity, fadeAnim, slideUpAnim, bottomBarAnim]);

    const toggleSave = async () => {
        if (!await studentToken()) { router.push('/login'); return; }
        setSaved(String(id), !isSaved).then(() => setIsSaved(!isSaved)).catch(() => Alert.alert('Unable to save', 'Please try again.'));
        Animated.sequence([
            Animated.timing(heartScale, { toValue: 0.7, duration: 100, useNativeDriver: false }),
            Animated.spring(heartScale, { toValue: 1, friction: 3, tension: 40, useNativeDriver: false })
        ]).start();
    };

    const openBottomSheet = async () => {
        if (!await studentToken()) { router.push('/login'); return; }
        setContactNumber('');
        setContactError('');
        setShowBottomSheet(true);
        Animated.parallel([
            Animated.timing(overlayOpacity, { toValue: 1, duration: 300, useNativeDriver: false }),
            Animated.timing(bottomSheetAnim, { toValue: 0, duration: 400, easing: Easing.out(Easing.back(1.05)), useNativeDriver: false })
        ]).start();
        setContactBusy(true);
        try { setContactWallet(await getContactWallet()); }
        catch (error) { setContactError(error instanceof Error ? error.message : 'Contact wallet could not load.'); }
        finally { setContactBusy(false); }
    };

    const unlockOwnerContact = async () => {
        setContactBusy(true);
        setContactError('');
        try {
            const result = await unlockContact(Number(id));
            setContactNumber(result.contact);
            setContactWallet(current => current ? { ...current, credits: result.credits } : current);
        } catch (error) {
            setContactError(error instanceof Error ? error.message : 'Owner contact could not be unlocked.');
        } finally { setContactBusy(false); }
    };

    const buyContactCredits = async () => {
        if (Platform.OS === 'web') { setContactError('Contact credit purchases are available in the Android and iOS apps.'); return; }
        setContactBusy(true);
        setContactError('');
        try {
            const order = await createContactPurchase();
            const payment = await RazorpayCheckout.open({
                key: order.key_id,
                amount: order.amount,
                currency: order.currency,
                order_id: order.order_id,
                name: 'RoomFinder',
                description: `${order.credits} owner contact credits`,
                theme: { color: '#A35131' },
            });
            const verified = await verifyContactPurchase({
                razorpay_order_id: payment.razorpay_order_id,
                razorpay_payment_id: payment.razorpay_payment_id,
                razorpay_signature: payment.razorpay_signature,
            });
            setContactWallet(current => current ? { ...current, credits: verified.credits } : current);
        } catch (error: any) {
            setContactError(error?.description || error?.message || 'Payment cancelled or could not be verified.');
        } finally { setContactBusy(false); }
    };

    const askListing = async (value = question) => {
        const prompt = value.trim();
        if (!prompt) return;
        setQuestion(prompt);
        setAnswerBusy(true);
        setAnswer('');
        try {
            const response = await fetch(`${API_BASE_URL}/properties/${id}/ask/`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question: prompt }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.question?.[0] || data.detail || 'Could not answer this question.');
            setAnswer(data.answer);
        } catch (caught) {
            setAnswer(caught instanceof Error ? caught.message : 'Could not answer this question.');
        } finally {
            setAnswerBusy(false);
        }
    };

    const closeBottomSheet = () => {
        Animated.parallel([
            Animated.timing(overlayOpacity, { toValue: 0, duration: 250, useNativeDriver: false }),
            Animated.timing(bottomSheetAnim, { toValue: height, duration: 250, easing: Easing.in(Easing.ease), useNativeDriver: false })
        ]).start(() => {
            setShowBottomSheet(false);
        });
    };

    if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#A35131" /><Text>Loading room...</Text></View>;
    if (loadError || !roomDetails) return <View style={styles.center}><Text>Unable to load this room.</Text><TouchableOpacity onPress={() => { setLoadError(false); setLoading(true); setRetryCount(count => count + 1); }}><Text>Try again</Text></TouchableOpacity></View>;

    const galleryImages = [...new Set<string | undefined>([roomDetails?.image_url, ...(roomDetails?.photos || []).map((photo: { image_url: string }) => photo.image_url)].filter(Boolean))];
    if (galleryImages.length === 0) galleryImages.push(undefined);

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
                        nestedScrollEnabled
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
                    <Text style={styles.description}>Listing information is loaded from RoomFinder’s database.</Text>
                    <TouchableOpacity
                        style={styles.sourceButton}
                        onPress={() => router.push({ pathname: '/source', params: { id: String(id) } })}
                        accessibilityRole="button"
                    >
                        <Ionicons name="document-text-outline" size={18} color="#A35131" />
                        <Text style={styles.sourceButtonText}>View source details</Text>
                    </TouchableOpacity>
                    {roomDetails?.owner_verified && <Text style={styles.description}>✓ Owner details reviewed by admin</Text>}

                    <View style={styles.locationRow}>
                        <Ionicons name="location" size={18} color="#007AFF" />
                        <Text style={styles.location}> {roomDetails?.location}</Text>
                    </View>

                    <View style={styles.trustCard}>
                        <Text style={styles.sectionTitle}>Listing freshness and trust</Text>
                        <Text style={styles.trustLine}>Availability: {roomDetails.is_available ? 'Marked available' : 'Marked occupied'} · {roomDetails.availability_freshness === 'fresh' ? 'confirmed in the last 7 days' : roomDetails.availability_freshness === 'needs_confirmation' ? 'needs confirmation' : roomDetails.availability_freshness === 'stale' ? 'stale' : 'not confirmed yet'}</Text>
                        <Text style={styles.trustLine}>Last availability update: {roomDetails.availability_updated_at ? new Date(roomDetails.availability_updated_at).toLocaleDateString() : 'Not recorded'}</Text>
                        <Text style={styles.trustLine}>Owner review: {roomDetails.owner_verified ? 'Reviewed by RoomFinder' : 'Not reviewed'}</Text>
                        <Text style={styles.trustLine}>Missing details: {roomDetails.missing_details?.length ? roomDetails.missing_details.map((item: string) => item.replaceAll('_', ' ')).join(', ') : 'No key details missing'}</Text>
                        <Text style={styles.trustLine}>Open community reports: {roomDetails.open_reports_count ?? 0}</Text>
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
                    <Text style={styles.description}>Estimated move-in total: ₹{Number(roomDetails?.move_in_total ?? (Number(roomDetails?.price || 0) + Number(roomDetails?.deposit || 0) + Number(roomDetails?.move_in_fee || 0))).toLocaleString('en-IN')} (rent + deposit + listed one-time fee)</Text>
                    {Number(roomDetails?.move_in_fee) > 0 && <Text style={styles.description}>One-time move-in fee: ₹{Number(roomDetails.move_in_fee).toLocaleString('en-IN')}</Text>}
                    {Number(roomDetails?.deposit) > 0 && <Text style={styles.description}>Security deposit: ₹{Number(roomDetails.deposit).toLocaleString('en-IN')}</Text>}
                    {!!roomDetails?.rules && <Text style={styles.description}>House rules: {roomDetails.rules}</Text>}
                    {!!roomDetails?.amenities?.length && <Text style={styles.description}>Facilities: {roomDetails.amenities.map((item: { name: string }) => item.name).join(', ')}</Text>}
                    {!roomDetails.source_url && <Text style={styles.description}>{roomDetails.furnished ? 'Furnished' : 'Not furnished'} · {roomDetails.meals_included ? 'Meals included' : 'Meals not included'} · {roomDetails.sharing} sharing</Text>}
                    {!!roomDetails.college_name && <Text style={styles.description}>Nearby college: {roomDetails.college_name}{roomDetails.college_distance_km !== null ? ` · approx. ${roomDetails.college_distance_km} km (owner estimate)` : ''}</Text>}
                    {roomDetails.latitude !== null && roomDetails.longitude !== null && <TouchableOpacity onPress={() => router.push({ pathname: '/map', params: { property: String(id) } })}><Text style={styles.sectionTitle}>View location on map →</Text></TouchableOpacity>}
                    {!!roomDetails.owner && roomDetails.is_available && <TouchableOpacity onPress={() => router.push({ pathname: '/request-visit', params: { property: String(id) } })}><Text style={styles.sectionTitle}>Request a visit →</Text></TouchableOpacity>}
                    <TouchableOpacity onPress={() => router.push({ pathname: '/report', params: { property: String(id) } })}><Text style={styles.description}>Report a problem with this listing</Text></TouchableOpacity>

                    <View style={styles.qaCard}>
                        <Text style={styles.sectionTitle}>Ask about this room</Text>
                        <Text style={styles.qaHint}>Answers use only details saved in this listing. Missing information will be called out.</Text>
                        <View style={styles.qaChips}>
                            {['What is the move-in total?', 'Is it available?', 'Are meals included?'].map(prompt => <TouchableOpacity key={prompt} style={styles.qaChip} onPress={() => void askListing(prompt)}><Text style={styles.qaChipText}>{prompt}</Text></TouchableOpacity>)}
                        </View>
                        <TextInput style={styles.qaInput} accessibilityLabel="Ask a question about this room" value={question} onChangeText={setQuestion} onSubmitEditing={() => void askListing()} placeholder="Ask about rent, rules, facilities…" maxLength={300} returnKeyType="send" />
                        <TouchableOpacity style={styles.qaButton} disabled={answerBusy || !question.trim()} onPress={() => void askListing()}><Text style={styles.qaButtonText}>{answerBusy ? 'Checking listing…' : 'Ask'}</Text></TouchableOpacity>
                        {!!answer && <Text style={styles.qaAnswer}>{answer}</Text>}
                    </View>

                    <View style={styles.divider} />

                    {/* 🌟 Feature 2: Ratings & Reviews Section */}
                    <Text style={styles.sectionTitle}>Ratings & Reviews</Text>
                    <View style={styles.ratingHeader}>
                        <View style={styles.ratingBadge}>
                            <Ionicons name="star" size={20} color="#F59E0B" />
                            <Text style={styles.ratingTextMain}>{Number(roomDetails.rating).toFixed(1)}</Text>
                        </View>
                        <Text style={styles.reviewCount}>{roomDetails.reviews_count ? `Based on ${roomDetails.reviews_count} reviews` : 'No reviews yet'}</Text>
                    </View>


                    <View style={{ height: Math.max(140, insets.bottom + 120) }} />
                </Animated.View>
            </Animated.ScrollView>

            <Animated.View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) + 12, transform: [{ translateY: bottomBarAnim }] }]}>
                <View style={styles.priceInfo}>
                    <Text style={styles.priceLabel}>Monthly Rent</Text>
                    <Text style={styles.priceValue} numberOfLines={1}>₹{roomDetails?.price} <Text style={styles.month}>/mo</Text></Text>
                </View>
                {!!roomDetails.owner && !roomDetails.source_url && <TouchableOpacity style={styles.bookButton} onPress={openBottomSheet} activeOpacity={0.8}>
                    <Text style={styles.bookButtonText} numberOfLines={1}>Contact options</Text>
                </TouchableOpacity>}
            </Animated.View>

            {/* Owner contact wallet and payment */}
            {showBottomSheet && (
                <View style={StyleSheet.absoluteFill}>
                    <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
                        <TouchableOpacity style={{ flex: 1 }} onPress={closeBottomSheet} activeOpacity={1} />
                    </Animated.View>

                    <Animated.View style={[styles.bottomSheet, { paddingBottom: Math.max(insets.bottom, 24), transform: [{ translateY: bottomSheetAnim }] }]}>
                        <View style={styles.sheetHandle} />

                        <View>
                            <View style={styles.sheetHeader}>
                                <Ionicons name={contactNumber ? 'call-outline' : 'person-circle-outline'} size={32} color="#A35131" />
                                <Text style={styles.sheetTitle}>{contactNumber ? 'Owner contact' : 'Contact the owner'}</Text>
                                {contactBusy && <ActivityIndicator color="#A35131" />}
                                {!!contactNumber && <Text selectable style={styles.sheetSub}>{contactNumber}</Text>}
                                {!contactNumber && contactWallet && <Text style={styles.sheetSub}>You have {contactWallet.credits} contact {contactWallet.credits === 1 ? 'credit' : 'credits'}. One credit unlocks this owner’s phone number.</Text>}
                                {!contactNumber && contactWallet?.credits ? <TouchableOpacity style={styles.confirmButton} disabled={contactBusy} onPress={() => void unlockOwnerContact()}><Text style={styles.confirmButtonText}>{contactBusy ? 'Please wait…' : 'Unlock owner contact'}</Text></TouchableOpacity> : null}
                                {!contactNumber && contactWallet && !contactWallet.credits && <>
                                    <Text style={styles.sheetSub}>{contactWallet.purchase_enabled ? `Get ${contactWallet.package_credits} contact credits for Rs. ${contactWallet.package_price_rupees}.` : 'Contact purchases are temporarily unavailable. Please try again later.'}</Text>
                                    {contactWallet.purchase_enabled && <TouchableOpacity style={styles.confirmButton} disabled={contactBusy} onPress={() => void buyContactCredits()}><Text style={styles.confirmButtonText}>Buy {contactWallet.package_credits} credits · Rs. {contactWallet.package_price_rupees}</Text></TouchableOpacity>}
                                </>}
                                {!!contactError && <Text style={styles.sheetSub}>{contactError}</Text>}
                            </View>
                            <TouchableOpacity style={styles.confirmButton} activeOpacity={0.8} onPress={closeBottomSheet}>
                                <Text style={styles.confirmButtonText}>{contactNumber ? 'Done' : 'Close'}</Text>
                            </TouchableOpacity>
                        </View>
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
    sourceButton: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E6C9BC', backgroundColor: '#FFF9F6', flexDirection: 'row', alignItems: 'center', gap: 8 },
    sourceButtonText: { color: '#A35131', fontSize: 14, fontWeight: '700' },
    trustCard: { marginTop: 18, padding: 16, borderRadius: 16, backgroundColor: '#F7F7F4', borderWidth: 1, borderColor: '#E4E5DD', gap: 8 },
    trustLine: { color: '#53645D', fontSize: 14, lineHeight: 21 },
    qaCard: { marginTop: 20, padding: 16, borderRadius: 16, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
    qaHint: { color: '#64748B', fontSize: 14, lineHeight: 20, marginBottom: 12 },
    qaChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    qaChip: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 16, backgroundColor: '#FFF3EC' },
    qaChipText: { color: '#82462F', fontSize: 12, fontWeight: '700' },
    qaInput: { minHeight: 48, marginTop: 12, borderWidth: 1, borderColor: '#D6DDD7', borderRadius: 12, backgroundColor: '#fff', paddingHorizontal: 12, color: '#263532' },
    qaButton: { alignSelf: 'flex-start', backgroundColor: '#A35131', borderRadius: 10, paddingHorizontal: 18, paddingVertical: 11, marginTop: 10 },
    qaButtonText: { color: '#fff', fontWeight: '800' },
    qaAnswer: { color: '#263532', fontSize: 15, lineHeight: 22, marginTop: 14 },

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

    bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, backgroundColor: "#fff", borderTopWidth: 1, borderColor: "#eee", elevation: 10 },
    priceInfo: { flexShrink: 1 },
    priceLabel: { fontSize: 13, color: "#666", fontWeight: "700", marginBottom: 4 },
    priceValue: { fontSize: 22, fontWeight: "900", color: "#111", flexShrink: 1 },
    month: { fontSize: 15, color: "#666", fontWeight: "600" },
    bookButton: { backgroundColor: "#0284C7", paddingVertical: 16, paddingHorizontal: 18, borderRadius: 14 },
    bookButtonText: { color: "#fff", fontSize: 15, fontWeight: "800" },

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
