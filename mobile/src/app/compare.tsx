import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoomPhoto } from '../components/room-photo';
import { fetchProperties } from '../services/api';

type Room = { id: number; title: string; location: string; price: string; deposit?: string; move_in_fee?: string; move_in_total?: string; availability_updated_at?: string | null; availability_freshness?: string; owner_verified?: boolean; missing_details?: string[]; open_reports_count?: number; category_name?: string; image_url?: string; furnished?: boolean; meals_included?: boolean; sharing?: string; college_distance_km?: string; is_available: boolean; source_url?: string; amenities?: { id: number; name: string }[] };

export default function CompareScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { ids } = useLocalSearchParams<{ ids: string }>();
    const [rooms, setRooms] = useState<Room[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    useEffect(() => {
        let active = true;
        const selected = (ids || '').split(',').filter(id => /^\d+$/.test(id)).slice(0, 3);
        fetchProperties().then(data => {
            if (!active) return;
            const all: Room[] = Array.isArray(data) ? data : data?.results ?? [];
            const found = selected.map(id => all.find(room => String(room.id) === id));
            if (found.some(room => !room)) setError('Some selected rooms are no longer available. Choose rooms again.');
            else setRooms(found.filter((room): room is Room => !!room));
        }).catch(() => { if (active) setError('Rooms could not be loaded. Please go back and try again.'); })
          .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [ids]);
    const money = (value?: string) => value == null || value === '' ? 'Not specified' : `Rs. ${Number(value).toLocaleString('en-IN')}`;
    return <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={23} color="#263532" /><Text style={styles.backText}>Saved rooms</Text></Pressable>
        <Text style={styles.heading}>Compare rooms</Text>
        <Text style={styles.subtitle}>Check the details side by side before you choose.</Text>
        {loading ? <ActivityIndicator style={{ marginTop: 40 }} color="#A35131" size="large" /> : error || rooms.length < 2 ? <Text style={styles.empty}>{error || 'Some selected rooms are no longer available. Choose rooms again.'}</Text> :
        <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.columns}>
            {rooms.map(room => <ScrollView key={room.id} style={styles.column} contentContainerStyle={styles.card}>
                <RoomPhoto url={room.image_url} style={styles.photo} />
                <Text style={styles.title}>{room.title}</Text><Text style={styles.location}>{room.location}</Text>
                {[
                    ['Monthly rent', money(room.price)], ['Deposit', money(room.deposit)], ['One-time move-in fee', money(room.move_in_fee)], ['Estimated move-in total', money(room.move_in_total ?? String(Number(room.price) + Number(room.deposit || 0) + Number(room.move_in_fee || 0)))], ['Type', room.category_name || 'Not specified'],
                    ['Sharing', room.sharing || 'Not specified'], ['Furnished', room.furnished ? 'Yes' : 'Not listed'], ['Meals', room.meals_included ? 'Included' : 'Not listed'],
                    ['College distance', room.college_distance_km != null ? `${room.college_distance_km} km` : 'Not specified'],
                    ['Facilities', room.amenities?.map(item => item.name).join(', ') || 'Not listed'],
                    ['Availability', room.is_available ? 'Available' : 'Occupied'],
                    ['Availability freshness', room.availability_freshness === 'fresh' ? 'Confirmed in last 7 days' : room.availability_freshness === 'needs_confirmation' ? 'Needs confirmation' : room.availability_freshness === 'stale' ? 'Stale · confirm with owner' : 'Not yet confirmed'],
                    ['Last availability update', room.availability_updated_at ? new Date(room.availability_updated_at).toLocaleDateString() : 'Not recorded'],
                    ['Owner review', room.owner_verified ? 'Reviewed by RoomFinder' : 'Not reviewed'],
                    ['Details missing', room.missing_details?.length ? room.missing_details.join(', ') : 'No key details missing'],
                    ['Open community reports', String(room.open_reports_count ?? 0)],
                ].map(([label, value]) => <View key={label} style={styles.row}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text></View>)}
                <Pressable style={styles.button} onPress={() => router.push(`/room/${room.id}`)}><Text style={styles.buttonText}>View room</Text></Pressable>
            </ScrollView>)}
        </ScrollView>}
    </View>;
}
const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#F8FAFC', paddingHorizontal: 18 }, back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 }, backText: { color: '#263532', fontWeight: '700' },
    heading: { fontSize: 29, fontWeight: '900', color: '#263532' }, subtitle: { color: '#66756F', marginTop: 6, marginBottom: 18 }, columns: { gap: 12, paddingBottom: 24 },
    column: { width: 250, backgroundColor: '#fff', borderRadius: 18, borderColor: '#E5E9E5', borderWidth: 1 }, card: { padding: 12, paddingBottom: 20 }, photo: { width: '100%', height: 140, borderRadius: 12 },
    title: { fontWeight: '800', fontSize: 16, color: '#263532', marginTop: 12 }, location: { color: '#697970', marginTop: 5, marginBottom: 12 }, row: { borderTopWidth: 1, borderTopColor: '#EDF0ED', paddingVertical: 10 },
    label: { color: '#78857E', fontSize: 12 }, value: { color: '#263532', fontWeight: '700', marginTop: 3 }, button: { backgroundColor: '#A35131', borderRadius: 10, padding: 12, alignItems: 'center', marginTop: 12 }, buttonText: { color: '#fff', fontWeight: '800' }, empty: { color: '#697970', marginTop: 32, textAlign: 'center' },
});
