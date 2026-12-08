import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TermsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
    <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={23} color="#263532" /><Text style={styles.backText}>Profile</Text></Pressable>
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>ROOMFINDER</Text><Text style={styles.title}>Owner partnership terms</Text>
      <View style={styles.notice}><Text style={styles.noticeText}>Draft proposal - final terms are not yet available.</Text></View>
      <Text style={styles.heading}>Proposed commission</Text>
      <Text style={styles.body}>When a student finds a room or PG through RoomFinder and completes a first deal with an owner, the proposed commission for RoomFinder is 20% of the first month rent. Payment timing and the final terms must be agreed with the owner before any commission is payable.</Text>
      <Text style={styles.heading}>Student contact fee</Text>
      <Text style={styles.body}>A contact package of Rs. 50 for 5 owner contacts is proposed for students. The final package and payment terms are still to be confirmed. Online payment is not available yet, and no contact fee is currently collected in the app.</Text>
      <Text style={styles.heading}>Owner agreement</Text>
      <Text style={styles.body}>This proposal does not by itself confirm an owner partnership. The owner and RoomFinder must agree on the final terms, including the commission calculation and payment timing.</Text>
      <Text style={styles.heading}>Privacy policy</Text><Text style={styles.body}>The privacy policy and complete terms are being prepared.</Text>
    </ScrollView>
  </View>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC', paddingHorizontal: 20 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 }, backText: { color: '#263532', fontWeight: '700' },
  content: { paddingBottom: 50 }, eyebrow: { color: '#A35131', fontWeight: '900', letterSpacing: 2, marginTop: 20 },
  title: { color: '#263532', fontSize: 30, fontWeight: '900', marginTop: 8 }, notice: { backgroundColor: '#FFF1DD', borderRadius: 12, padding: 14, marginTop: 20 },
  noticeText: { color: '#704B1D', fontWeight: '700' }, heading: { color: '#263532', fontSize: 19, fontWeight: '800', marginTop: 24 }, body: { color: '#4F5F58', fontSize: 15, lineHeight: 24, marginTop: 8 },
});
