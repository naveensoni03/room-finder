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
      <View style={styles.notice}><Text style={styles.noticeText}>Contact payments are available only when payment setup is active. Commission applies only after owner agreement and confirmation.</Text></View>
      <Text style={styles.heading}>Proposed commission</Text>
      <Text style={styles.body}>If a student reports a completed first booking after unlocking that direct listing, the owner must have accepted the commission terms. The owner reviews the report and confirms the agreed first-month rent in the app. Only after owner confirmation is 20% of that rent recorded as payable. No payment is created for an unconfirmed report.</Text>
      <Text style={styles.heading}>Student contact fee</Text>
      <Text style={styles.body}>Students can purchase 5 contact credits for Rs. 50 when checkout is enabled. One credit unlocks one direct owner listing; unlocking the same listing again does not use another credit. Credits are added only after the server verifies a captured payment. Public source listings do not use contact credits.</Text>
      <Text style={styles.heading}>Owner agreement</Text>
      <Text style={styles.body}>This proposal does not by itself confirm an owner partnership. The owner and RoomFinder must agree on the final terms, including the commission calculation and payment timing.</Text>
      <Text style={styles.heading}>Privacy policy</Text><Text style={styles.body}>Do not make advance rent or deposit payments based only on an app listing. Verify the property, owner identity, availability, rent and deposit directly before signing or paying. Contact credits unlock the phone number; they do not guarantee a room, a booking, owner response or a refund from the owner. For payment support, use the in-app support contact shown in your account.</Text>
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
