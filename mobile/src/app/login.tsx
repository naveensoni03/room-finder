import { Ionicons } from "@expo/vector-icons";
import { roomFallback } from "../components/room-photo";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, ImageBackground, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

export default function LoginScreen() {
    const [slideAnim] = useState(() => new Animated.Value(50));
    const [fadeAnim] = useState(() => new Animated.Value(0));
    const [isFocused, setIsFocused] = useState(false);

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 800,
                useNativeDriver: false,
            }),
            Animated.spring(slideAnim, {
                toValue: 0,
                tension: 40,
                friction: 7,
                useNativeDriver: false,
            })
        ]).start();
    }, [fadeAnim, slideAnim]);

    return (
        <ImageBackground
            source={roomFallback}
            style={styles.bgImage}
            resizeMode="cover" /* 🛠️ Image warning fix ki */
        >
            <View style={styles.overlay} />

            <View style={styles.container}>
                <Animated.View style={[styles.contentWrapper, {
                    opacity: fadeAnim,
                    transform: [{ translateY: slideAnim }]
                }]}>

                    <View style={styles.header}>
                        <Ionicons name="home" size={45} color="#fff" style={styles.headerIcon} />
                        <Text style={styles.title}>RoomFinder</Text>
                        <Text style={styles.subtitle}>Find your perfect space today</Text>
                    </View>

                    {/* Premium Transparent Glass Card */}
                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Welcome Back 👋</Text>

                        <Text style={styles.inputLabel}>Mobile Number</Text>
                        <View style={[styles.inputWrapper, isFocused && styles.inputWrapperFocused]}>
                            <Ionicons name="call" size={20} color={isFocused ? "#111" : "#888"} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                placeholder="+91 00000 00000"
                                keyboardType="phone-pad"
                                placeholderTextColor="#aaa"
                                onFocus={() => setIsFocused(true)}
                                onBlur={() => setIsFocused(false)}
                            />
                        </View>

                        <Pressable
                            onPress={() => router.replace("/(tabs)")}
                            style={({ pressed }) => [styles.studentButton, pressed && styles.buttonPressed]}
                        >
                            <Text style={styles.buttonText}>Continue as Student</Text>
                            <Ionicons name="arrow-forward" size={20} color="#fff" />
                        </Pressable>

                        <Text style={{ color: '#444', textAlign: 'center', marginBottom: 15 }}>Student access is a demo. Phone verification is not active.</Text>

                        <Pressable
                            onPress={() => router.push('/owner')}
                            style={({ pressed }) => [styles.ownerButton, pressed && styles.buttonPressed]}
                        >
                            <Text style={styles.ownerButtonText}>Login as Owner</Text>
                            <Ionicons name="arrow-forward" size={20} color="#111" />
                        </Pressable>
                    </View>

                </Animated.View>
            </View>
        </ImageBackground>
    );
}

const styles = StyleSheet.create({
    bgImage: {
        flex: 1,
        width: "100%",
        height: "100%",
        justifyContent: "center",
    },
    overlay: {
        position: "absolute",
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: "rgba(0,0,0,0.5)",
    },
    container: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    contentWrapper: {
        width: "100%",
        maxWidth: 420,
    },
    header: {
        alignItems: "center",
        marginBottom: 35,
    },
    headerIcon: {
        marginBottom: 10,
    },
    title: {
        fontSize: 40,
        fontWeight: "900",
        color: "#fff",
        letterSpacing: 1,
    },
    subtitle: {
        fontSize: 16,
        color: "#ddd",
        marginTop: 5,
        fontWeight: "500",
    },
    card: {
        // ✨ Glassmorphism Effect: White color with 80% opacity
        backgroundColor: "rgba(255, 255, 255, 0.82)",
        padding: 28,
        borderRadius: 24,
        boxShadow: "0px 15px 35px rgba(0, 0, 0, 0.2)",
        elevation: 10,
    },
    cardTitle: {
        fontSize: 24,
        fontWeight: "800",
        color: "#111",
        marginBottom: 25,
        textAlign: "center",
    },
    inputLabel: {
        fontSize: 14,
        fontWeight: "700",
        color: "#444",
        marginBottom: 8,
        marginLeft: 4,
    },
    inputWrapper: {
        flexDirection: "row",
        alignItems: "center",
        // Halka transparent input box
        backgroundColor: "rgba(255, 255, 255, 0.5)",
        borderWidth: 1.5,
        borderColor: "rgba(0,0,0,0.1)",
        borderRadius: 16,
        paddingHorizontal: 16,
        marginBottom: 25,
    },
    inputWrapperFocused: {
        borderColor: "#111",
        backgroundColor: "#fff",
    },
    inputIcon: {
        marginRight: 12,
    },
    input: {
        flex: 1,
        paddingVertical: 18,
        fontSize: 16,
        color: "#111",
        fontWeight: "600",
    },
    studentButton: {
        backgroundColor: "#111",
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        padding: 18,
        borderRadius: 16,
        marginBottom: 15,
        boxShadow: "0px 8px 15px rgba(0, 0, 0, 0.2)",
        elevation: 5,
    },
    buttonText: {
        color: "#fff",
        fontWeight: "700",
        fontSize: 16,
        marginRight: 10,
    },
    ownerButton: {
        backgroundColor: "rgba(255, 255, 255, 0.6)",
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        padding: 18,
        borderRadius: 16,
        borderWidth: 1.5,
        borderColor: "#111",
    },
    ownerButtonText: {
        color: "#111",
        fontWeight: "700",
        fontSize: 16,
        marginRight: 10,
    },
    buttonPressed: {
        transform: [{ scale: 0.96 }],
        opacity: 0.9,
    }
});
