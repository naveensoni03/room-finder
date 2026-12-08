import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SourceScreen() {
  const router = useRouter();
  const { url } = useLocalSearchParams<{ url?: string }>();
  const insets = useSafeAreaInsets();
  let allowed = false;
  try { const parsed = new URL(url || ''); allowed = parsed.protocol === 'https:' && ['lscsmartliving.com', 'kyasti.com', 'nestus.in'].includes(parsed.hostname); } catch { /* Invalid URL */ }
  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <Pressable onPress={() => router.back()} style={styles.header}><Text style={styles.text}>← Back to RoomFinder</Text></Pressable>
    {allowed ? <WebView source={{ uri: url! }} style={{ flex: 1 }} originWhitelist={['https://*']} setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={request => { try { const target = new URL(request.url); return target.protocol === 'https:' && ['lscsmartliving.com', 'kyasti.com', 'nestus.in'].includes(target.hostname); } catch { return false; } }} />
      : <Text style={styles.text}>This source is unavailable inside the app.</Text>}
  </View>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: '#fff' }, header: { padding: 18 }, text: { color: '#263532', fontWeight: '700' } });
