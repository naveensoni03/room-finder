import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoomPhoto } from '../../components/room-photo';
import { fetchProperties } from '../../services/api';
import { loadFilters, filterQuery } from '../../services/filters';

type Room = {
    id: number; title: string; location: string; category_name: string;
    image_url: string; price: string; is_available: boolean; source_url?: string;
};

export default function SearchTab() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const [query, setQuery] = useState('');
    const [rooms, setRooms] = useState<Room[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    useFocusEffect(useCallback(() => {
        let active = true;
        setLoading(true);
        setError('');
        loadFilters().then(filters => fetchProperties(filterQuery(filters))).then(data => {
            if (active) setRooms(Array.isArray(data) ? data : data?.results ?? []);
        }).catch(caught => {
            if (active) setError(caught instanceof Error ? caught.message : 'Search could not load.');
        }).finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    // Retry intentionally restarts the request while this tab remains focused.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [retry]));
    const matches = useMemo(() => {
        const text = query.trim().toLowerCase();
        return rooms.filter(room => `${room.title} ${room.location} ${room.category_name}`.toLowerCase().includes(text));
    }, [rooms, query]);

    return (
        <View style={[styles.screen, { paddingTop: insets.top + 20 }]}>
            <Text style={styles.heading}>Search rooms</Text>
            <View style={styles.searchBox}>
                <Ionicons name="search-outline" size={23} color="#806C61" />
                <TextInput style={styles.input} placeholder="Search by city, area or room type"
                    accessibilityLabel="Search all rooms" value={query} onChangeText={setQuery}
                    autoCorrect={false} returnKeyType="search" />
                {!!query && <Pressable accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={10}>
                    <Ionicons name="close-circle" size={23} color="#806C61" />
                </Pressable>}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
                <Pressable onPress={() => router.push('/filters')}><Text style={styles.retry}>Budget & facilities filters</Text></Pressable>
                <Pressable onPress={() => router.push({ pathname: '/map', params: { search: query } })}><Text style={styles.retry}>Map view</Text></Pressable>
            </View>
            {loading ? <ActivityIndicator style={styles.loading} size="large" color="#A35131" />
                : error ? <View style={styles.loading}><Text>{error}</Text><Pressable onPress={() => setRetry(count => count + 1)}><Text style={styles.retry}>Try again</Text></Pressable></View>
                    : <>
                        <Text style={styles.count}>{matches.length} {matches.length === 1 ? 'room' : 'rooms'} found</Text>
                        <FlatList data={matches} keyExtractor={room => String(room.id)} keyboardShouldPersistTaps="handled"
                            keyboardDismissMode="on-drag" contentContainerStyle={styles.list}
                            ListEmptyComponent={<Text style={styles.empty}>No rooms found. Try a different area or room type.</Text>}
                            renderItem={({ item }) => <Pressable style={styles.card} accessibilityLabel={`View ${item.title}`}
                                onPress={() => router.push(`/room/${item.id}`)}>
                                <RoomPhoto url={item.image_url} style={styles.photo} />
                                <View style={styles.body}>
                                    <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
                                    <Text style={styles.location} numberOfLines={2}>{item.location}</Text>
                                    <Text style={styles.price}>₹{Number(item.price).toLocaleString('en-IN')} /mo</Text>
                                    <Text style={styles.location}>{item.source_url ? 'Confirm availability with source' : item.is_available ? 'Available' : 'Occupied'}</Text>
                                </View>
                            </Pressable>} />
                    </>}
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#F8FAFC', paddingHorizontal: 20 },
    heading: { fontSize: 30, fontWeight: '900', color: '#22201E', marginBottom: 18 },
    searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 14, borderWidth: 1, borderColor: '#E1E6EA' },
    input: { flex: 1, minWidth: 0, minHeight: 56, color: '#22201E', fontSize: 15 },
    count: { color: '#806C61', marginVertical: 16, fontWeight: '700' },
    list: { paddingBottom: 160 },
    card: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', marginBottom: 14, borderWidth: 1, borderColor: '#E1E6EA' },
    photo: { width: 110, height: 150 },
    body: { flex: 1, padding: 12, gap: 6 },
    title: { color: '#22201E', fontWeight: '800', fontSize: 15 },
    location: { color: '#806C61', fontSize: 12 },
    price: { color: '#A35131', fontWeight: '900', fontSize: 15 },
    loading: { marginTop: 50, alignItems: 'center', gap: 15 },
    retry: { color: '#A35131', fontWeight: '800', padding: 12 },
    empty: { color: '#806C61', textAlign: 'center', marginTop: 50, lineHeight: 24 },
});
