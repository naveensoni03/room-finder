import { useRouter } from 'expo-router';
import { ScrollView, Text, TextInput, Pressable, StyleSheet, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReactNode } from 'react';

export function FeatureScreen({ title, children }: { title: string; children: ReactNode }) {
    const router = useRouter(); const insets = useSafeAreaInsets();
    return <ScrollView style={ui.screen} contentContainerStyle={[ui.content, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}><Text style={ui.link}>← Back</Text></Pressable>
        <Text style={ui.title}>{title}</Text>{children}
    </ScrollView>;
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
    return <><Text style={ui.label}>{label}</Text><TextInput accessibilityLabel={label} style={[ui.input, props.multiline && { minHeight: 100, textAlignVertical: 'top' }]} {...props} /></>;
}
export function Button({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
    return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={[ui.button, disabled && { opacity: 0.5 }]}><Text style={ui.buttonText}>{title}</Text></Pressable>;
}
export const ui = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#F7F7F4' }, content: { paddingHorizontal: 20, width: '100%', maxWidth: 760, alignSelf: 'center' },
    title: { fontSize: 29, fontWeight: '900', color: '#263532', marginVertical: 20 },
    label: { color: '#354440', fontWeight: '700', marginTop: 16, marginBottom: 8 },
    input: { borderWidth: 1, borderColor: '#D8DDD4', borderRadius: 12, backgroundColor: '#fff', color: '#263532', minHeight: 52, padding: 13 },
    button: { backgroundColor: '#A35131', borderRadius: 12, minHeight: 50, padding: 13, marginTop: 15, justifyContent: 'center', alignItems: 'center' },
    buttonText: { color: '#fff', fontWeight: '800', fontSize: 15 },
    link: { color: '#A35131', fontWeight: '800', paddingVertical: 10 },
    muted: { color: '#65716B', lineHeight: 22, marginVertical: 6 },
    error: { color: '#A33E36', marginVertical: 12 },
    card: { backgroundColor: '#fff', borderRadius: 18, padding: 18, marginVertical: 10 },
    heading: { color: '#263532', fontWeight: '800', fontSize: 18 },
});
