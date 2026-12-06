import { useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, Text, TextInput, View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { studentAuth } from '../services/student-api';

export default function LoginScreen() {
    const [mode, setMode] = useState<'login' | 'register'>('login');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    async function submit() {
        setBusy(true); setError('');
        try { await studentAuth(mode, { name: name.trim(), email: email.trim(), password }); router.replace('/(tabs)'); }
        catch (caught) { setError(caught instanceof Error ? caught.message : 'Sign-in failed. Check your connection.'); }
        finally { setBusy(false); }
    }
    return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.brand}>ROOMFINDER</Text><Text style={styles.title}>Your next place starts here.</Text>
            <View style={styles.card}>
                <Text style={styles.heading}>{mode === 'register' ? 'Create student account' : 'Student sign in'}</Text>
                {mode === 'register' && <><Text style={styles.label}>Your name</Text><TextInput accessibilityLabel="Student name" style={styles.input} value={name} onChangeText={setName} placeholder="Your name" /></>}
                <Text style={styles.label}>Email address</Text><TextInput accessibilityLabel="Student email" style={styles.input} value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
                <Text style={styles.label}>Password</Text><TextInput accessibilityLabel="Student password" style={styles.input} value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
                {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                <Pressable style={styles.button} onPress={submit} disabled={busy}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{mode === 'register' ? 'Create account' : 'Sign in'}</Text>}</Pressable>
                <Pressable onPress={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}><Text style={styles.link}>{mode === 'login' ? 'New student? Create an account' : 'Already registered? Sign in'}</Text></Pressable>
                <Pressable onPress={() => router.push('/owner')}><Text style={styles.link}>Owner sign in</Text></Pressable>
                <Pressable onPress={() => router.replace('/(tabs)')}><Text style={styles.link}>Browse rooms as a guest</Text></Pressable>
            </View>
        </ScrollView>
    </KeyboardAvoidingView>;
}
const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#F7F5EF' },
    content: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingVertical: 60, maxWidth: 520, width: '100%', alignSelf: 'center' },
    brand: { color: '#A35131', fontWeight: '900', letterSpacing: 3, marginBottom: 15 },
    title: { fontSize: 34, fontWeight: '900', color: '#263532', marginBottom: 26 },
    card: { backgroundColor: '#fff', padding: 22, borderRadius: 24 },
    heading: { fontSize: 23, fontWeight: '800', color: '#263532', marginBottom: 15 },
    label: { marginBottom: 7, marginTop: 12, fontWeight: '700', color: '#354440' },
    input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: '#D8DDD4', paddingHorizontal: 14, color: '#263532' },
    button: { minHeight: 52, backgroundColor: '#A35131', borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 20 },
    buttonText: { color: '#fff', fontWeight: '800', fontSize: 16 },
    link: { textAlign: 'center', color: '#A35131', paddingVertical: 13, fontWeight: '700' },
    error: { color: '#A33E36', marginTop: 14 },
});
