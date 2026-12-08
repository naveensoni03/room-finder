import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { View, Text, Pressable, FlatList, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import RoomMap from '../components/room-map';
import { ui, Button } from '../components/feature-ui';
import { fetchProperties } from '../services/api';
import { filterQuery, loadFilters, matchesLocation } from '../services/filters';

export default function MapScreen() {
    const router = useRouter(); const { property, search } = useLocalSearchParams<{ property?: string; search?: string }>(); const insets = useSafeAreaInsets();
    const [rooms, setRooms] = useState<any[]>([]); const [center, setCenter] = useState<{ latitude: number; longitude: number }>();
    const [error, setError] = useState(''); const [loading, setLoading] = useState(true); const [locating, setLocating] = useState(false);
    const load = useCallback(async (point?: { latitude: number; longitude: number }) => {
        setLoading(true); setError('');
        try {
            const filters = property ? null : await loadFilters();
            const query = new URLSearchParams(filters ? filterQuery(filters) : '');
            if (search) query.set('search', search);
            if (point) { query.set('latitude', String(point.latitude)); query.set('longitude', String(point.longitude)); query.set('radius_km', '25'); query.set('ordering', 'distance_km'); }
            const data = await fetchProperties(query.toString());
            setRooms((Array.isArray(data) ? data : data.results ?? []).filter((room: any) => (!filters || matchesLocation(room.location, filters.location)) && room.latitude !== null && room.longitude !== null && (!property || room.id === Number(property))).map((room: any) => ({ ...room, latitude: Number(room.latitude), longitude: Number(room.longitude) })));
            setCenter(point);
        } catch (caught) { setError(caught instanceof Error ? caught.message : 'Map rooms could not load.'); }
        finally { setLoading(false); }
    }, [property, search]);
    useFocusEffect(useCallback(() => { void load(); }, [load]));
    async function nearby() {
        setLocating(true);
        try {
            const permission = await Location.requestForegroundPermissionsAsync();
            if (!permission.granted) { setError('Location permission denied. You can still explore rooms on the map.'); return; }
            const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            await load({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        } catch { setError('Could not read location. Please check location services.'); }
        finally { setLocating(false); }
    }
    return <View style={[ui.screen, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 10 }]}>
        <View style={{ paddingHorizontal: 20 }}><Pressable onPress={() => router.back()}><Text style={ui.link}>← Back</Text></Pressable><Text style={ui.heading}>Rooms on the map</Text>
            <Text style={ui.muted}>Only rooms with owner-supplied coordinates appear. Nearby distances are straight-line estimates within 25 km.</Text>
            <Button title={locating ? 'Finding your location…' : 'Find rooms near me'} disabled={locating} onPress={() => void nearby()} />
            {!!error && <Text style={ui.error}>{error}</Text>}
        </View>
        {loading ? <ActivityIndicator style={{ flex: 1 }} /> : <><View style={{ flex: 1, minHeight: 240, marginTop: 12 }}><RoomMap rooms={rooms} center={center} onRoom={id => router.push(`/room/${id}`)} /></View>
            <Text style={[ui.muted, { paddingHorizontal: 20 }]}>{rooms.length} rooms with map locations{!rooms.length ? ' — try different filters or a broader area.' : ''}</Text>
            <FlatList style={{ maxHeight: 180 }} data={rooms} keyExtractor={room => String(room.id)} renderItem={({ item }) => <Pressable onPress={() => router.push(`/room/${item.id}`)} style={{ paddingHorizontal: 20, paddingVertical: 10 }}><Text style={ui.heading} numberOfLines={1}>{item.title}</Text><Text style={ui.muted}>₹{item.price}/mo{item.distance_km !== undefined ? ` · ${Number(item.distance_km).toFixed(1)} km away` : ''}</Text></Pressable>} />
        </>}
    </View>;
}
