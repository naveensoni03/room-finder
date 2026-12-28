import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_BASE_URL } from '../services/api';

type RoomSourceDetails = {
  title: string;
  location: string;
  price: string | number;
  description: string;
};

export default function SourceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [room, setRoom] = useState<RoomSourceDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    if (!id) {
      setError(true);
      setLoading(false);
      return;
    }

    fetch(`${API_BASE_URL}/properties/${encodeURIComponent(id)}/`)
      .then(response => {
        if (!response.ok) throw new Error('Listing details could not load.');
        return response.json();
      })
      .then(data => {
        if (active) setRoom(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <Pressable
        onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
        style={styles.back}
        accessibilityRole="button"
      >
        <Ionicons name="arrow-back" size={22} color="#263532" />
        <Text style={styles.backText}>Back to room</Text>
      </Pressable>

      <View style={styles.content}>
        <Ionicons name="document-text-outline" size={42} color="#A35131" />
        <Text style={styles.title}>Saved listing details</Text>
        <Text style={styles.body}>
          These details are loaded from RoomFinder’s database. This screen does not open or embed an external listing page.
        </Text>

        {loading ? <ActivityIndicator size="large" color="#A35131" /> : null}
        {error ? <Text style={styles.body}>Listing details could not be loaded. Please go back and try again.</Text> : null}
        {room ? (
          <View style={styles.card}>
            <Text style={styles.roomTitle}>{room.title}</Text>
            <Text style={styles.detail}>{room.location}</Text>
            <Text style={styles.rent}>₹{Number(room.price).toLocaleString('en-IN')} / month</Text>
            {!!room.description && <Text style={styles.detail}>{room.description}</Text>}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8F7F4' },
  back: { minHeight: 52, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  backText: { color: '#263532', fontSize: 16, fontWeight: '700' },
  content: { flex: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: 44, gap: 14 },
  title: { color: '#263532', fontSize: 24, fontWeight: '800', textAlign: 'center' },
  body: { color: '#5C6965', fontSize: 15, lineHeight: 23, textAlign: 'center' },
  card: { alignSelf: 'stretch', marginTop: 12, padding: 18, gap: 10, borderRadius: 16, backgroundColor: '#FFFFFF' },
  roomTitle: { color: '#263532', fontSize: 19, fontWeight: '800' },
  detail: { color: '#5C6965', fontSize: 15, lineHeight: 22 },
  rent: { color: '#A35131', fontSize: 18, fontWeight: '800' },
});
