import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoomPhoto } from '../../components/room-photo';
import { fetchProperties } from '../../services/api';
import { loadFilters, filterQuery, saveFilters, emptyFilters, matchesLocation } from '../../services/filters';
import { studentRequest, studentToken } from '../../services/student-api';

type Room = {
    id: number; title: string; location: string; category_name: string;
    image_url: string; price: string; is_available: boolean; source_url?: string; availability_freshness?: string; availability_updated_at?: string | null;
};

export default function SearchTab() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const [query, setQuery] = useState('');
    const [rooms, setRooms] = useState<Room[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    const [sort, setSort] = useState<'default' | 'low' | 'high'>('default');
    const [hasFilters, setHasFilters] = useState(false);
    const [area, setArea] = useState('');
    const [savingSearch, setSavingSearch] = useState(false);
    useFocusEffect(useCallback(() => {
        let active = true;
        setLoading(true);
        setError('');
        loadFilters().then(filters => {
            if (active) setArea(filters.location);
            if (active) setHasFilters(Object.values(filters).some(value => value === true || (typeof value === 'string' && value.trim() !== '')));
            return fetchProperties(filterQuery(filters));
        }).then(data => {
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
        const filtered = rooms.filter(room => matchesLocation(room.location, area) && `${room.title} ${room.location} ${room.category_name}`.toLowerCase().includes(text));
        if (sort !== 'default') filtered.sort((a, b) => sort === 'low' ? Number(a.price) - Number(b.price) : Number(b.price) - Number(a.price));
        return filtered;
    }, [rooms, query, sort, area]);

    async function saveCurrentSearch() {
        if (!await studentToken()) { router.push('/login'); return; }
        const filters = await loadFilters();
        const saved = {
            ...(query.trim() ? { search: query.trim() } : {}),
            ...(filters.location.trim() ? { location: filters.location.trim() } : {}),
            ...(filters.min_price ? { min_price: filters.min_price } : {}),
            ...(filters.max_price ? { max_price: filters.max_price } : {}),
            ...(filters.college.trim() ? { college: filters.college.trim() } : {}),
            ...(filters.max_college_distance ? { max_college_distance: filters.max_college_distance } : {}),
            ...(filters.furnished ? { furnished: true } : {}),
            ...(filters.meals_included ? { meals_included: true } : {}),
            ...(filters.sharing ? { sharing: filters.sharing } : {}),
        };
        if (!Object.keys(saved).length) { Alert.alert('Add a search first', 'Enter a room, area or filter before saving an alert.'); return; }
        setSavingSearch(true);
        try {
            const name = query.trim() || filters.location.trim() || 'My room search';
            await studentRequest('student/saved-searches/', { method: 'POST', body: JSON.stringify({ name: name.slice(0, 100), filters: saved }) });
            Alert.alert('Search saved', 'Matching new rooms will appear in your alerts.');
        } catch (caught) {
            Alert.alert('Could not save search', caught instanceof Error ? caught.message : 'Please try again.');
        } finally { setSavingSearch(false); }
    }

    return (
        <View style={[styles.screen, { paddingTop: insets.top + 20 }]}>
            <Text style={styles.eyebrow}>FIND YOUR NEXT PLACE</Text>
            <Text style={styles.heading}>Explore rooms</Text>
            <View style={styles.searchBox}>
                <Ionicons name="search-outline" size={23} color="#806C61" />
                <TextInput style={styles.input} placeholder="Search by city, area or room type"
                    accessibilityLabel="Search all rooms" value={query} onChangeText={setQuery}
                    autoCorrect={false} returnKeyType="search" />
                {!!query && <Pressable accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={10}>
                    <Ionicons name="close-circle" size={23} color="#806C61" />
                </Pressable>}
            </View>
            <View style={styles.actions}>
                <Pressable style={styles.actionButton} accessibilityRole="button" onPress={() => router.push('/filters')}><Ionicons name="options-outline" size={18} color="#A35131" /><Text style={styles.actionText}>{hasFilters ? 'Filters active' : 'Filters'}</Text></Pressable>
                <Pressable style={styles.actionButton} accessibilityRole="button" onPress={() => router.push({ pathname: '/map', params: { search: query } })}><Ionicons name="map-outline" size={18} color="#A35131" /><Text style={styles.actionText}>Map view</Text></Pressable>
                <Pressable style={styles.actionButton} accessibilityRole="button" accessibilityLabel="Change price sorting" onPress={() => setSort(value => value === 'default' ? 'low' : value === 'low' ? 'high' : 'default')}><Ionicons name="swap-vertical" size={18} color="#A35131" /><Text style={styles.actionText}>{sort === 'low' ? 'Low first' : sort === 'high' ? 'High first' : 'Sort'}</Text></Pressable>
            </View>
            <View style={styles.alertActions}>
                <Pressable style={styles.alertButton} accessibilityRole="button" onPress={() => void saveCurrentSearch()} disabled={savingSearch}>
                    <Ionicons name="bookmark-outline" size={18} color="#A35131" /><Text style={styles.actionText}>{savingSearch ? 'Saving…' : 'Save search alert'}</Text>
                </Pressable>
                <Pressable style={styles.alertButton} accessibilityRole="button" onPress={() => router.push('/alerts' as never)}>
                    <Ionicons name="notifications-outline" size={18} color="#A35131" /><Text style={styles.actionText}>My alerts</Text>
                </Pressable>
            </View>
            {hasFilters && <Pressable accessibilityRole="button" onPress={async () => { await saveFilters(emptyFilters); setRetry(value => value + 1); }}><Text style={styles.clearFilters}>Clear active filters</Text></Pressable>}
            {loading ? <ActivityIndicator style={styles.loading} size="large" color="#A35131" />
                : error ? <View style={styles.loading}><Text>{error}</Text><Pressable onPress={() => setRetry(count => count + 1)}><Text style={styles.retry}>Try again</Text></Pressable></View>
                    : <>
                        <Text style={styles.count}>{matches.length} {matches.length === 1 ? 'room' : 'rooms'} found{area.trim() ? ` in ${area.trim()}` : ''}</Text>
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
                                    <Text style={styles.location}>{!item.is_available ? 'Occupied' : item.availability_freshness === 'fresh' ? 'Recently confirmed available' : item.availability_freshness === 'needs_confirmation' ? 'Availability needs confirmation' : 'Availability not recently confirmed'}</Text>
                                </View>
                            </Pressable>} />
                    </>}
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#F8FAFC', paddingHorizontal: 20 },
    eyebrow: { color: '#A35131', fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 6 },
    actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
    alertActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
    alertButton: { flex: 1, minHeight: 42, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: '#EADBD3', flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
    actionButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 44, borderWidth: 1, borderColor: '#EADBD3', borderRadius: 12, backgroundColor: '#FFF8F4' },
    actionText: { color: '#743E2B', fontWeight: '800', fontSize: 12 },
    clearFilters: { color: '#A35131', fontWeight: '700', marginTop: 12 },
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
